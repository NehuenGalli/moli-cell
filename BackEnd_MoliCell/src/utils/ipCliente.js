const { ipKeyGenerator } = require('express-rate-limit');

// Render recibe el tráfico a través de Cloudflare, así que req.ip puede ser la de
// un proxy compartido por muchos visitantes. Cloudflare pisa CF-Connecting-IP con
// la IP real; fuera de Render (variable RENDER) el header no es confiable.
const ipCliente = (req) => {
    const ip = (process.env.RENDER === 'true' && req.get('CF-Connecting-IP')) || req.ip;
    return ipKeyGenerator(ip);
};

module.exports = ipCliente;
