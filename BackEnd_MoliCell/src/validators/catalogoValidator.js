const Joi = require('joi');

const nombreCatalogoSchema = Joi.object({
    name: Joi.string().trim().min(1).max(100).required()
});

const nombres = Joi.array().items(Joi.string().trim().min(1).max(100)).max(20).single().default([]);
const listaPublicaSchema = Joi.object({
    incluirSinStock: Joi.boolean().truthy('1').falsy('0').default(false),
    q: Joi.string().trim().max(100).allow('').default(''),
    search: Joi.string().trim().max(100).allow(''),
    limit: Joi.number().integer().min(1).max(200).default(200),
    conDescuento: Joi.boolean().truthy('1').falsy('0').default(false),
    destacado: Joi.boolean().truthy('1').falsy('0').default(false),
    categoriaIds: Joi.string().pattern(/^\d+(,\d+)*$/),
    excluirId: Joi.number().integer().positive()
});
const catalogoPublicoSchema = Joi.object({
    q: Joi.string().trim().max(100).allow('').default(''),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(20).default(20),
    conDescuento: Joi.boolean().truthy('1').falsy('0').default(false),
    destacado: Joi.boolean().truthy('1').falsy('0').default(false),
    categorias: nombres,
    marcas: nombres,
    precioMax: Joi.number().min(0),
    orden: Joi.string().valid('featured', 'price-asc', 'price-desc', 'name-asc').default('featured')
});

module.exports = { nombreCatalogoSchema, listaPublicaSchema, catalogoPublicoSchema };
