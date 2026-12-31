import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useConfirm } from './feedbackContext';

/**
 * Panel lateral de una página: detalle, formulario o filtros, de a uno por vez.
 *
 * Los formularios avisan si tienen cambios sin guardar con useUnsaved(panel.unsaved, ...):
 * así también se pregunta antes de descartarlos al tocar otra fila de la lista.
 */
export function usePanel(initial = null) {
  const confirm = useConfirm();
  const [current, setCurrent] = useState(initial);
  const unsaved = useRef(null);

  /** Cambia el panel sin preguntar. Se usa después de guardar. */
  const show = useCallback((next) => {
    unsaved.current = null;
    setCurrent(next);
  }, []);

  /** true si no hay nada sin guardar o si se aceptó descartarlo. */
  const canLeave = useCallback(async () => !unsaved.current || confirm(unsaved.current), [confirm]);
  const open = useCallback(
    (next) => {
      if (!unsaved.current) return show(next);
      return canLeave().then((ok) => ok && show(next));
    },
    [canLeave, show]
  );
  const close = useCallback(() => open(null), [open]);

  return { current, type: current?.type || null, open, close, show, update: setCurrent, canLeave, unsaved };
}

export function useUnsaved(ref, dirty, message, title = '¿Descartar los cambios?') {
  useEffect(() => {
    if (!ref) return undefined;
    ref.current = dirty ? { title, message, confirmText: 'Descartar', cancelText: 'Seguir editando', tone: 'danger' } : null;
    return () => {
      ref.current = null;
    };
  }, [ref, dirty, message, title]);
}

/** Cierra un desplegable al tocar afuera o con Escape. */
export function useDismiss(open, onClose) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return undefined;
    const outside = (event) => {
      if (!ref.current?.contains(event.target)) closeRef.current();
    };
    const escape = (event) => {
      if (event.key !== 'Escape') return;
      // Que Escape cierre solo el desplegable y no el panel que lo contiene.
      event.stopPropagation();
      closeRef.current();
      ref.current?.querySelector('[aria-expanded]')?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open]);
  return ref;
}

/** Abre algo cuando la URL trae ?param=1 (accesos de “Crear” e Inicio) y limpia la URL. */
export function useOpenFromUrl(param, onOpen) {
  const [searchParams, setSearchParams] = useSearchParams();
  const openRef = useRef(onOpen);
  useEffect(() => {
    openRef.current = onOpen;
  });
  useEffect(() => {
    if (!searchParams.has(param)) return;
    const value = searchParams.get(param);
    const next = new URLSearchParams(searchParams);
    next.delete(param);
    setSearchParams(next, { replace: true });
    openRef.current(value);
  }, [param, searchParams, setSearchParams]);
}
