/** Categorías del panel cuyo nombre coincide con el patrón. */
export const filtrarCategorias = (categorias, patron) => categorias.filter((cat) => patron.test(cat.name || ''));

/** Enlace al catálogo con esas categorías ya filtradas. */
export const crearEnlaceCatalogo = (categorias) => (
  `/catalogo?${new URLSearchParams(categorias.map((cat) => ['categoria', cat.name]))}`
);
