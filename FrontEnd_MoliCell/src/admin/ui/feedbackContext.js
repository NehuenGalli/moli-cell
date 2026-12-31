import { createContext, useCallback, useContext } from 'react';

export const ConfirmContext = createContext(null);
export const ToastContext = createContext(null);

/**
 * const confirm = useConfirm();
 * if (!(await confirm({ title, message, confirmText, tone: 'danger' }))) return;
 *
 * Sin provider (por ejemplo, en tests de una página aislada) usa window.confirm.
 */
export function useConfirm() {
  const context = useContext(ConfirmContext);
  return useCallback(
    (options) => {
      const opts = typeof options === 'string' ? { message: options } : options || {};
      if (context) return context(opts);
      const text = [opts.title, opts.message].filter(Boolean).join('\n\n');
      return Promise.resolve(window.confirm(text));
    },
    [context]
  );
}

const noopToast = { show: () => {}, success: () => {}, error: () => {}, info: () => {} };

export function useToast() {
  return useContext(ToastContext) || noopToast;
}
