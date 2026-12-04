import { AlertTriangle, Loader2, Mail, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';

export default function NotificationRecipientDeleteModal({ recipient, deleting, onClose, onConfirm }) {
  useEffect(() => {
    if (!recipient) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !deleting) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [recipient, deleting, onClose]);

  if (!recipient) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
      onClick={() => !deleting && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-recipient-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-50">
            <AlertTriangle className="h-6 w-6 text-red-600" />
          </div>

          <button
            type="button"
            aria-label="Cerrar"
            disabled={deleting}
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h3 id="delete-recipient-title" className="mt-4 text-lg font-bold text-slate-900">
          Eliminar destinatario
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          ¿Estás seguro de que deseas eliminar este destinatario? Dejará de recibir notificaciones
          de nuevas incidencias.
        </p>

        <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <Mail className="h-5 w-5 shrink-0 text-slate-400" />
          <span className="break-all text-sm font-medium text-slate-700">{recipient.email}</span>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {deleting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="h-4 w-4" />
            )}
            {deleting ? 'Eliminando...' : 'Eliminar'}
          </button>
        </div>
      </div>
    </div>
  );
}
