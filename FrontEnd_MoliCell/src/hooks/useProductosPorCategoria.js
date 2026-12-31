import { useEffect, useState } from 'react';
import { productoService } from '../services';
import { filtrarCategorias } from '../utils/categorias';

const MAX_PRODUCTS = 10;

/** Productos de las categorías cuyo nombre coincide con el patrón. */
export default function useProductosPorCategoria(categorias, patron) {
  const [result, setResult] = useState({ ids: '', productos: [] });
  const coincidentes = filtrarCategorias(categorias, patron);
  const ids = coincidentes.map((cat) => cat.id).join(',');
  const loading = result.ids !== ids;

  useEffect(() => {
    if (!ids) return;
    let active = true;
    productoService.obtenerProductos({ categoriaIds: ids, limit: MAX_PRODUCTS })
      .then((data) => {
        if (active) setResult({ ids, productos: Array.isArray(data) ? data : [] });
      })
      .catch((error) => {
        console.error('Error al cargar los productos de la categoría:', error);
        if (active) setResult({ ids, productos: [] });
      });
    return () => { active = false; };
  }, [ids]);

  return { categorias: coincidentes, productos: loading ? [] : result.productos, loading };
}
