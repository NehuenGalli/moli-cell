module.exports = (db) => ({
    async obtenerUsuarioPorEmail(email) {
        const { rows } = await db.query('SELECT id, email, password, rol FROM usuario WHERE LOWER(email) = LOWER($1);', [email]);
        return rows[0] || null;
    }
});
