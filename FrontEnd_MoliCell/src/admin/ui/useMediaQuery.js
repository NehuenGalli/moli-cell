import { useSyncExternalStore } from 'react';

// Breakpoint del panel: hasta acá se muestran tarjetas en vez de tablas.
const MOBILE_QUERY = '(max-width: 768px)';

const getMql = (query) =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) : null;

/** true/false según la media query. Sin matchMedia (tests, SSR) devuelve false. */
export function useMediaQuery(query) {
  return useSyncExternalStore(
    (onChange) => {
      const mql = getMql(query);
      if (!mql) return () => {};
      mql.addEventListener?.('change', onChange);
      return () => mql.removeEventListener?.('change', onChange);
    },
    () => Boolean(getMql(query)?.matches),
    () => false
  );
}

/** Celular o tablet chica: lista en tarjetas. */
export function useIsMobile() {
  return useMediaQuery(MOBILE_QUERY);
}
