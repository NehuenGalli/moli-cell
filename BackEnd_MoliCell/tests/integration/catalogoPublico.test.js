const request = require('supertest');
const app = require('../../index');
const pool = require('../../src/config/db');

describe('selecciones y catálogo público paginado', () => {
    beforeAll(async () => {
        const marca = (await pool.query("INSERT INTO marca (name) VALUES ('Marca Catálogo') RETURNING id;")).rows[0];
        const categoria = (await pool.query("INSERT INTO categoria (name) VALUES ('Categoría Catálogo') RETURNING id;")).rows[0];
        const products = await pool.query(`
            INSERT INTO producto (name, precio, precio_costo, stock, activo, destacado, descuento, descuento_precio, marca_id, imagenes)
            SELECT 'Catálogo ' || LPAD(n::text, 2, '0'), n * 100, n * 10, 5, true, n <= 12, n <= 15, CASE WHEN n <= 15 THEN n * 50 ELSE NULL END, $1, ARRAY['https://cdn.test/a.webp','https://cdn.test/b.webp']
            FROM generate_series(1, 45) n RETURNING id;
        `, [marca.id]);
        await pool.query('INSERT INTO producto_categoria (producto_id, categoria_id) SELECT unnest($1::int[]), $2;', [products.rows.map((p) => p.id), categoria.id]);
        await pool.query("INSERT INTO producto (name, precio, stock, activo, descuento, destacado) VALUES ('Inactivo', 100, 5, false, true, true), ('Agotado', 100, 0, true, true, true);");
    });

    test('ofertas y destacados se filtran antes del límite de 10', async () => {
        const offers = await request(app).get('/producto?conDescuento=true&limit=10');
        const featured = await request(app).get('/producto?destacado=true&limit=10');
        expect(offers.status).toBe(200);
        expect(offers.body).toHaveLength(10);
        expect(offers.body.every((p) => p.descuento && p.activo && p.stock > 0)).toBe(true);
        expect(featured.body).toHaveLength(10);
        expect(featured.body.every((p) => p.destacado && p.activo && p.stock > 0)).toBe(true);
    });

    test('devuelve 20 productos por página sin duplicados ni costos internos', async () => {
        const pages = [];
        for (const page of [1, 2, 3]) {
            const response = await request(app).get(`/producto/catalogo?page=${page}`);
            expect(response.status).toBe(200);
            expect(response.body.pagination).toEqual({ totalItems: 45, totalPages: 3, currentPage: page, limit: 20 });
            expect(response.body.productos).toHaveLength(page === 3 ? 5 : 20);
            response.body.productos.forEach((p) => expect(p).not.toHaveProperty('precio_costo'));
            pages.push(...response.body.productos.map((p) => p.id));
        }
        expect(new Set(pages).size).toBe(45);
    });

    test('el sitemap lista todos los productos visibles y sus categorías', async () => {
        const response = await request(app).get('/producto/sitemap');
        expect(response.status).toBe(200);
        expect(response.body.productos).toHaveLength(45);
        expect(response.body.categorias).toEqual(['Categoría Catálogo']);
    });

    test('filtros, orden y conteos se calculan en todo el catálogo', async () => {
        const response = await request(app).get('/producto/catalogo').query({ categorias: 'Categoría Catálogo', marcas: 'Marca Catálogo', conDescuento: true, precioMax: 200, orden: 'price-desc' });
        expect(response.status).toBe(200);
        expect(response.body.pagination.totalItems).toBe(4);
        expect(response.body.productos.map((p) => p.descuento_precio)).toEqual([200, 150, 100, 50]);
        expect(response.body.facetas.categorias).toEqual([{ name: 'Categoría Catálogo', count: 45 }]);
        expect(response.body.facetas.marcas).toEqual([{ name: 'Marca Catálogo', count: 45 }]);
        const featured = await request(app).get('/producto/catalogo?destacado=true');
        expect(featured.body.pagination.totalItems).toBe(12);
    });

    test('busca en categorías y valida paginación y orden', async () => {
        const response = await request(app).get('/producto/catalogo?q=Categoría');
        expect(response.body.pagination.totalItems).toBe(45);
        for (const query of ['limit=21', 'page=0', 'orden=DROP TABLE producto', 'precioMax=-1']) {
            expect((await request(app).get('/producto/catalogo').query(query)).status).toBe(400);
        }
        const empty = await request(app).get('/producto/catalogo?q=NoExiste');
        expect(empty.body.productos).toEqual([]);
        expect(empty.body.pagination.totalItems).toBe(0);
    });
});
