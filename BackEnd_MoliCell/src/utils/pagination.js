const normalizarPaginacion = ({ page, limit } = {}, defaultLimit = 20, maxLimit = 100) => ({
    page: Math.max(1, Number.parseInt(page, 10) || 1),
    limit: Math.min(maxLimit, Math.max(1, Number.parseInt(limit, 10) || defaultLimit))
});

const paginationResponse = (totalItems, page, limit) => ({
    totalItems,
    totalPages: Math.ceil(totalItems / limit) || 1,
    currentPage: page,
    limit
});

module.exports = { normalizarPaginacion, paginationResponse };
