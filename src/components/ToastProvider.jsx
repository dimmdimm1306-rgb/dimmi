import React, { createContext, useCallback, useContext, useState } from 'react';

const ToastCtx = createContext(null);
const ConfirmCtx = createContext(null);

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}

export function useConfirm() {
  const ctx = useContext(ConfirmCtx);
  if (!ctx) throw new Error('useConfirm must be used inside <ToastProvider>');
  return ctx;
}

let _id = 0;

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmDlg, setConfirmDlg] = useState(null);

  const remove = useCallback((id) => {
    setToasts(t => t.filter(x => x.id !== id));
  }, []);

  const push = useCallback((message, kind = 'info', timeout = 3500) => {
    const id = ++_id;
    setToasts(t => [...t, { id, message, kind }]);
    if (timeout) setTimeout(() => remove(id), timeout);
    return id;
  }, [remove]);

  const toast = {
    info: (m, t) => push(m, 'info', t),
    success: (m, t) => push(m, 'success', t),
    error: (m, t) => push(m, 'error', t ?? 5000),
    warning: (m, t) => push(m, 'warning', t),
  };

  const confirm = useCallback((options) => {
    return new Promise(resolve => {
      const opts = typeof options === 'string' ? { message: options } : options || {};
      setConfirmDlg({
        title: opts.title || 'Konfirmasi',
        message: opts.message || 'Apakah Anda yakin?',
        okLabel: opts.okLabel || 'Ya, Lanjutkan',
        cancelLabel: opts.cancelLabel || 'Batal',
        danger: !!opts.danger,
        resolve,
      });
    });
  }, []);

  const handleConfirm = (ok) => {
    if (confirmDlg) confirmDlg.resolve(ok);
    setConfirmDlg(null);
  };

  return (
    <ToastCtx.Provider value={toast}>
      <ConfirmCtx.Provider value={confirm}>
        {children}

        {/* Toast Stack */}
        <div className="toast-stack" aria-live="polite">
          {toasts.map(t => (
            <div key={t.id} className={`toast toast-${t.kind}`} onClick={() => remove(t.id)}>
              <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                {t.kind === 'success' ? 'check_circle' : t.kind === 'error' ? 'error' : t.kind === 'warning' ? 'warning' : 'info'}
              </span>
              <span>{t.message}</span>
            </div>
          ))}
        </div>

        {/* Confirm Dialog */}
        {confirmDlg && (
          <div className="modal-overlay" onClick={() => handleConfirm(false)}>
            <div className="modal-panel" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
              <div className="modal-header">
                <h3>{confirmDlg.title}</h3>
              </div>
              <div className="modal-body">
                <p style={{ fontSize: 16, lineHeight: 1.6, color: 'var(--on-surface-variant)' }}>{confirmDlg.message}</p>
              </div>
              <div className="modal-footer">
                <button className="btn-outline" onClick={() => handleConfirm(false)}>{confirmDlg.cancelLabel}</button>
                <button
                  className="btn-primary"
                  style={confirmDlg.danger ? { background: 'var(--error)' } : undefined}
                  onClick={() => handleConfirm(true)}
                >
                  {confirmDlg.okLabel}
                </button>
              </div>
            </div>
          </div>
        )}
      </ConfirmCtx.Provider>
    </ToastCtx.Provider>
  );
}
