import {
  AlertTriangle,
  ClipboardList,
  Download,
  History,
  Laptop,
  MapPin,
  PackageCheck,
  Plus,
} from 'lucide-react';
import PropTypes from 'prop-types';

export default function InventoryPageHeader({
  scope,
  userType,
  canTrackPendingTransfers,
  pendingTransfersLoading,
  pendingTransfersCount,
  canCreateInventory,
  canRequestInventory,
  inventoryMetrics,
  onShowPendingTransfers,
  onExport,
  onShowHistory,
  onAddInventory,
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-200 bg-slate-50 px-5 py-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
            <Laptop size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-950">
              {scope === 'bienes' ? 'Bienes patrimoniales' : 'Inventario de equipos'}
            </h1>
            <p className="text-sm text-slate-500">
              {scope === 'bienes'
                ? 'Consulta, filtra y traslada los bienes patrimoniales registrados.'
                : 'Consulta, filtra y gestiona los equipos registrados.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {canTrackPendingTransfers && (
            <button
              type="button"
              onClick={onShowPendingTransfers}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 text-sm font-semibold text-amber-800 transition hover:bg-amber-100"
            >
              <ClipboardList size={16} />
              Traslados pendientes
              <span className="rounded-full bg-amber-600 px-2 py-0.5 text-xs font-bold leading-none text-white">
                {pendingTransfersLoading ? '...' : pendingTransfersCount}
              </span>
            </button>
          )}

          {['admin', 'consultor', 'tecnico'].includes(userType) && (
            <>
              <button
                type="button"
                onClick={onExport}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                <Download size={16} />
                Exportar
              </button>

              <button
                type="button"
                onClick={onShowHistory}
                className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <History size={16} />
                Historial
              </button>
            </>
          )}

          {(canCreateInventory || canRequestInventory) && (
            <button
              type="button"
              onClick={onAddInventory}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Plus size={16} />
              {canCreateInventory ? 'Nuevo equipo' : 'Solicitar alta de activo'}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-px bg-slate-200 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-white px-5 py-4 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <Laptop size={15} />
            Total
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-950">{inventoryMetrics.total}</div>
        </div>
        <div className="bg-white px-5 py-4 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wide text-emerald-600">
            <PackageCheck size={15} />
            Activos
          </div>
          <div className="mt-2 text-3xl font-bold text-emerald-600">{inventoryMetrics.active}</div>
        </div>
        <div className="bg-white px-5 py-4 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-600">
            <AlertTriangle size={15} />
            Revisar
          </div>
          <div className="mt-2 text-3xl font-bold text-amber-600">{inventoryMetrics.warning}</div>
        </div>
        <div className="bg-white px-5 py-4 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-wide text-blue-600">
            <MapPin size={15} />
            Ubicaciones
          </div>
          <div className="mt-2 text-3xl font-bold text-blue-600">{inventoryMetrics.locations}</div>
        </div>
      </div>
    </section>
  );
}

InventoryPageHeader.propTypes = {
  scope: PropTypes.string.isRequired,
  userType: PropTypes.string,
  canTrackPendingTransfers: PropTypes.bool.isRequired,
  pendingTransfersLoading: PropTypes.bool.isRequired,
  pendingTransfersCount: PropTypes.number.isRequired,
  canCreateInventory: PropTypes.bool.isRequired,
  canRequestInventory: PropTypes.bool.isRequired,
  inventoryMetrics: PropTypes.shape({
    total: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    active: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    warning: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    locations: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  }).isRequired,
  onShowPendingTransfers: PropTypes.func.isRequired,
  onExport: PropTypes.func.isRequired,
  onShowHistory: PropTypes.func.isRequired,
  onAddInventory: PropTypes.func.isRequired,
};
