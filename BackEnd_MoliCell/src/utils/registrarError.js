// Solo se registran fallas del servidor: los errores 4xx son respuestas normales.
// Se eligen los campos a mano porque el error completo puede traer datos de clientes
// (`detail` de PostgreSQL) o el cuerpo de la solicitud, contraseña incluida.
const registrarError = (req, error) => {
    if (error?.status < 500) return;
    const ruta = req.route ? `${req.baseUrl}${req.route.path}` : req.path;
    const codigo = error?.code ? ` [${error.code}]` : '';
    console.error(`[ERROR] ${req.method} ${ruta}${codigo} ${error?.stack || error}`);
};

module.exports = registrarError;
