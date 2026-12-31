const businessError = require('../utils/businessError');

module.exports = (error) => {
    if (error.code === '23514' && error.constraint === 'check_stock_positivo') {
        return businessError('No hay stock suficiente para uno o más productos de la lista.');
    }
    if (error.code === '23503' && error.detail?.includes('producto_id')) {
        return businessError('No se puede realizar la operación porque uno o más productos no existen.', 404);
    }
    return error;
};
