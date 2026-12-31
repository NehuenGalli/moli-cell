// La aplicación recibe repositories ligados a una sola conexión, nunca el
// cliente PostgreSQL. BEGIN/COMMIT/ROLLBACK son responsabilidad de infraestructura.
const translateError = require('./translateError');

module.exports = (pool, createRepositories) => async (work) => {
    const client = await pool.connect();
    let started = false;
    try {
        await client.query('BEGIN');
        started = true;
        const result = await work(createRepositories(client));
        await client.query('COMMIT');
        return result;
    } catch (error) {
        if (started) {
            try { await client.query('ROLLBACK'); }
            catch (rollbackError) { error.rollbackError = rollbackError; }
        }
        throw translateError(error);
    } finally {
        client.release();
    }
};
