module.exports = ({ authRepository, passwordVerifier, sessionTokens }) => ({
    async login(email, password) {
        const usuario = await authRepository.obtenerUsuarioPorEmail(email);
        const passwordValido = await passwordVerifier.verificar(password, usuario?.password);
        if (!usuario || !passwordValido) {
            const error = new Error('Credenciales incorrectas');
            error.statusCode = 401;
            throw error;
        }
        const publicUser = { id: usuario.id, email: usuario.email, rol: usuario.rol || 'admin' };
        return { ...sessionTokens.crearSesion(publicUser), usuario: publicUser };
    }
});
