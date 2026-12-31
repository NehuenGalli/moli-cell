import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import useModalBehavior from './useModalBehavior';
import { useMediaQuery } from './useMediaQuery';

const DOCKED_QUERY = '(min-width: 1200px)';

function Frame({ title, subtitle, onClose, footer, children, as: Tag = 'div', className, labelId, panelRef, onSubmit, ...rest }) {
  return (
    <Tag
      ref={panelRef}
      tabIndex={-1}
      className={`adm-panel ${className}`}
      aria-labelledby={labelId}
      onSubmit={onSubmit}
      noValidate={Tag === 'form' ? true : undefined}
      {...rest}
    >
      <header className="adm-panel-head">
        <div>
          <h2 id={labelId}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
        <button type="button" className="adm-icon soft" onClick={onClose} aria-label="Cerrar">
          <X size={20} />
        </button>
      </header>
      <div className="adm-panel-body">{children}</div>
      {footer && <footer className="adm-panel-foot">{footer}</footer>}
    </Tag>
  );
}

/**
 * Detalle, formulario o filtros de una página.
 * - En pantallas anchas queda al costado y la lista sigue a la vista.
 * - En pantallas medianas se abre encima, desde la derecha.
 * - En el celular ocupa toda la pantalla, o es una hoja desde abajo con `sheet`.
 * Con `dialog` siempre es una ventana centrada (el formulario de producto).
 * Con `onSubmit` el panel entero es un formulario.
 */
export default function Panel({ sheet = false, wide = false, dialog = false, overlay = false, onSubmit, onClose, ...props }) {
  const isWide = useMediaQuery(DOCKED_QUERY);
  const docked = isWide && !dialog && !overlay;
  const panelRef = useRef(null);
  const labelId = useId();
  useModalBehavior(!docked, onClose);

  useEffect(() => {
    const opener = document.activeElement;
    const panel = panelRef.current;
    // En los formularios se empieza a escribir directo; en el celular no, para no abrir el teclado.
    const field = onSubmit && isWide ? panel?.querySelector('.adm-panel-body input:not([type="file"]):not([type="checkbox"])') : null;
    (field || panel)?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected && (panel?.contains(document.activeElement) || document.activeElement === document.body)) {
        opener.focus({ preventScroll: true });
      }
    };
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const frame = { ...props, onClose, onSubmit, labelId, panelRef, as: onSubmit ? 'form' : 'div' };

  if (docked) return <Frame {...frame} role="region" className={`docked ${wide ? 'wide' : ''}`} />;

  return createPortal(
    <div className={`adm adm-veil ${dialog ? 'center' : 'side'} ${sheet ? 'sheet' : ''}`} onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <Frame {...frame} role="dialog" aria-modal="true" className={dialog ? 'adm-dialog' : ''} />
    </div>,
    document.body
  );
}
