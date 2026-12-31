const Joi = require('joi');

const METODOS_PAGO = ['Efectivo', 'Tarjeta', 'Transferencia', 'Mercado Pago', 'Tarjeta de Débito', 'Tarjeta de Crédito', 'Débito', 'Crédito'];
const ESTADOS = ['Pendiente', 'Preparado', 'Entregado'];
const TIPOS_ENTREGA = ['Envío', 'Retiro en local'];

const exactDate = Joi.string().custom((value, helpers) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return helpers.error('string.pattern.base');
    const parsed = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return parsed.toISOString().slice(0, 10) === value ? value : helpers.error('date.base');
}, 'fecha exacta');

const crearPedidoSchema = Joi.object({
    codigo_pedido: Joi.string().trim().max(30).optional(),
    cliente_nombre: Joi.string().trim().min(2).max(120).required(),
    cliente_telefono: Joi.string().trim().max(50).allow('', null).optional(),
    tipo_entrega: Joi.string().valid(...TIPOS_ENTREGA).required(),
    direccion_entrega: Joi.when('tipo_entrega', {
        is: 'Envío',
        then: Joi.string().trim().min(5).max(300).required(),
        otherwise: Joi.string().trim().max(300).allow('', null).optional()
    }),
    metodo_pago: Joi.string().valid(...METODOS_PAGO).required(),
    fecha: exactDate.required(),
    notas: Joi.string().trim().max(2000).allow('', null).optional(),
    productos: Joi.array().items(Joi.object({
        producto_id: Joi.number().integer().positive().required(),
        cantidad: Joi.number().integer().positive().required()
    })).min(1).max(100).unique('producto_id').required()
});

const actualizarEstadoPedidoSchema = Joi.object({
    estado: Joi.string().valid(...ESTADOS).required()
});

const listarPedidosSchema = Joi.object({
    periodo: Joi.string().valid('dia', 'semana', 'mes', 'personalizado').default('mes'),
    fecha: exactDate.optional(),
    mes: Joi.string().pattern(/^\d{4}-\d{2}$/).optional(),
    desde: exactDate.optional(),
    hasta: exactDate.optional(),
    estado: Joi.string().valid('todos', ...ESTADOS).default('todos'),
    tipo_entrega: Joi.string().valid('todos', ...TIPOS_ENTREGA).default('todos'),
    search: Joi.string().trim().max(100).allow('').default(''),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20)
});

module.exports = { crearPedidoSchema, actualizarEstadoPedidoSchema, listarPedidosSchema };
