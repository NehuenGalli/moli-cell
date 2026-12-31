module.exports = ({ dashboardRepository }) => ({
    obtenerResumen: () => dashboardRepository.obtenerResumen()
});
