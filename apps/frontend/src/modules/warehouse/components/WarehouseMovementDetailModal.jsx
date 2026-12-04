import Modal from '../../../shared/components/ui/Modal';
import { formatDateTime } from '../../../shared/utils/formatDate';

export default function WarehouseMovementDetailModal({ movement, onClose }) {
  return (
    <Modal
      open={Boolean(movement)}
      onClose={onClose}
      title="Detalle del movimiento"
      size="2xl"
      constrainToViewport
    >
      {movement && (
        <div className="space-y-5 text-sm text-slate-700">
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ['Fecha', formatDateTime(movement.created_at)],
              ['Tipo', { IN: 'Entrada', OUT: 'Salida', ADJUSTMENT: 'Ajuste' }[movement.movement_type] || movement.movement_type],
              ['Ubicación', movement.ubication?.name],
              ['Departamento', movement.department?.name],
              ['Quién recibió / retiró', movement.receiver_name],
              ['Despachado por', movement.user?.nombre_completo || movement.user?.username],
              ['Referencia', movement.reference],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-semibold uppercase text-slate-500">{label}</dt>
                <dd className="mt-1 break-words">{value || '—'}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="mb-2 font-semibold text-slate-900">Insumos</h3>
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {(movement.group_items || [movement]).map((line) => (
                <li key={line.id} className="flex justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">{line.item?.name || 'Insumo'}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Código: {line.item?.code || 'Sin código'}
                    </p>
                    {line.observation && line.observation !== movement.observation && (
                      <p className="mt-2 whitespace-pre-wrap break-words">
                        Observación: {line.observation}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 font-semibold">
                    {line.quantity} {line.item?.unit || ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg bg-slate-50 p-4">
            <h3 className="font-semibold text-slate-900">Observación</h3>
            <p className="mt-1 whitespace-pre-wrap break-words">
              {movement.observation || 'Sin observación'}
            </p>
          </div>
        </div>
      )}
    </Modal>
  );
}
