import { Printer } from 'lucide-react';
import PropTypes from 'prop-types';
import Pagination from '../../../../shared/components/ui/Pagination';
import {
  formatDurationFromMs,
  formatMovementDate,
  normalizeText,
  valueOrDash,
} from './inventoryMovementsModel';

function movementCell(previousValue, newValue) {
  const from = valueOrDash(previousValue);
  const to = valueOrDash(newValue);

  if (from === to) {
    return <span>{to}</span>;
  }

  return (
    <div className="flex flex-col text-center leading-tight">
      <span className="text-xs text-red-600 line-through">{from}</span>
      <span className="text-xs text-gray-400">→</span>
      <span className="text-xs text-emerald-700">{to}</span>
    </div>
  );
}

function currentLocationCell(currentActive) {
  if (!currentActive) {
    return <span>-</span>;
  }

  const status = valueOrDash(currentActive.status);
  const isDiscarded = normalizeText(currentActive.status) === 'DESCARTADO';
  const ubication = valueOrDash(currentActive.ubication);
  const department = valueOrDash(currentActive.department);

  if (isDiscarded) {
    return (
      <div className="flex flex-col text-center leading-tight">
        <span className="font-medium text-red-600">Descartado</span>
        <span className="text-[11px] text-gray-400">Sin ubicación activa</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col text-center leading-tight">
      <span>{ubication}</span>
      <span className="text-[11px] text-gray-500">{department}</span>
      <span className="text-[11px] text-indigo-600">{status}</span>
    </div>
  );
}

function changedFieldsCell(changedFields = []) {
  if (!Array.isArray(changedFields) || changedFields.length === 0) {
    return <span>-</span>;
  }

  return (
    <div className="text-left">
      {changedFields.map((change, index) => {
        if (!change || typeof change !== 'object') {
          return null;
        }

        const from = valueOrDash(change.from);
        const to = valueOrDash(change.to);

        return (
          <div key={`${change.field}-${index}`} className="mb-1 leading-tight">
            <div className="text-[11px] font-semibold text-slate-700">{change.field}</div>
            <div className="flex items-center gap-1 text-[11px]">
              <span className="text-red-600 line-through">{from}</span>
              <span className="text-gray-400">→</span>
              <span className="text-emerald-700">{to}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function InventoryMovementsTable({
  rows,
  loading,
  currentPage,
  totalPages,
  onPageChange,
  onPrint,
}) {
  const thClass =
    'px-3 py-2 text-xs font-semibold tracking-wide text-center uppercase border text-slate-600 bg-slate-50';
  const tdClass = 'px-3 py-2 text-xs text-center border text-slate-700 align-middle';

  return (
    <>
      <div className="bg-white rounded-lg shadow-md overflow-x-auto">
        <table className="min-w-full">
          <thead>
            <tr>
              <th className={thClass}>Fecha</th>
              <th className={thClass}>Tiempo</th>
              <th className={thClass}>Acción</th>
              <th className={thClass}>Marbete</th>
              <th className={thClass}>Serie</th>
              <th className={thClass}>Usuario</th>
              <th className={thClass}>Ubicación</th>
              <th className={thClass}>Departamento</th>
              <th className={thClass}>Estado</th>
              <th className={thClass}>Ubicación actual</th>
              <th className={thClass}>Cambios</th>
              <th className={thClass}>Responsable</th>
              <th className={thClass}>Imprimir</th>
            </tr>
          </thead>

          <tbody>
            {loading && (
              <tr>
                <td className="px-4 py-8 text-sm text-center text-slate-400" colSpan={13}>
                  Cargando historial de movimientos...
                </td>
              </tr>
            )}

            {!loading && rows.length === 0 && (
              <tr>
                <td className="px-4 py-8 text-sm text-center text-slate-400" colSpan={13}>
                  No se encontraron movimientos con esos filtros
                </td>
              </tr>
            )}

            {!loading &&
              rows.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className={tdClass}>{formatMovementDate(item.moved_at)}</td>
                  <td className={tdClass}>{formatDurationFromMs(item.time_in_previous_location_ms)}</td>
                  <td className={tdClass}>{valueOrDash(item.action)}</td>
                  <td className={`${tdClass} font-semibold`}>{valueOrDash(item.tag)}</td>
                  <td className={tdClass}>{valueOrDash(item.serie)}</td>
                  <td className={tdClass}>{movementCell(item.previous_user, item.new_user)}</td>
                  <td className={tdClass}>
                    {movementCell(item.previous_ubication, item.new_ubication)}
                  </td>
                  <td className={tdClass}>
                    {movementCell(item.previous_department, item.new_department)}
                  </td>
                  <td className={tdClass}>{movementCell(item.previous_status, item.new_status)}</td>
                  <td className={tdClass}>{currentLocationCell(item.current_active)}</td>
                  <td className={tdClass}>{changedFieldsCell(item.changed_fields)}</td>
                  <td className={tdClass}>{valueOrDash(item.moved_by?.name)}</td>
                  <td className={tdClass}>
                    {String(item.action || '').toUpperCase() === 'DELETE' ? (
                      <span className="text-xs text-slate-400">Sin hoja</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onPrint(item)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-indigo-700 border border-indigo-300 rounded hover:bg-indigo-50"
                      >
                        <Printer size={14} />
                        Imprimir
                      </button>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={onPageChange} />
    </>
  );
}

InventoryMovementsTable.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  loading: PropTypes.bool.isRequired,
  currentPage: PropTypes.number.isRequired,
  totalPages: PropTypes.number.isRequired,
  onPageChange: PropTypes.func.isRequired,
  onPrint: PropTypes.func.isRequired,
};
