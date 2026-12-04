import { RefreshCw, X } from 'lucide-react';
import PropTypes from 'prop-types';
import ModalLayer from '../../../../shared/components/ui/ModalLayer';
import { getTransferSummary } from './inventoryPageModel';

export default function PendingTransferRequestsModal({
  open,
  requests,
  loading,
  onRefresh,
  onClose,
}) {
  if (!open) return null;

  return (
    <ModalLayer>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-md">
        <div className="flex w-full max-w-4xl max-h-[88vh] flex-col overflow-hidden rounded-lg bg-white shadow-2xl">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Traslados pendientes {''}
                <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-sm font-bold text-amber-800">
                  {requests.length}
                </span>
              </h2>
              <p className="text-sm text-slate-500">
                Solicitudes enviadas y pendientes de aprobación.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="inline-flex h-9 items-center gap-2 rounded border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
              >
                <RefreshCw size={16} />
                Recargar
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-9 w-9 items-center justify-center rounded border border-slate-300 text-slate-700 hover:bg-slate-100"
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="overflow-auto p-5">
            {loading && (
              <div className="py-10 text-center text-sm text-slate-500">
                Cargando traslados pendientes...
              </div>
            )}

            {!loading && requests.length === 0 && (
              <div className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
                No tienes traslados pendientes por aprobación.
              </div>
            )}

            {!loading && requests.length > 0 && (
              <div className="space-y-3">
                {requests.map((request) => {
                  const summary = getTransferSummary(request);

                  return (
                    <div
                      key={request.id}
                      className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-bold text-slate-900">
                              Marbete {summary.tag}
                            </span>
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                              Pendiente
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-slate-600">
                            {summary.deviceName}
                            {summary.brandModel ? ` - ${summary.brandModel}` : ''}
                          </p>
                        </div>
                        <div className="text-right text-xs text-slate-500">
                          Solicitud #{request.id}
                          <div>{summary.requestedAt}</div>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-3 text-sm md:grid-cols-3">
                        <div>
                          <div className="font-semibold text-slate-700">Origen</div>
                          <div className="text-slate-600">{summary.origin}</div>
                        </div>
                        <div>
                          <div className="font-semibold text-slate-700">Destino</div>
                          <div className="text-slate-600">{summary.destination}</div>
                        </div>
                        <div>
                          <div className="font-semibold text-slate-700">Quién recibe</div>
                          <div className="text-slate-600">{summary.userRecibe}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalLayer>
  );
}

PendingTransferRequestsModal.propTypes = {
  open: PropTypes.bool.isRequired,
  requests: PropTypes.arrayOf(PropTypes.object).isRequired,
  loading: PropTypes.bool.isRequired,
  onRefresh: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired,
};
