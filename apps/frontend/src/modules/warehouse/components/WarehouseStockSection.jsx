import { AlertTriangle, Download } from 'lucide-react';
import Modal from '../../../shared/components/ui/Modal';
import Pagination from '../../../shared/components/ui/Pagination';
import { stockStatus } from '../utils/stockStatus';

export default function WarehouseStockSection({
  canReadStock,
  stockAlerts,
  alertsOpen,
  setAlertsOpen,
  stockSearch,
  setStockSearch,
  exportStock,
  loading,
  stock,
  stockPage,
  stockMeta,
  setStockPage,
}) {
  return (
    <>
      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        {canReadStock && stockAlerts !== null && stockAlerts.length > 0 && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-5 py-4 text-amber-900">
            <span className="flex items-center gap-2 text-sm font-semibold"><AlertTriangle size={18} /> {stockAlerts.length} insumo(s) con existencias bajas o agotadas</span>
            <button type="button" onClick={() => setAlertsOpen(true)} className="rounded-md border border-amber-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-amber-100">Ver resumen</button>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">Existencias actuales</h2>
          <div className="flex flex-wrap items-end gap-2">
            <input
              value={stockSearch}
              onChange={(event) => setStockSearch(event.target.value)}
              placeholder="Buscar insumo por nombre o código"
              className="h-9 w-full sm:w-auto sm:min-w-[260px] rounded-md border border-slate-300 px-3 text-sm"
            />
            <button
              type="button"
              onClick={exportStock}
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
                <th className="px-5 py-3">Insumo</th>
                <th className="px-5 py-3">Unidad</th>
                <th className="px-5 py-3">Cantidad total</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }, (_, rowIndex) => (
                  <tr key={"stock-skeleton-" + rowIndex} className="border-t border-slate-100" aria-hidden="true">
                    <td colSpan={3} className="px-5 py-4">
                      <div className="grid items-center gap-4 sm:grid-cols-3">
                        <div className="space-y-2">
                          <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
                          <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100 motion-reduce:animate-none" />
                        </div>
                        <div className="h-4 w-1/3 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
                        <div className="h-6 w-1/4 animate-pulse rounded-full bg-slate-200 motion-reduce:animate-none" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : stock.map((entry) => (
                <tr key={entry.id} className="border-t border-slate-100">
                  <td className="px-5 py-3 font-semibold">
                    <div>{entry.item?.name || '-'}</div>
                    <div className="mt-1 text-xs font-normal text-slate-400">
                      Código: {entry.item?.code || 'Sin código'}
                    </div>
                  </td>
                  <td className="px-5 py-3">{entry.item?.unit || '-'}</td>
                  <td className="px-5 py-3">
                    {(() => { const status = stockStatus(entry.item?.current_stock ?? entry.quantity, entry.item?.min_stock); return (
                      <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-semibold ${status.className}`}>
                        {entry.item?.current_stock ?? entry.quantity}
                      </span>
                    ); })()}
                    <div className="mt-1 text-xs text-slate-500">Mínimo: {entry.item?.min_stock ?? 0}</div>
                  </td>
                </tr>
              ))}
              {!loading && !stock.length && (
                <tr>
                  <td colSpan="3" className="px-5 py-8 text-center text-slate-500">
                    No hay existencias registradas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={stockPage}
          totalPages={stockMeta.totalPages}
          onPageChange={setStockPage}
        />
      </section>

      {canReadStock && (
        <Modal open={alertsOpen} onClose={() => setAlertsOpen(false)} title="Insumos con pocas existencias" size="2xl" constrainToViewport>
          <p className="mb-4 text-sm text-slate-600">Estos insumos están agotados o alcanzaron su mínimo. Las cantidades representan el stock total.</p>
          {stockAlerts?.length ? (
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {stockAlerts.map(({ item, quantity }) => {
                const status = stockStatus(quantity, item.min_stock);
                return <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div><p className="font-semibold text-slate-900">{item.name}</p><p className="text-xs text-slate-500">Código: {item.code || 'Sin código'} · Mínimo: {item.min_stock} {item.unit}</p></div>
                  <span className={`rounded-full px-3 py-1 text-sm font-semibold ${status.className}`}>{quantity} {item.unit} · {status.label}</span>
                </li>;
              })}
            </ul>
          ) : <p className="text-sm text-slate-500">No hay insumos con existencias bajas.</p>}
        </Modal>
      )}
    </>
  );
}
