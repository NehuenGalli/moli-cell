const { toProductoAdminDTO, toProductoPublicoDTO } = require('../dtos/producto.dto');
const { normalizarPaginacion, paginationResponse } = require('../utils/pagination');

const normalizarIds = (value) => (Array.isArray(value) ? value : String(value || '').split(','))
    .map((item) => Number.parseInt(item, 10)).filter((id) => Number.isInteger(id) && id > 0);
const isTruthy = (value) => value === true || value === 'true' || value === '1';

module.exports = ({ productoRepository, withTransaction, imageStorage }) => {
    const prepararImagenes = async (data, files) => {
        const uploaded = await Promise.all(files.map((file) => imageStorage.subirImagen(file.buffer, file.mimetype)));
        if (!uploaded.length && data.imagenes === undefined) return { ...data };
        const imagenes = [...(Array.isArray(data.imagenes) ? data.imagenes : []), ...uploaded];
        return { ...data, imagenes, img_url: data.img_url || imagenes[0] || null };
    };
    const obtenerProductos = async (options = {}) => {
        const { incluirSinStock = false, q = '', limit, conDescuento, destacado, categoriaIds, excluirId } = typeof options === 'boolean' ? { incluirSinStock: options } : options;
        const pagination = normalizarPaginacion({ limit }, 200, 200);
        const rows = await productoRepository.listarProductos({
            activo: true, conStock: !incluirSinStock, q: q.trim(), limit: pagination.limit,
            conDescuento: isTruthy(conDescuento), destacado: isTruthy(destacado),
            categoriaIds: normalizarIds(categoriaIds), excluirId
        });
        return rows.map(toProductoPublicoDTO);
    };
    return {
        async crearProducto(input, files = []) {
            const data = await prepararImagenes(input, files);
            return withTransaction(async ({ productoRepository: products }) => {
                const { imagenes = [], img_url, categorias = [] } = data;
                const imagenesFinales = Array.isArray(imagenes) && imagenes.length ? imagenes : (img_url ? [img_url] : []);
                const row = await products.crearProducto({
                    ...data, precio_costo: data.precio_costo ?? 0,
                    descuento: data.descuento ?? false, destacado: data.destacado ?? false,
                    stock: data.stock ?? 0, activo: data.activo ?? true,
                    especificaciones: data.especificaciones ?? {},
                    imagenes: imagenesFinales, img_url: img_url || imagenesFinales[0] || null
                });
                if (categorias.length) await products.reemplazarCategorias(row.id, categorias);
                return toProductoAdminDTO(await products.obtenerProductoPorId(row.id));
            });
        },
        async actualizarProducto(id, input, files = []) {
            const data = await prepararImagenes(input, files);
            return withTransaction(async ({ productoRepository: products }) => {
                if (!await products.bloquearProducto(id)) return null;
                const { categorias, ...changes } = data;
                await products.actualizarProducto(id, changes);
                if (categorias !== undefined) await products.reemplazarCategorias(id, categorias);
                return toProductoAdminDTO(await products.obtenerProductoPorId(id));
            });
        },
        async subirImagen(file, { quitarFondo = false } = {}) {
            return { url: await imageStorage.subirImagen(file.buffer, file.mimetype, { quitarFondo }) };
        },
        async eliminarProducto(id) { return toProductoAdminDTO(await productoRepository.cambiarActivo(id, false)); },
        async reactivarProducto(id) { return toProductoAdminDTO(await productoRepository.cambiarActivo(id, true)); },
        obtenerProductos,
        async obtenerCatalogo(options = {}) {
            const { page, limit } = normalizarPaginacion(options, 20, 20);
            const filters = {
                activo: true, conStock: true, q: (options.q || '').trim(),
                conDescuento: isTruthy(options.conDescuento), destacado: isTruthy(options.destacado),
                categorias: options.categorias || [], marcas: options.marcas || [],
                precioMax: options.precioMax, orden: options.orden || 'featured'
            };
            const totalItems = await productoRepository.contarProductos(filters);
            const [rows, facetas] = await Promise.all([
                productoRepository.listarProductos({ ...filters, limit, offset: (page - 1) * limit }),
                productoRepository.obtenerFacetasCatalogo()
            ]);
            return { productos: rows.map(toProductoPublicoDTO), pagination: paginationResponse(totalItems, page, limit), facetas };
        },
        // Páginas de la tienda para los buscadores: lo mismo que se ve en el catálogo.
        async obtenerSitemap() {
            const [productos, facetas] = await Promise.all([
                productoRepository.listarIdsPublicos(),
                productoRepository.obtenerFacetasCatalogo()
            ]);
            return { productos, categorias: facetas.categorias.map((categoria) => categoria.name) };
        },
        async obtenerProductosAdmin(options = {}) {
            const requested = normalizarPaginacion(options);
            const filters = {
                activo: options.status === 'inactivos' ? false : (options.status === 'todos' || options.incluirInactivos ? undefined : true),
                q: (options.q || '').trim(),
                conDescuento: isTruthy(options.conDescuento), destacado: isTruthy(options.destacado),
                categoriaIds: normalizarIds(options.categoriaIds), marcaIds: normalizarIds(options.marcaIds),
                stockBajo: isTruthy(options.stockBajo)
            };
            const totalItems = await productoRepository.contarProductos(filters);
            const totalPages = Math.ceil(totalItems / requested.limit) || 1;
            const page = Math.min(totalPages, requested.page);
            const rows = await productoRepository.listarProductos({ ...filters, limit: requested.limit, offset: (page - 1) * requested.limit });
            return { productos: rows.map(toProductoAdminDTO), pagination: paginationResponse(totalItems, page, requested.limit) };
        },
        async obtenerProductoPorId(id) { return toProductoPublicoDTO(await productoRepository.obtenerProductoPorId(id, true)); }
    };
};
