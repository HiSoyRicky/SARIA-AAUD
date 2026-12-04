import {
  ACTION_OPTIONS,
  ENTITY_OPTIONS,
  formatNumber,
  getActionConfig,
  getEntityLabel,
} from '../utils/activityLogData';

function FilterIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M4 6h16M7 12h10M10 18h4" />
    </svg>
  );
}

function FilterBar({ filters, total, hasFilters, onChange, onClear, onQuickDate }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <FilterIcon />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-slate-900">Filtros de auditoría</h2>

              <p className="text-xs text-slate-400">Filtra los registros que deseas consultar</p>
            </div>
          </div>

          <span className="text-xs font-medium text-slate-400">
            {formatNumber(total)} registros
          </span>
        </div>
      </div>

      <div className="p-5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div>
            <label
              htmlFor="activity-entity"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Entidad
            </label>

            <select
              id="activity-entity"
              value={filters.entityType}
              onChange={(event) => onChange('entityType', event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            >
              {ENTITY_OPTIONS.map((option) => (
                <option key={option.value || 'all'} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="activity-action"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Acción
            </label>

            <select
              id="activity-action"
              value={filters.action}
              onChange={(event) => onChange('action', event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            >
              {ACTION_OPTIONS.map((option) => (
                <option key={option.value || 'all'} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="activity-user"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Usuario
            </label>

            <input
              id="activity-user"
              type="search"
              placeholder="Nombre del usuario"
              value={filters.userName}
              onChange={(event) => onChange('userName', event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label
              htmlFor="activity-from"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Desde
            </label>

            <input
              id="activity-from"
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(event) => onChange('from', event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label
              htmlFor="activity-to"
              className="mb-1.5 block text-xs font-medium text-slate-600"
            >
              Hasta
            </label>

            <input
              id="activity-to"
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(event) => onChange('to', event.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap gap-2">
            <span className="mr-1 self-center text-xs font-medium text-slate-400">Periodo:</span>

            <button
              type="button"
              onClick={() => onQuickDate('today')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
              Hoy
            </button>

            <button
              type="button"
              onClick={() => onQuickDate('7days')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
              Últimos 7 días
            </button>

            <button
              type="button"
              onClick={() => onQuickDate('30days')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
              Últimos 30 días
            </button>

            <button
              type="button"
              onClick={() => onQuickDate('month')}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
              Este mes
            </button>
          </div>

          <button
            type="button"
            onClick={onClear}
            disabled={!hasFilters}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Limpiar filtros
          </button>
        </div>

        {hasFilters && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Activos:
            </span>

            {filters.entityType && (
              <FilterTag
                label={getEntityLabel(filters.entityType)}
                onRemove={() => onChange('entityType', '')}
              />
            )}

            {filters.action && (
              <FilterTag
                label={getActionConfig(filters.action).label}
                onRemove={() => onChange('action', '')}
              />
            )}

            {filters.userName && (
              <FilterTag
                label={`Usuario: ${filters.userName}`}
                onRemove={() => onChange('userName', '')}
              />
            )}

            {filters.from && (
              <FilterTag label={`Desde ${filters.from}`} onRemove={() => onChange('from', '')} />
            )}

            {filters.to && (
              <FilterTag label={`Hasta ${filters.to}`} onRemove={() => onChange('to', '')} />
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function FilterTag({ label, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
      {label}

      <button
        type="button"
        onClick={onRemove}
        className="ml-0.5 rounded-full p-0.5 hover:bg-indigo-100"
        aria-label={`Quitar filtro ${label}`}
      >
        ×
      </button>
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Table
// ─────────────────────────────────────────────────────────────────────────────

export default FilterBar;
