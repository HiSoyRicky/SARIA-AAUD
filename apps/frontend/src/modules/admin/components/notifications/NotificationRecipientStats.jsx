import { BellOff, BellRing, Users } from 'lucide-react';

const iconColors = {
  blue: 'bg-blue-50 text-blue-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  slate: 'bg-slate-100 text-slate-500',
};

function StatCard({ icon: Icon, label, value, color }) {
  return (
    <div className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 sm:text-sm">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">{value}</p>
        </div>

        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${iconColors[color]}`}
        >
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </div>
  );
}

export default function NotificationRecipientStats({ stats, loading, loadError }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <StatCard
        icon={Users}
        label="Total destinatarios"
        value={loading || loadError ? '—' : stats.total}
        color="blue"
      />

      <StatCard
        icon={BellRing}
        label="Activos"
        value={loading || loadError ? '—' : stats.active}
        color="emerald"
      />

      <StatCard
        icon={BellOff}
        label="Inactivos"
        value={loading || loadError ? '—' : stats.inactive}
        color="slate"
      />
    </div>
  );
}
