const bcrypt = require('bcrypt');
// Igualar el costo de CPU cuando el email no existe evita enumeración por tiempos.
const DUMMY_PASSWORD_HASH = '$2b$12$C6UzMDM.H6dfI/f/IKcEe.5S5M5fR9XQj7gBZFS0bZ4p8L7lYQyGu';

module.exports = {
    verificar: (password, hash) => bcrypt.compare(password, hash || DUMMY_PASSWORD_HASH)
};
