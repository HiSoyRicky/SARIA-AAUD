function RefreshIcon({ className = 'h-4 w-4' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M20 11a8.1 8.1 0 0 0-14.9-4M4 5v5h5" />
      <path d="M4 13a8.1 8.1 0 0 0 14.9 4M20 19v-5h-5" />
    </svg>
  );
}

export default function ActivityLogHeader({ loading, refreshing, onRefresh }) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
            Auditoría
          </span>

          <span className="text-xs text-slate-400">Registro de operaciones</span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Historial de actividad
        </h1>

        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Consulta y revisa las operaciones realizadas en el sistema, incluyendo cambios,
          usuarios, fechas y registros afectados.
        </p>
      </div>

      <button
        type="button"
        onClick={onRefresh}
        disabled={loading || refreshing}
        className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <RefreshIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />

        {refreshing ? 'Actualizando...' : 'Actualizar'}
      </button>
    </header>
  );
}
