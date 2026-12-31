const Joi = require('joi');

const crearVentaSchema = Joi.object({
    codigo_venta: Joi.string().trim().max(30).optional(),
    // 'libre': se cobra un monto sin productos asociados.
    tipo: Joi.string().valid('productos', 'libre').default('productos'),
    // Con productos se acepta por compatibilidad, pero el backend recalcula el total desde
    // precios vigentes. En la venta libre es el importe final que se cobró.
    monto: Joi.number().positive().max(9999999999).when('tipo', { is: 'libre', then: Joi.required() }),
    productos: Joi.array().items(
        Joi.object({
            producto_id: Joi.number().integer().positive().required(),
            cantidad: Joi.number().integer().positive().required()
        })
    ).min(1).max(100).unique('producto_id').when('tipo', {
        is: 'libre', then: Joi.forbidden(), otherwise: Joi.required()
    }),
    metodo_pago: Joi.string().valid(
        'Efectivo', 
        'Tarjeta', 
        'Transferencia', 
        'Mercado Pago', 
        'Tarjeta de Débito', 
        'Tarjeta de Crédito', 
        'Débito', 
        'Crédito'
    ).required()
});

module.exports = { crearVentaSchema };
