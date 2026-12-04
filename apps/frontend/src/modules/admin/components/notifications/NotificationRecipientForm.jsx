import { Loader2, Mail, MailPlus, Plus } from 'lucide-react';

export default function NotificationRecipientForm({
  email,
  onEmailChange,
  onSubmit,
  inputClass,
  disabled,
  loadError,
  saving,
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
          <MailPlus className="h-5 w-5" />
        </div>

        <div>
          <h3 className="text-sm font-bold text-slate-800">Agregar destinatario</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Registra un nuevo correo para recibir notificaciones.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

          <input
            type="email"
            aria-label="Correo electrónico del destinatario"
            value={email}
            onChange={onEmailChange}
            placeholder="correo@aaud.gob.pa"
            autoComplete="email"
            disabled={disabled || loadError}
            className={`${inputClass} pl-10 disabled:bg-slate-50`}
            required
          />
        </div>

        <button
          type="submit"
          disabled={disabled || loadError || !email.trim()}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-5 w-5" />}
          {saving ? 'Agregando...' : 'Agregar destinatario'}
        </button>
      </form>
    </div>
  );
}
