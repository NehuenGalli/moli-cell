const { randomUUID } = require('crypto');
const cloudinary = require('cloudinary').v2;
require('dotenv').config();

// 1. Configuración de credenciales de Cloudinary
cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

const ALLOWED_IMAGE_MIME_TYPES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif'
]);

const detectarMimeImagen = (buffer) => {
    if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
    if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
    const gifHeader = buffer.subarray(0, 6).toString('ascii');
    if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') return 'image/gif';
    return null;
};

const CALIDAD_WEBP = { quality: 'auto:good', fetch_format: 'webp' };
const TRANSFORMACION_NORMAL = [
    { width: 800, height: 800, crop: 'limit' },
    CALIDAD_WEBP
];
// Se aplica al subir (no en la URL de entrega): Cloudinary cobra 75 transformaciones
// por cada fondo quitado, y así se pagan una sola vez por foto.
const TRANSFORMACION_SIN_FONDO = [
    { effect: 'background_removal' },
    { effect: 'trim' },
    { width: 720, height: 720, crop: 'pad', background: 'white' },
    { width: 800, height: 800, crop: 'lpad', background: 'white' },
    CALIDAD_WEBP
];

const MAX_INTENTOS = 5;
const ESPERA_REINTENTO_MS = 3000;
const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const enviarACloudinary = (fileBuffer, options) => new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
        options,
        (error, uploadResult) => error ? reject(error) : resolve(uploadResult)
    );
    uploadStream.end(fileBuffer);
});

// Mientras la IA procesa la foto, Cloudinary puede responder 420/423 ("pending").
// Se reintenta con el mismo public_id para no duplicar el recurso.
const enviarSinFondo = async (fileBuffer, options, intento = 1) => {
    try {
        return await enviarACloudinary(fileBuffer, options);
    } catch (error) {
        if ([420, 423].includes(error?.http_code) && intento < MAX_INTENTOS) {
            await esperar(ESPERA_REINTENTO_MS);
            return enviarSinFondo(fileBuffer, options, intento + 1);
        }
        console.error('Error de Cloudinary al quitar el fondo:', error?.http_code, error?.message);
        const fallo = new Error('No se pudo quitar el fondo de la foto.');
        fallo.status = 502;
        throw fallo;
    }
};

const subirACloudinary = async (fileBuffer, folder, mimetype = 'image/jpeg', { quitarFondo = false } = {}) => {
    const detectedMime = detectarMimeImagen(fileBuffer);
    if (!detectedMime || detectedMime !== mimetype) {
        const error = new Error('El contenido del archivo no coincide con una imagen permitida');
        error.status = 400;
        throw error;
    }

    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
        const error = new Error('El servicio de almacenamiento de imágenes no está configurado');
        error.status = 503;
        throw error;
    }

    const options = { folder, resource_type: 'image', format: 'webp', overwrite: false };
    const result = quitarFondo
        ? await enviarSinFondo(fileBuffer, { ...options, public_id: randomUUID(), transformation: TRANSFORMACION_SIN_FONDO })
        : await enviarACloudinary(fileBuffer, { ...options, unique_filename: true, transformation: TRANSFORMACION_NORMAL });

    if (!result?.secure_url) throw new Error('El almacenamiento de imágenes no devolvió una URL segura');
    return result.secure_url;
};

// Copia una imagen remota. El public_id fijo evita duplicarla si se repite la importación.
const subirDesdeUrl = async (url, publicId) => {
    if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
        throw new Error('Cloudinary no está configurado');
    }
    const result = await cloudinary.uploader.upload(url, {
        folder: 'molicell_productos', public_id: publicId, resource_type: 'image',
        format: 'webp', overwrite: false, transformation: TRANSFORMACION_NORMAL
    });
    return result.secure_url;
};

module.exports = {
    subirDesdeUrl,
    subirImagen: (buffer, mimetype, opciones) => subirACloudinary(buffer, 'molicell_productos', mimetype, opciones),
    subirACloudinary, detectarMimeImagen, ALLOWED_IMAGE_MIME_TYPES
};
