import { useState, useEffect } from 'react';
import { Trash2, AlertTriangle } from 'lucide-react';

let activeConfirmHandler = null;

export function confirmModal(options) {
  const config = typeof options === 'string' ? { message: options } : (options || {});
  return new Promise((resolve) => {
    if (activeConfirmHandler) {
      activeConfirmHandler({
        ...config,
        resolve: (val) => {
          resolve(val);
        }
      });
    } else {
      resolve(window.confirm(config.message || 'Are you sure?'));
    }
  });
}

export function GlobalConfirmDialog() {
  const [dialog, setDialog] = useState(null);

  useEffect(() => {
    activeConfirmHandler = (config) => {
      setDialog(config);
    };
    return () => {
      activeConfirmHandler = null;
    };
  }, []);

  if (!dialog) return null;

  const handleConfirm = () => {
    const res = dialog.resolve;
    setDialog(null);
    if (res) res(true);
  };

  const handleCancel = () => {
    const res = dialog.resolve;
    setDialog(null);
    if (res) res(false);
  };

  const isDanger = dialog.danger !== false;

  return (
    <div className="overlay confirm-overlay" onClick={handleCancel}>
      <div
        className="modal confirm-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div
          className="confirm-icon-wrap"
          style={{
            background: isDanger ? '#fee2e2' : '#e6f1ff',
            color: isDanger ? '#ef4444' : '#2f80ed'
          }}
        >
          {isDanger ? <Trash2 size={24} /> : <AlertTriangle size={24} />}
        </div>
        <h3 className="confirm-title">{dialog.title || 'Delete Confirmation'}</h3>
        <p className="confirm-message">{dialog.message}</p>
        <div className="confirm-actions">
          <button type="button" className="btn" onClick={handleCancel}>
            {dialog.cancelText || 'Cancel'}
          </button>
          <button
            type="button"
            className="btn"
            style={{
              background: isDanger ? '#ef4444' : '#1dbb8d',
              borderColor: isDanger ? '#ef4444' : '#1dbb8d',
              color: '#fff',
              fontWeight: 600
            }}
            onClick={handleConfirm}
          >
            {dialog.confirmText || 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}

