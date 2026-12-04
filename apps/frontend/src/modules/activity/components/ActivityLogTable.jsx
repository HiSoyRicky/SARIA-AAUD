import { useState } from 'react';
import {
  formatDate,
  formatValue,
  getActionConfig,
  getDiff,
  getEntityLabel,
} from '../utils/activityLogData';

function ChevronIcon({ open }) {
  return (
    <svg
      className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Action Badge
// ─────────────────────────────────────────────────────────────────────────────

function ActionBadge({ action }) {
  const config = getActionConfig(action);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${config.className}`}
    >
      <span className="text-xs">{config.icon}</span>
      {config.label}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Diff
// ─────────────────────────────────────────────────────────────────────────────

function DiffCell({ diff, logId, open, onToggle }) {
  const changes = getDiff({ diff });

  if (changes.length === 0) {
    return <span className="text-xs text-slate-300">—</span>;
  }

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`activity-diff-${logId}`}
        className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
      >
        <ChevronIcon open={open} />

        <span>
          {changes.length} {changes.length === 1 ? 'cambio' : 'cambios'}
        </span>
      </button>

    </div>
  );
}

function DiffDetails({ diff, logId }) {
  return (
    <div id={`activity-diff-${logId}`} className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 xl:grid-cols-3">
      {getDiff({ diff }).map((change, index) => (
        <div key={`${logId}-${change.field || 'field'}-${index}`} className="min-w-0 rounded-lg border border-slate-200 bg-white p-3">
          <div className="mb-2 text-xs font-semibold text-slate-700">{change.field || `Campo ${index + 1}`}</div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 text-xs">
            <div className="min-w-0"><span className="mb-1 block text-[10px] font-medium text-slate-500">Antes</span><span className="block whitespace-pre-wrap break-words rounded-md bg-rose-50 px-2 py-1 text-rose-700">{formatValue(change.from)}</span></div>
            <span className="mt-5 text-slate-400" aria-hidden="true">→</span>
            <div className="min-w-0"><span className="mb-1 block text-[10px] font-medium text-slate-500">Después</span><span className="block whitespace-pre-wrap break-words rounded-md bg-emerald-50 px-2 py-1 text-emerald-700">{formatValue(change.to)}</span></div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Filters
// ─────────────────────────────────────────────────────────────────────────────

function TableSkeleton() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, index) => (
        <tr key={index} className="border-b border-slate-100">
          {Array.from({ length: 7 }).map((__, cellIndex) => (
            <td key={cellIndex} className="px-4 py-4">
              <div className="h-4 animate-pulse rounded bg-slate-100" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

function EmptyState() {
  return (
    <tr>
      <td colSpan={7} className="px-6 py-16 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-xl text-slate-400">
          ◌
        </div>

        <h3 className="mt-4 text-sm font-semibold text-slate-700">No hay registros</h3>

        <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-slate-400">
          No encontramos actividades que coincidan con los filtros seleccionados.
        </p>
      </td>
    </tr>
  );
}

function renderTableContent(logs, Loading) {
  if (Loading) {
    return <TableSkeleton />;
  }

  if (logs.length === 0) {
    return <EmptyState />;
  }

  return logs.map((log) => <LogRow key={log.id} log={log} />);
}

export function LogTable({ logs, loading }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1050px] text-sm">
          <caption className="sr-only">Historial de actividad del sistema</caption>

          <thead className="border-b border-slate-200 bg-slate-50/80">
            <tr>
              <TableHeader>Fecha y hora</TableHeader>
              <TableHeader>Acción</TableHeader>
              <TableHeader>Entidad</TableHeader>
              <TableHeader>Registro</TableHeader>
              <TableHeader>Usuario</TableHeader>
              <TableHeader>IP</TableHeader>
              <TableHeader>Cambios</TableHeader>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">{renderTableContent(logs, loading)}</tbody>
        </table>
      </div>
    </section>
  );
}

function TableHeader({ children }) {
  return (
    <th
      scope="col"
      className="px-4 py-3 text-left text-[10px] font-bold uppercase tracking-[0.08em] text-slate-500"
    >
      {children}
    </th>
  );
}

function LogRow({ log }) {
  const [open, setOpen] = useState(false);
  return (
    <>
    <tr className="group transition-colors hover:bg-slate-50/70">
      <td className="whitespace-nowrap px-4 py-4 align-top">
        <div className="font-mono text-xs font-medium text-slate-700">
          {formatDate(log.createdAt)}
        </div>
      </td>

      <td className="whitespace-nowrap px-4 py-4 align-top">
        <ActionBadge action={log.action} />
      </td>

      <td className="px-4 py-4 align-top">
        <span className="font-medium text-slate-700">
          {getEntityLabel(log.entityType, log.entityLabel)}
        </span>
      </td>

      <td className="px-4 py-4 align-top">
        {log.recordLabel || log.entityId ? (
          <div className="max-w-[260px] space-y-1">
            {log.recordLabel && (
              <p className="line-clamp-3 whitespace-pre-line text-xs font-medium leading-5 text-slate-700">
                {log.recordLabel}
              </p>
            )}

            {log.entityId && (
              <span className="inline-flex rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] font-medium text-slate-500">
                #{log.entityId}
              </span>
            )}
          </div>
        ) : (
          <span className="text-slate-300">—</span>
        )}
      </td>

      <td className="px-4 py-4 align-top">
        {log.user ? (
          <div>
            <p className="text-xs font-semibold text-slate-700">
              {log.user.name || log.user.nombre_completo || 'Usuario'}
            </p>

            {log.user.id && <p className="mt-0.5 text-[10px] text-slate-400">ID #{log.user.id}</p>}
          </div>
        ) : (
          <span className="text-xs text-slate-400">Sistema</span>
        )}
      </td>

      <td className="px-4 py-4 align-top">
        <span className="font-mono text-xs text-slate-500">{log.ipAddress || '—'}</span>
      </td>

      <td className="px-4 py-4 align-top">
        <DiffCell diff={log.diff} logId={log.id} open={open} onToggle={() => setOpen((value) => !value)} />
      </td>
    </tr>
    {open && <tr><td colSpan={7} className="px-4 pb-4"><DiffDetails diff={log.diff} logId={log.id} /></td></tr>}
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────────────────────
