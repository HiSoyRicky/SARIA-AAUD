import { formatNumber } from '../utils/activityLogData';

function StatCard({ label, value, description, type }) {
  const config = {
    total: {
      icon: 'Σ',
      iconClass: 'bg-slate-100 text-slate-700',
    },
    create: {
      icon: '+',
      iconClass: 'bg-emerald-100 text-emerald-700',
    },
    update: {
      icon: '↻',
      iconClass: 'bg-amber-100 text-amber-700',
    },
    delete: {
      icon: '×',
      iconClass: 'bg-rose-100 text-rose-700',
    },
  };

  const current = config[type] || config.total;

  return (
    <div className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>

          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {formatNumber(value)}
          </p>

          <p className="mt-1 text-xs text-slate-400">{description}</p>
        </div>

        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-bold ${current.iconClass}`}
        >
          {current.icon}
        </div>
      </div>
    </div>
  );
}

export default function ActivityLogSummary({ stats }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        type="total"
        label="Total de registros"
        value={stats.total}
        description="Registros encontrados"
      />

      <StatCard
        type="create"
        label="Creaciones"
        value={stats.creates}
        description="Operaciones CREATE"
      />

      <StatCard
        type="update"
        label="Actualizaciones"
        value={stats.updates}
        description="Operaciones UPDATE"
      />

      <StatCard
        type="delete"
        label="Eliminaciones"
        value={stats.deletes}
        description="Operaciones DELETE"
      />
    </div>
  );
}
