import { FilterX, Search } from 'lucide-react';
import PropTypes from 'prop-types';
import { MOVEMENT_OPTIONS } from './tonerMovementsModel';

export default function TonerMovementFilters({
  searchInput,
  setSearchInput,
  movementType,
  setMovementType,
  from,
  setFrom,
  to,
  setTo,
  hasFilters,
  clearFilters,
}) {
  return (
    <div className="grid grid-cols-1 gap-3 border-b border-slate-200 px-5 py-4 md:grid-cols-4 xl:grid-cols-7">
      <div className="relative md:col-span-2 xl:col-span-3">
        <Search
          size={18}
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="text"
          placeholder="Buscar por tóner, nota, ubicación, departamento o retiró"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="h-10 w-full rounded-md border border-slate-300 bg-white pl-10 pr-3 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
      </div>

      <select
        value={movementType}
        onChange={(e) => setMovementType(e.target.value)}
        className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
      >
        {MOVEMENT_OPTIONS.map((option) => (
          <option key={option.value || 'all'} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      <input
        type="date"
        value={from}
        onChange={(e) => setFrom(e.target.value)}
        className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        title="Desde"
      />

      <input
        type="date"
        value={to}
        onChange={(e) => setTo(e.target.value)}
        className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        title="Hasta"
      />

      <button
        type="button"
        onClick={clearFilters}
        disabled={!hasFilters}
        className={`inline-flex h-10 items-center justify-center gap-2 rounded-md border px-4 text-sm font-semibold transition ${
          hasFilters
            ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            : 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
        }`}
      >
        <FilterX size={16} />
        Limpiar
      </button>
    </div>
  );
}

TonerMovementFilters.propTypes = {
  searchInput: PropTypes.string.isRequired,
  setSearchInput: PropTypes.func.isRequired,
  movementType: PropTypes.string.isRequired,
  setMovementType: PropTypes.func.isRequired,
  from: PropTypes.string.isRequired,
  setFrom: PropTypes.func.isRequired,
  to: PropTypes.string.isRequired,
  setTo: PropTypes.func.isRequired,
  hasFilters: PropTypes.bool.isRequired,
  clearFilters: PropTypes.func.isRequired,
};
