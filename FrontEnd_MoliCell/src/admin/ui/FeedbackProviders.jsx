import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, Info, X } from 'lucide-react';
import useModalBehavior from './useModalBehavior';
import { ConfirmContext, ToastContext } from './feedbackContext';

/* ───────────── Confirmaciones ───────────── */

function ConfirmDialog({ request, onAnswer }) {
  const cancelRef = useRef(null);
  useModalBehavior(Boolean(request), () => onAnswer(false));

  useEffect(() => {
    if (request) cancelRef.current?.focus();
  }, [request]);

  if (!request) return null;
  const danger = request.tone === 'danger';

  return createPortal(
    <div className="adm adm-veil center confirm" style={{ zIndex: 1000 }} onPointerDown={(event) => event.target === event.currentTarget && onAnswer(false)}>
      <div
        className="adm-confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="adm-confirm-title"
        aria-describedby={request.message ? 'adm-confirm-message' : undefined}
      >
        <span className={`bubble ${danger ? 'danger' : ''}`} aria-hidden="true">
          {danger ? <AlertTriangle size={24} /> : <Check size={24} strokeWidth={2.6} />}
        </span>
        <h2 id="adm-confirm-title">{request.title || '¿Confirmás esta acción?'}</h2>
        {request.message && <p id="adm-confirm-message">{request.message}</p>}
        <div className="acts">
          <button ref={cancelRef} type="button" className="adm-btn outline" onClick={() => onAnswer(false)}>
            {request.cancelText || 'Cancelar'}
          </button>
          <button type="button" className={`adm-btn ${danger ? 'red' : 'lime'}`} onClick={() => onAnswer(true)}>
            {request.confirmText || 'Confirmar'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback((options) => {
    resolverRef.current?.(false);
    return new Promise((resolve) => {
      resolverRef.current = resolve;
      setRequest(options);
    });
  }, []);

  const answer = useCallback((value) => {
    resolverRef.current?.(value);
    resolverRef.current = null;
    setRequest(null);
  }, []);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <ConfirmDialog request={request} onAnswer={answer} />
    </ConfirmContext.Provider>
  );
}

/* ───────────── Avisos (toasts) ───────────── */

const TOAST_ICONS = { success: Check, error: AlertTriangle, info: Info };

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const show = useCallback(
    (message, type = 'success') => {
      if (!message) return;
      const id = `${Date.now()}-${Math.random()}`;
      // Como mucho dos a la vez: el nuevo reemplaza al más viejo.
      setToasts((current) => [...current.slice(-1), { id, message, type }]);
      timers.current.set(id, setTimeout(() => dismiss(id), type === 'error' ? 5000 : 3200));
    },
    [dismiss]
  );

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => clearTimeout(timer));
  }, []);

  const api = useMemo(
    () => ({
      show,
      success: (message) => show(message, 'success'),
      error: (message) => show(message, 'error'),
      info: (message) => show(message, 'info'),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div className="adm adm-toasts" role="status" aria-live="polite">
          {toasts.map((toast) => {
            const Icon = TOAST_ICONS[toast.type] || Info;
            return (
              <div key={toast.id} className={`adm-toast ${toast.type}`}>
                <Icon size={20} strokeWidth={2.6} aria-hidden="true" />
                <span>{toast.message}</span>
                <button type="button" className="adm-icon" onClick={() => dismiss(toast.id)} aria-label="Cerrar aviso">
                  <X size={18} />
                </button>
              </div>
            );
          })}
        </div>,
        document.body
      )}
    </ToastContext.Provider>
  );
}
