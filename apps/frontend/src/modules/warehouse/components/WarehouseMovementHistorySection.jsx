import { useState } from 'react';
import { Download, Eye } from 'lucide-react';
import Pagination from '../../../shared/components/ui/Pagination';
import { formatDateTime } from '../../../shared/utils/formatDate';
import WarehouseMovementDetailModal from './WarehouseMovementDetailModal';

export default function WarehouseMovementHistorySection({
  historySearch,
  setHistorySearch,
  movementTypeFilter,
  setMovementTypeFilter,
  historyUbication,
  setHistoryUbication,
  historyDepartment,
  setHistoryDepartment,
  historyFrom,
  setHistoryFrom,
  historyTo,
  setHistoryTo,
  ubications,
  departments,
  exportMovements,
  loading,
  movements,
  historyPage,
  historyMeta,
  setHistoryPage,
}) {
  const [selectedMovement, setSelectedMovement] = useState(null);

  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <h2 className="text-lg font-bold text-slate-900">Últimos movimientos</h2>
        <div className="flex flex-wrap items-end gap-2">
          <input
            value={historySearch}
            onChange={(event) => setHistorySearch(event.target.value)}
            placeholder="Buscar por nombre, código o persona"
            className="h-9 w-full sm:w-56 sm:min-w-[260px] rounded-md border border-slate-300 px-3 text-sm"
          />
          <select
            value={movementTypeFilter}
            onChange={(event) => setMovementTypeFilter(event.target.value)}
            className="h-9 rounded-md border border-slate-300 px-2 text-sm"
          >
            <option value="">Todos</option>
            <option value="IN">Entradas</option>
            <option value="OUT">Salidas</option>
            <option value="ADJUSTMENT">Ajustes</option>
          </select>
          <select
            value={historyUbication}
            onChange={(event) => setHistoryUbication(event.target.value)}
            className="h-9 rounded-md border border-slate-300 px-2 text-sm"
          >
            <option value="">Todas las ubicaciones</option>
            {[...ubications]
              .sort((a, b) => a.name.localeCompare(b.name, 'es'))
              .map((ubication) => (
                <option key={ubication.id} value={ubication.id}>
                  {ubication.name}
                </option>
              ))}
          </select>
          <select
            value={historyDepartment}
            onChange={(event) => setHistoryDepartment(event.target.value)}
            disabled={!historyUbication}
            className="h-9 rounded-md border border-slate-300 px-2 text-sm"
          >
            <option value="">
              {historyUbication ? 'Todos los departamentos' : 'Seleccione ubicación primero'}
            </option>
            {departments
              .filter(
                (department) => Number(department.id_ubication) === Number(historyUbication)
              )
              .sort((a, b) => a.name.localeCompare(b.name, 'es'))
              .map((department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
          </select>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Fecha de inicio
            <input
              aria-label="Fecha de inicio"
              type="date"
              value={historyFrom}
              onChange={(event) => setHistoryFrom(event.target.value)}
              className="h-9 rounded-md border border-slate-300 px-2 text-sm font-normal"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
            Fecha de fin
            <input
              aria-label="Fecha de fin"
              type="date"
              value={historyTo}
              onChange={(event) => setHistoryTo(event.target.value)}
              className="h-9 rounded-md border border-slate-300 px-2 text-sm font-normal"
            />
          </label>
          <button
            type="button"
            onClick={exportMovements}
            className="inline-flex h-9 items-center gap-1 rounded-md border border-slate-300 px-3 text-sm font-semibold"
          >
            <Download size={15} />
            Exportar
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-5 py-3">Fecha</th>
              <th className="px-5 py-3">Insumo</th>
              <th className="px-5 py-3">Tipo</th>
              <th className="px-5 py-3">Cantidad</th>
              <th className="px-5 py-3">Ubicación</th>
              <th className="px-5 py-3">Departamento</th>
              <th className="px-5 py-3">Quién recibió / retiró</th>
              <th className="px-5 py-3">Despachado por</th>
              <th className="px-5 py-3">Detalle</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 6 }, (_, rowIndex) => (
                <tr key={"movement-skeleton-" + rowIndex} className="border-t border-slate-100" aria-hidden="true">
                  <td colSpan={9} className="px-5 py-4">
                    <div
                      className="grid items-center gap-4"
                      style={{ gridTemplateColumns: "repeat(9, minmax(0, 1fr))" }}
                    >
                      {Array.from({ length: 9 }, (_, columnIndex) => (
                        <div
                          key={columnIndex}
                          className={
                            "h-4 animate-pulse rounded bg-slate-200 motion-reduce:animate-none " +
                            ((rowIndex + columnIndex) % 3 === 0 ? "w-2/3" : "w-full")
                          }
                        />
                      ))}
                    </div>
                  </td>
                </tr>
              ))
            ) : movements.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-5 py-8 text-center text-slate-500">
                  No hay movimientos registrados.
                </td>
              </tr>
            ) : movements.map((movement) => (
              <tr key={movement.id} className="border-t border-slate-100">
                <td className="px-5 py-3">{formatDateTime(movement.created_at)}</td>
                <td className="px-5 py-3">
                  {movement.group_items?.length > 1 ? (
                    <details className="group min-w-[240px] rounded-lg border border-blue-100 bg-blue-50/50">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-blue-900 [&::-webkit-details-marker]:hidden">
                        <span>
                          <span className="block font-semibold">Salida agrupada</span>
                          <span className="text-xs text-blue-700">{movement.group_items.length} insumos · Ver detalle</span>
                        </span>
                        <span aria-hidden="true" className="text-lg transition-transform group-open:rotate-180">⌄</span>
                      </summary>
                      <ul className="divide-y divide-blue-100 border-t border-blue-100 bg-white px-3">
                        {movement.group_items.map((line) => (
                          <li key={line.id} className="flex items-start justify-between gap-3 py-2.5">
                            <span className="min-w-0">
                              <span className="block font-medium text-slate-700">{line.item?.name || '-'}</span>
                              <span className="block text-xs text-slate-500">Código: {line.item?.code || 'Sin código'}</span>
                            </span>
                            <span className="shrink-0 rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">{line.quantity}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : (
                    <div>
                      <div className="font-medium text-slate-700">{movement.item?.name || '-'}</div>
                      <div className="mt-1 text-xs text-slate-500">Código: {movement.item?.code || 'Sin código'}</div>
                    </div>
                  )}
                </td>
                <td className="px-5 py-3">
                  {{ IN: 'Entrada', OUT: 'Salida', ADJUSTMENT: 'Ajuste' }[
                    movement.movement_type
                  ] || movement.movement_type}
                </td>
                <td className="px-5 py-3">
                  {movement.group_items?.length > 1 ? `${movement.group_items.length} insumos` : movement.quantity}
                </td>
                <td className="px-5 py-3">{movement.ubication?.name || '-'}</td>
                <td className="px-5 py-3">{movement.department?.name || '-'}</td>
                <td className="px-5 py-3">{movement.receiver_name || '-'}</td>
                <td className="px-5 py-3">
                  {movement.user?.nombre_completo || movement.user?.username || '-'}
                </td>
                <td className="px-5 py-3">
                  <button type="button" onClick={() => setSelectedMovement(movement)} aria-label="Ver detalle del movimiento" title="Ver detalle" className="rounded-lg p-2 text-blue-600 hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600">
                    <Eye size={19} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination
        currentPage={historyPage}
        totalPages={historyMeta.totalPages}
        onPageChange={setHistoryPage}
      />
      <WarehouseMovementDetailModal
        movement={selectedMovement}
        onClose={() => setSelectedMovement(null)}
      />
    </section>
  );
}
