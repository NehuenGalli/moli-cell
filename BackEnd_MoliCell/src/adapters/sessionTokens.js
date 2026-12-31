const jwt = require('jsonwebtoken');
const crypto = require('node:crypto');

const JWT_ISSUER = 'molicell-api';
const JWT_AUDIENCE = 'molicell-admin';
const getJwtSecret = () => {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET no está configurado');
    if (process.env.NODE_ENV === 'production' && secret.length < 32) {
        throw new Error('JWT_SECRET debe tener al menos 32 caracteres en producción');
    }
    return secret;
};

const crearSesion = (usuario) => {
    const csrfToken = crypto.randomBytes(32).toString('base64url');
    const token = jwt.sign(
        { ...usuario, csrf: csrfToken }, getJwtSecret(),
        {
            algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '8h',
            issuer: JWT_ISSUER, audience: JWT_AUDIENCE, jwtid: crypto.randomUUID()
        }
    );
    return { token, csrfToken };
};

module.exports = { crearSesion, getJwtSecret, JWT_ISSUER, JWT_AUDIENCE };
