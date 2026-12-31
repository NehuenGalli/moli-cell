const multer = require('multer');
const { subirACloudinary, detectarMimeImagen, ALLOWED_IMAGE_MIME_TYPES } = require('../adapters/imageStorage');
const storage = multer.memoryStorage();

// Middleware Multer con límite de 3 MB y validación de tipo MIME
const upload = multer({
    storage: storage,
    limits: {
        fileSize: 3 * 1024 * 1024,
        files: 10,
        fields: 25,
        parts: 35,
        fieldSize: 64 * 1024
    },
    fileFilter: (req, file, cb) => {
        if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
            return cb(new Error('Solo se permiten archivos de imagen (jpg, png, webp, gif)'), false);
        }
        cb(null, true);
    }
});

module.exports = { upload, subirACloudinary, detectarMimeImagen, ALLOWED_IMAGE_MIME_TYPES };
