// Los identificadores provienen siempre de una lista fija del repository.
// Los valores del request sólo se envían como parámetros de PostgreSQL.
const buildUpdate = (data, allowed, initialValues = []) => {
    const entries = Object.entries(data).filter(([key, value]) => allowed.includes(key) && value !== undefined);
    return {
        set: entries.map(([key], index) => `${key} = $${initialValues.length + index + 1}`),
        values: [...initialValues, ...entries.map(([, value]) => value)]
    };
};

const createFilters = (conditions = [], values = []) => ({
    conditions,
    values,
    add(expression, value) {
        values.push(value);
        conditions.push(expression.replaceAll('?', `$${values.length}`));
    },
    get where() { return conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''; }
});

module.exports = { buildUpdate, createFilters };
