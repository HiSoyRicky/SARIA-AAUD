// WareHousePage.jsx

import {
  ArrowLeft,
  ClipboardList,
  History,
  RefreshCw,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../../shared/hooks/useAuth';
import WarehouseMovementHistorySection from '../components/WarehouseMovementHistorySection';
import WarehouseMovementModal from '../components/WarehouseMovementModal';
import WarehouseStockSection from '../components/WarehouseStockSection';
import useWarehousePage from '../hooks/useWarehousePage';

function WarehousePage({ historyOnly = false }) {
  const navigate = useNavigate();
  const { hasPermission, loggedUserName } = useAuth();
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const canCreateMovement = hasPermission('warehouse_movements.create');
  const {
    alertsOpen,
    departments,
    exportMovements,
    exportStock,
    historyDepartment,
    historyFrom,
    historyMeta,
    historyPage,
    historySearch,
    historyTo,
    historyUbication,
    loading,
    load,
    movementTypeFilter,
    movements,
    setAlertsOpen,
    setHistoryDepartment,
    setHistoryFrom,
    setHistoryPage,
    setHistorySearch,
    setHistoryTo,
    setHistoryUbication,
    setMovementTypeFilter,
    setStockPage,
    setStockSearch,
    stock,
    stockAlerts,
    stockMeta,
    stockPage,
    stockSearch,
    ubications,
  } = useWarehousePage({ historyOnly, hasPermission });

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <WarehouseIcon size={25} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Almacén</h1>
            <p className="text-sm text-slate-500">Insumos físicos, existencias y movimientos.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!historyOnly && canCreateMovement && (
            <button
              type="button"
              onClick={() => setMovementModalOpen(true)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <ClipboardList size={16} />
              Registrar movimiento
            </button>
          )}
          {!historyOnly && hasPermission('warehouse_movements.read') && (
            <button
              type="button"
              onClick={() => navigate('/almacen/historial')}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <History size={16} />
              Historial
            </button>
          )}
          {historyOnly && (
            <button
              type="button"
              onClick={() => navigate('/almacen')}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft size={16} />
              Existencias
            </button>
          )}
          <button
            type="button"
            onClick={() => load()}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={16} /> Actualizar
          </button>
        </div>
      </header>

      {!historyOnly && canCreateMovement && (
        <WarehouseMovementModal
          open={movementModalOpen}
          ubications={ubications}
          departments={departments}
          loggedUserName={loggedUserName}
          onClose={() => setMovementModalOpen(false)}
          onSaved={() => load({ showAlerts: true })}
        />
      )}

      {!historyOnly && (
        <WarehouseStockSection
          canReadStock={hasPermission('warehouse_stock.read')}
          stockAlerts={stockAlerts}
          alertsOpen={alertsOpen}
          setAlertsOpen={setAlertsOpen}
          stockSearch={stockSearch}
          setStockSearch={setStockSearch}
          exportStock={exportStock}
          loading={loading}
          stock={stock}
          stockPage={stockPage}
          stockMeta={stockMeta}
          setStockPage={setStockPage}
        />
      )}

      {historyOnly && (
        <WarehouseMovementHistorySection
          historySearch={historySearch}
          setHistorySearch={setHistorySearch}
          movementTypeFilter={movementTypeFilter}
          setMovementTypeFilter={setMovementTypeFilter}
          historyUbication={historyUbication}
          setHistoryUbication={setHistoryUbication}
          historyDepartment={historyDepartment}
          setHistoryDepartment={setHistoryDepartment}
          historyFrom={historyFrom}
          setHistoryFrom={setHistoryFrom}
          historyTo={historyTo}
          setHistoryTo={setHistoryTo}
          ubications={ubications}
          departments={departments}
          exportMovements={exportMovements}
          loading={loading}
          movements={movements}
          historyPage={historyPage}
          historyMeta={historyMeta}
          setHistoryPage={setHistoryPage}
        />
      )}
    </div>
  );
}

export default WarehousePage;
