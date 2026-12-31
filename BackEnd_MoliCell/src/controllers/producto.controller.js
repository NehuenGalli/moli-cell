const { productoService } = require('../container');
const registrarError = require('../utils/registrarError');
const parsearIdParam = require('../utils/parsearIdParam');

const archivosProducto = (req) => {
    if (Array.isArray(req.files)) return req.files;
    if (req.files) return [...(req.files.imagenes || []), ...(req.files.imagen_principal || [])];
    return req.file ? [req.file] : [];
};

const crearProducto = async (req, res) => {
    try {
        const producto = await productoService.crearProducto(req.body, archivosProducto(req));
        res.status(201).json(producto);
    } catch (error) {
        registrarError(req, error);
        const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 500;
        res.status(status).json({ error: status < 500 ? error.message : 'Error al crear el producto' });
    }
};

const actualizarProducto = async (req, res) => {
    try {
        const id = parsearIdParam(req.params.id);
        if (!id) return res.status(400).json({ error: 'ID de producto inválido' });
        const producto = await productoService.actualizarProducto(id, req.body, archivosProducto(req));
        if (!producto) {
            return res.status(404).json({ error: 'Producto no encontrado' });
        }
        res.status(200).json(producto);
    } catch (error) {
        registrarError(req, error);
        const status = error.status && error.status >= 400 && error.status < 600 ? error.status : 500;
        res.status(status).json({ error: status < 500 ? error.message : 'Error al actualizar el producto' });
    }
};

const subirImagen = async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: 'Falta la imagen' });
        const imagen = await productoService.subirImagen(req.file, { quitarFondo: req.body?.quitar_fondo === 'true' });
        res.status(201).json(imagen);
    } catch (error) {
        registrarError(req, error);
        // El adaptador marca con status los errores cuyo mensaje se puede mostrar.
        const conocido = error.status >= 400 && error.status < 600;
        res.status(conocido ? error.status : 502).json({ error: conocido ? error.message : 'No se pudo subir la imagen' });
    }
};

const eliminarProducto = async (req, res) => {
    try {
        const id = parsearIdParam(req.params.id);
        if (!id) return res.status(400).json({ error: 'ID de producto inválido' });
        const producto = await productoService.eliminarProducto(id);
        if (!producto) {
            return res.status(404).json({ error: 'Producto no encontrado' });
        }
        res.status(200).json(producto);
    } catch (error) {
        registrarError(req, error);
        res.status(500).json({ error: 'Error al eliminar el producto' });
    }
};

const reactivarProducto = async (req, res) => {
    try {
        const id = parsearIdParam(req.params.id);
        if (!id) return res.status(400).json({ error: 'ID de producto inválido' });
        const producto = await productoService.reactivarProducto(id);
        if (!producto) {
            return res.status(404).json({ error: 'Producto no encontrado' });
        }
        res.status(200).json(producto);
    } catch (error) {
        registrarError(req, error);
        res.status(500).json({ error: 'Error al reactivar el producto' });
    }
};

const obtenerProductos = async (req, res) => {
    try {
        const options = req.validatedQuery;
        const productos = await productoService.obtenerProductos({ ...options, q: options.q || options.search || '' });
        res.status(200).json(productos);
    } catch (error) {
        registrarError(req, error);
        res.status(500).json({ error: 'Error al obtener los productos' });
    }
};

const obtenerCatalogo = async (req, res) => {
    try {
        return res.json(await productoService.obtenerCatalogo(req.validatedQuery));
    } catch (error) {
        registrarError(req, error);
        return res.status(500).json({ error: 'Error al obtener el catálogo' });
    }
};

const obtenerSitemap = async (req, res) => {
    try {
        return res.json(await productoService.obtenerSitemap());
    } catch (error) {
        registrarError(req, error);
        return res.status(500).json({ error: 'Error al obtener las páginas de la tienda' });
    }
};

const obtenerProductosAdmin = async (req, res) => {
    try {
        const incluirInactivos = req.query.incluirInactivos === 'true' || req.query.incluirInactivos === '1';
        const q = req.query.q || req.query.search || '';
        const resultado = await productoService.obtenerProductosAdmin({
            incluirInactivos,
            q,
            page: req.query.page,
            limit: req.query.limit,
            status: req.query.status,
            conDescuento: req.query.conDescuento,
            destacado: req.query.destacado,
            stockBajo: req.query.stockBajo,
            categoriaIds: req.query.categoriaIds,
            marcaIds: req.query.marcaIds
        });
        res.status(200).json(resultado);
    } catch (error) {
        registrarError(req, error);
        res.status(500).json({ error: 'Error al obtener los productos para administración' });
    }
};

const obtenerProductoPorId = async (req, res) => {
    try {
        const id = parsearIdParam(req.params.id);
        if (!id) return res.status(400).json({ error: 'ID de producto inválido' });
        const producto = await productoService.obtenerProductoPorId(id);
        if (!producto) {
            return res.status(404).json({ error: 'Producto no encontrado' });
        }
        res.status(200).json(producto);
    } catch (error) {
        registrarError(req, error);
        res.status(500).json({ error: 'Error al obtener el producto' });
    }
};

module.exports = { 
    obtenerCatalogo,
    obtenerSitemap,
    crearProducto, 
    actualizarProducto,
    subirImagen,
    eliminarProducto, 
    reactivarProducto, 
    obtenerProductos, 
    obtenerProductosAdmin, 
    obtenerProductoPorId 
};
