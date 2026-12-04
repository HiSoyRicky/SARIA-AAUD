import { Printer } from 'lucide-react';
import PropTypes from 'prop-types';
import Pagination from '../../../../shared/components/ui/Pagination';
import {
  formatDatePart,
  formatTimePart,
  stockDelta,
  stockDeltaClass,
  valueOrDash,
} from './tonerMovementsModel';

const movementLabels = {
  IN: 'Entrada',
  OUT: 'Salida',
  ADJUSTMENT: 'Ajuste',
};

const movementStyles = {
  IN: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  OUT: 'border-rose-200 bg-rose-50 text-rose-700',
  ADJUSTMENT: 'border-amber-200 bg-amber-50 text-amber-700',
};

const COLOR_MAP = {
  BLACK: 'NEGRO',
  CYAN: 'CIAN',
  MAGENTA: 'MAGENTA',
  YELLOW: 'AMARILLO',
  TRI_COLOR: 'TRES COLORES',
};

const colorStyles = {
  BLACK: 'border-slate-300 bg-slate-900 text-white',
  CYAN: 'border-cyan-200 bg-cyan-50 text-cyan-700',
  MAGENTA: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700',
  YELLOW: 'border-yellow-200 bg-yellow-50 text-yellow-700',
  TRI_COLOR: 'border-violet-200 bg-violet-50 text-violet-700',
};

function movementBadge(type) {
  return (
    <span
      className={`inline-flex min-w-[76px] items-center justify-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
        movementStyles[type] || 'border-slate-200 bg-slate-50 text-slate-600'
      }`}
    >
      {movementLabels[type] || valueOrDash(type)}
    </span>
  );
}

function colorBadge(color) {
  if (!color) return <span className="text-xs text-slate-400">-</span>;

  return (
    <span
      className={`inline-flex min-w-[82px] items-center justify-center rounded-full border px-2.5 py-1 text-xs font-semibold ${
        colorStyles[color] || 'border-slate-200 bg-slate-50 text-slate-600'
      }`}
    >
      {COLOR_MAP[color] || valueOrDash(color)}
    </span>
  );
}

export default function TonerMovementsTable({
  errorMessage,
  loading,
  movements,
  currentPage,
  totalPages,
  onPageChange,
  onPrint,
}) {
  const thClass =
    'border-b border-slate-200 bg-slate-50 px-3 py-3 text-center text-xs font-semibold uppercase text-slate-600';
  const tdClass =
    'border-b border-slate-100 px-3 py-3 text-center text-xs text-slate-700 align-middle';

  return (
    <>
      {errorMessage && (
        <div className="border-b border-rose-100 bg-rose-50 px-5 py-3 text-sm text-rose-700">
          {errorMessage}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1320px]">
          <thead>
            <tr>
              <th className={thClass}>Fecha</th>
              <th className={thClass}>Tóner</th>
              <th className={thClass}>Color</th>
              <th className={thClass}>Tipo</th>
              <th className={thClass}>Cantidad</th>
              <th className={thClass}>Ubicación</th>
              <th className={thClass}>Departamento</th>
              <th className={thClass}>Nota</th>
              <th className={thClass}>Stock</th>
              <th className={thClass}>Variación</th>
              <th className={thClass}>Entregó</th>
              <th className={thClass}>Retiró</th>
              <th className={thClass}>Hoja</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td className="px-4 py-10 text-center text-sm text-slate-400" colSpan={13}>
                  Cargando historial de movimientos...
                </td>
              </tr>
            )}

            {!loading && movements.length === 0 && (
              <tr>
                <td className="px-4 py-10 text-center text-sm text-slate-400" colSpan={13}>
                  No se encontraron movimientos con esos filtros
                </td>
              </tr>
            )}

            {!loading &&
              movements.map((movement) => (
                <tr key={movement.id} className="hover:bg-slate-50">
                  <td className={tdClass}>
                    <div className="flex flex-col leading-tight">
                      <span className="font-medium text-slate-800">
                        {formatDatePart(movement.created_at)}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatTimePart(movement.created_at)}
                      </span>
                    </div>
                  </td>
                  <td className={`${tdClass} font-semibold text-slate-900`}>
                    {valueOrDash(movement.toner?.toner_model)}
                  </td>
                  <td className={tdClass}>{colorBadge(movement.toner?.color)}</td>
                  <td className={tdClass}>{movementBadge(movement.movement_type)}</td>
                  <td className={`${tdClass} font-semibold`}>{valueOrDash(movement.quantity)}</td>
                  <td className={tdClass}>{valueOrDash(movement.ubication?.name)}</td>
                  <td className={tdClass}>{valueOrDash(movement.department?.name)}</td>
                  <td className={`${tdClass} max-w-[220px] text-left`}>
                    <span className="line-clamp-2">{valueOrDash(movement.reference)}</span>
                  </td>
                  <td className={tdClass}>
                    <div className="flex flex-col leading-tight">
                      <span className="text-[11px] text-slate-400">
                        Ant. {valueOrDash(movement.previous_stock)}
                      </span>
                      <span className="font-semibold text-slate-900">
                        Nuevo {valueOrDash(movement.new_stock)}
                      </span>
                    </div>
                  </td>
                  <td
                    className={`${tdClass} font-semibold ${stockDeltaClass(
                      movement.previous_stock,
                      movement.new_stock
                    )}`}
                  >
                    {stockDelta(movement.previous_stock, movement.new_stock)}
                  </td>
                  <td className={tdClass}>{valueOrDash(movement.user?.nombre_completo)}</td>
                  <td className={tdClass}>{valueOrDash(movement.receiver_name)}</td>
                  <td className={tdClass}>
                    {movement.movement_type === 'OUT' ? (
                      <button
                        type="button"
                        onClick={() => onPrint(movement)}
                        className="inline-flex items-center gap-1 rounded-md border border-indigo-300 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-50"
                      >
                        <Printer size={14} />
                        Imprimir
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Sin hoja</span>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <div className="px-5 py-4">
        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={onPageChange} />
      </div>
    </>
  );
}

TonerMovementsTable.propTypes = {
  errorMessage: PropTypes.string,
  loading: PropTypes.bool.isRequired,
  movements: PropTypes.arrayOf(PropTypes.object).isRequired,
  currentPage: PropTypes.number.isRequired,
  totalPages: PropTypes.number.isRequired,
  onPageChange: PropTypes.func.isRequired,
  onPrint: PropTypes.func.isRequired,
};
