import { useEffect, useRef } from 'react';

// Comportamiento común de modales y paneles del admin:
//  - Escape cierra el de más arriba.
//  - El botón Atrás de Android / del navegador cierra el modal en vez de salir de la página.
//  - El fondo no scrollea mientras haya alguno abierto.
// El cierre siempre pasa por onRequestClose, así la página puede preguntar antes
// de descartar cambios.

const openStack = []; // [{ id, onBack }]
let ignoredPops = 0;
let scrollLocks = 0;
let previousOverflow = '';
let popListenerInstalled = false;

function lockScroll() {
  if (scrollLocks === 0) {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  scrollLocks += 1;
}

function unlockScroll() {
  scrollLocks = Math.max(0, scrollLocks - 1);
  if (scrollLocks === 0) document.body.style.overflow = previousOverflow;
}

const canUseHistory = () =>
  typeof window !== 'undefined' &&
  typeof window.history?.pushState === 'function' &&
  !/jsdom/i.test(navigator?.userAgent || '');

function installPopListener() {
  if (popListenerInstalled) return;
  popListenerInstalled = true;
  window.addEventListener('popstate', () => {
    if (ignoredPops > 0) {
      ignoredPops -= 1;
      return;
    }
    const top = openStack[openStack.length - 1];
    top?.onBack?.();
  });
}

export default function useModalBehavior(open, onRequestClose, { history = true } = {}) {
  const closeRef = useRef(onRequestClose);

  useEffect(() => {
    closeRef.current = onRequestClose;
  });

  useEffect(() => {
    if (!open) return undefined;

    const id = `modal-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const useHistory = history && canUseHistory();
    const pushEntry = () => {
      window.history.pushState({ ...(window.history.state || {}), __adminModal: id }, '');
    };

    const entry = {
      id,
      onBack: useHistory
        ? () => {
            // Volvemos a poner la entrada: si la página decide no cerrar (por ejemplo,
            // porque hay cambios sin guardar), el próximo Atrás vuelve a pasar por acá.
            pushEntry();
            closeRef.current?.();
          }
        : null,
    };

    openStack.push(entry);
    lockScroll();
    if (useHistory) {
      installPopListener();
      pushEntry();
    }

    const handleKeyDown = (event) => {
      if (event.key !== 'Escape' || openStack[openStack.length - 1] !== entry) return;
      event.stopPropagation();
      closeRef.current?.();
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const index = openStack.lastIndexOf(entry);
      if (index !== -1) openStack.splice(index, 1);
      unlockScroll();
      // Solo sacamos la entrada si sigue siendo la actual. Si el modal se cerró
      // porque la página navegó a otra ruta, no hay que volver atrás.
      if (useHistory && window.history.state?.__adminModal === id) {
        ignoredPops += 1;
        window.history.back();
      }
    };
  }, [open, history]);
}
