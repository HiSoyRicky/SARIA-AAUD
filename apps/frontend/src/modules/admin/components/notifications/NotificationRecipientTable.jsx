import { AlertTriangle, Inbox, Loader2, Mail, Search, Trash2 } from 'lucide-react';

function StatusSwitch({ active, disabled, onChange, email }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label={`Notificaciones para ${email}`}
      disabled={disabled}
      onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-50 ${
        active ? 'bg-emerald-500' : 'bg-slate-300'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          active ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export default function NotificationRecipientTable({
  filteredRecipients,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onClearFilters,
  onRetry,
  onDeleteRequest,
  onToggleActive,
  updatingIds,
  loading,
  loadError,
  canUpdate,
  canDelete,
  isBusy,
  columnCount,
  inputClass,
  stats,
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Encabezado de tabla */}
      <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="font-bold text-slate-800">Destinatarios registrados</h3>

          <p className="mt-1 text-xs text-slate-500">Consulta y administra los correos configurados.</p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

            <input
              type="search"
              aria-label="Buscar destinatario"
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder="Buscar correo..."
              className={`${inputClass} pl-9 sm:w-64`}
            />
          </div>

          <select
            aria-label="Filtrar por estado"
            value={statusFilter}
            onChange={(event) => onStatusFilterChange(event.target.value)}
            className={`${inputClass} cursor-pointer sm:w-36`}
          >
            <option value="all">Todos</option>
            <option value="active">Activos</option>
            <option value="inactive">Inactivos</option>
          </select>
        </div>
      </div>

      {/* Contenido de tabla */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-5 py-3.5 text-left">Destinatario</th>
              <th className="px-5 py-3.5 text-center">Estado</th>
              {canUpdate && <th className="px-5 py-3.5 text-center">Notificaciones</th>}
              {canDelete && <th className="px-5 py-3.5 text-right">Acciones</th>}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {/* Skeleton de carga */}
            {loading &&
              Array.from({ length: 3 }).map((_, index) => (
                <tr key={`skeleton-${index}`}>
                  <td className="px-5 py-4">
                    <div className="flex animate-pulse items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-slate-100" />
                      <div className="space-y-2">
                        <div className="h-3 w-36 rounded bg-slate-100" />
                        <div className="h-2 w-24 rounded bg-slate-100" />
                      </div>
                    </div>
                  </td>

                  {Array.from({ length: columnCount - 1 }).map((_, column) => (
                    <td key={column} className="px-5 py-4">
                      <div className="mx-auto h-5 w-16 animate-pulse rounded-full bg-slate-100" />
                    </td>
                  ))}
                </tr>
              ))}

            {/* Error de carga */}
            {!loading && loadError && (
              <tr>
                <td colSpan={columnCount} className="px-5 py-12">
                  <div className="flex flex-col items-center text-center">
                    <AlertTriangle className="mb-3 h-8 w-8 text-amber-500" />

                    <p className="font-semibold text-slate-700">
                      No se pudieron cargar los destinatarios
                    </p>

                    <button
                      type="button"
                      onClick={onRetry}
                      className="mt-3 text-sm font-semibold text-blue-600 hover:underline"
                    >
                      Intentar nuevamente
                    </button>
                  </div>
                </td>
              </tr>
            )}

            {/* Estado vacío */}
            {!loading && !loadError && filteredRecipients.length === 0 && (
              <tr>
                <td colSpan={columnCount} className="px-5 py-14">
                  <div className="flex flex-col items-center text-center">
                    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100">
                      {search || statusFilter !== 'all' ? (
                        <Search className="h-7 w-7 text-slate-400" />
                      ) : (
                        <Inbox className="h-7 w-7 text-slate-400" />
                      )}
                    </div>

                    <h4 className="font-semibold text-slate-700">
                      {search || statusFilter !== 'all'
                        ? 'No se encontraron resultados'
                        : 'No hay destinatarios registrados'}
                    </h4>

                    <p className="mt-1 max-w-xs text-sm text-slate-400">
                      {search || statusFilter !== 'all'
                        ? 'Intenta cambiar los filtros de búsqueda.'
                        : 'Los destinatarios configurados aparecerán aquí.'}
                    </p>

                    {(search || statusFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={onClearFilters}
                        className="mt-4 text-sm font-semibold text-blue-600 hover:underline"
                      >
                        Limpiar filtros
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}

            {/* Destinatarios */}
            {!loading &&
              !loadError &&
              filteredRecipients.map((recipient) => {
                const isUpdating = updatingIds.includes(recipient.id);

                return (
                  <tr key={recipient.id} className="group transition-colors hover:bg-slate-50/70">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                            recipient.active
                              ? 'bg-blue-50 text-blue-600'
                              : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          <Mail className="h-5 w-5" />
                        </div>

                        <div className="min-w-0">
                          <p className="break-all font-semibold text-slate-700">{recipient.email}</p>
                          <p className="mt-0.5 text-xs text-slate-400">
                            Notificaciones de incidencias
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 text-center">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          recipient.active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            recipient.active ? 'bg-emerald-500' : 'bg-slate-400'
                          }`}
                        />
                        {recipient.active ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>

                    {canUpdate && (
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          {isUpdating ? (
                            <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
                          ) : (
                            <StatusSwitch
                              email={recipient.email}
                              active={recipient.active}
                              disabled={isBusy}
                              onChange={() => onToggleActive(recipient)}
                            />
                          )}
                        </div>
                      </td>
                    )}

                    {canDelete && (
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          title="Eliminar destinatario"
                          aria-label={`Eliminar ${recipient.email}`}
                          disabled={isBusy}
                          onClick={() => onDeleteRequest(recipient)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-all hover:bg-red-50 hover:text-red-600 active:scale-95 disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {/* Pie de tabla */}
      {!loading && !loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3.5">
          <p className="text-xs text-slate-500">
            Mostrando{' '}
            <span className="font-semibold text-slate-700">{filteredRecipients.length}</span> de{' '}
            <span className="font-semibold text-slate-700">{stats.total}</span> destinatarios
          </p>

          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-500">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {stats.active} activos
            </span>

            <span className="flex items-center gap-1.5 text-slate-500">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              {stats.inactive} inactivos
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
