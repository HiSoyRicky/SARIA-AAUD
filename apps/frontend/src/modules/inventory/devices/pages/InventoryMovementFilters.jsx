import PropTypes from 'prop-types';
import { ACTION_OPTIONS } from './inventoryMovementsModel';

export default function InventoryMovementFilters({
  searchInput,
  setSearchInput,
  actorInput,
  setActorInput,
  action,
  setAction,
  from,
  setFrom,
  to,
  setTo,
  clearFilters,
}) {
  return (
    <div className="grid grid-cols-1 gap-3 p-4 bg-white border rounded-lg shadow-sm md:grid-cols-4 xl:grid-cols-6">
      <input
        type="text"
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
        placeholder="Buscar en los datos registrados del movimiento..."
        className="px-3 py-2 text-sm border rounded md:col-span-2 xl:col-span-3"
      />

      <input
        type="text"
        value={actorInput}
        onChange={(e) => setActorInput(e.target.value)}
        placeholder="Filtrar por actor"
        aria-label="Filtrar historial por actor"
        className="px-3 py-2 text-sm border rounded"
      />

      <select
        value={action}
        onChange={(e) => setAction(e.target.value)}
        className="px-3 py-2 text-sm border rounded"
      >
        {ACTION_OPTIONS.map((option) => (
          <option key={option.value || 'all-actions'} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <input
        type="date"
        value={from}
        onChange={(e) => setFrom(e.target.value)}
        className="px-3 py-2 text-sm border rounded"
        title="Desde"
      />

      <input
        type="date"
        value={to}
        onChange={(e) => setTo(e.target.value)}
        className="px-3 py-2 text-sm border rounded"
        title="Hasta"
      />

      <button
        type="button"
        onClick={clearFilters}
        className="px-3 py-2 text-sm border rounded text-slate-600 hover:bg-slate-50"
      >
        Limpiar
      </button>
    </div>
  );
}

InventoryMovementFilters.propTypes = {
  searchInput: PropTypes.string.isRequired,
  setSearchInput: PropTypes.func.isRequired,
  actorInput: PropTypes.string.isRequired,
  setActorInput: PropTypes.func.isRequired,
  action: PropTypes.string.isRequired,
  setAction: PropTypes.func.isRequired,
  from: PropTypes.string.isRequired,
  setFrom: PropTypes.func.isRequired,
  to: PropTypes.string.isRequired,
  setTo: PropTypes.func.isRequired,
  clearFilters: PropTypes.func.isRequired,
};
