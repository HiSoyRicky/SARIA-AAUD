import {
  MAX_DISCARD_REASON_LENGTH,
  MIN_DISCARD_REASON_LENGTH,
  canSetDiscardReason,
} from './printWizardModel';

export default function PrintWizardSummaryStep({
  docType,
  localDevice,
  summary,
  discardReason,
  discardReasonLength,
  discardReasonRemaining,
  setDiscardReason,
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 p-4 bg-white border rounded-2xl">
        <div className="flex items-center justify-center w-10 h-10 text-gray-700 bg-gray-100 rounded-xl">
          🧾
        </div>

        <div className="flex-1">
          <p className="text-sm font-bold text-gray-900">Resumen</p>
          <p className="mt-1 text-xs text-gray-600">Verifica la información antes de imprimir.</p>

          <div className="p-3 mt-3 border rounded-xl bg-gray-50">
            <ul className="grid gap-2 text-sm text-gray-800 md:grid-cols-2">
              {summary.map((row) => (
                <li key={row.label} className="flex justify-between gap-3">
                  <span className="font-medium text-gray-600">{row.label}:</span>
                  <span className="text-right">{row.value}</span>
                </li>
              ))}
            </ul>

            {docType === 'transfer' && (
              <div className="p-3 mt-3 text-sm text-blue-900 border border-blue-100 rounded-xl bg-blue-50">
                <div className="font-semibold">Detalle del traslado</div>
                <div className="mt-1 text-blue-800/90">
                  <span className="font-medium">Ubicación destino:</span>{' '}
                  {localDevice.ubication_destino_name || '-'}
                </div>
                <div className="mt-1 text-blue-800/90">
                  <span className="font-medium">Departamento destino:</span>{' '}
                  {localDevice.department_destino_name || '-'}
                </div>
                <div className="mt-1 text-blue-800/90">
                  <span className="font-medium">Área administradora destino:</span>{' '}
                  {localDevice.administrative_area_destino_name || '-'}
                </div>
                <div className="mt-1 text-blue-800/90">
                  <span className="font-medium">Usuario asignado:</span>{' '}
                  {localDevice.userRecibe || '-'}
                </div>
                <div className="mt-2 text-blue-800/90">
                  <span className="font-medium">Rol técnico:</span>{' '}
                  {localDevice.role === 'transfiere' ? 'Transfiere' : 'Recibe'}
                </div>
              </div>
            )}

            {docType === 'delete' && (
              <div className="p-3 mt-3 text-sm text-red-900 border border-red-100 rounded-xl bg-red-50">
                <div className="font-semibold">Documento de descarte</div>
                <p className="mt-1 text-red-800/90">
                  Ingresa el motivo que aparecerá en Observación.
                </p>
                <label
                  htmlFor="discardReason"
                  className="block mt-3 mb-1 font-semibold text-red-900"
                >
                  Motivo de descarte (obligatorio)
                </label>
                <textarea
                  id="discardReason"
                  rows={3}
                  required
                  aria-required="true"
                  aria-describedby="discardReasonCount discardReasonRecommendation"
                  value={discardReason}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (canSetDiscardReason(value)) setDiscardReason(value);
                  }}
                  className="w-full px-3 py-2 text-sm text-gray-900 bg-white border border-red-200 rounded-lg focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-200"
                  placeholder="Describe el motivo del descarte del equipo"
                />
                <p id="discardReasonCount" className="mt-1 text-xs text-gray-700" aria-live="polite">
                  Caracteres ingresados: {discardReasonLength} / {MAX_DISCARD_REASON_LENGTH}.
                </p>
                {discardReasonRemaining > 0 && (
                  <p className="mt-1 text-xs text-gray-700" aria-live="polite">
                    Te faltan {discardReasonRemaining} caracteres para el mínimo obligatorio de{' '}
                    {MIN_DISCARD_REASON_LENGTH}.
                  </p>
                )}
                <p id="discardReasonRecommendation" className="mt-1 text-xs text-gray-700">
                  Recomendado: entre 80 y {MAX_DISCARD_REASON_LENGTH} caracteres; el mínimo
                  obligatorio es {MIN_DISCARD_REASON_LENGTH}.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
