import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Incidents } from '../../services/incidents.api';
import { getCurrentPrinterLevels, TONER_COLOR_LABELS } from '../../utils/tonerForm';

function getPrinterKey(printer) {
  const hasItemDeviceId = printer?.id_item_device != null;
  const hasLegacyId = printer?.id != null;
  if (!hasLegacyId && !hasItemDeviceId) return '';

  const id = hasItemDeviceId ? printer.id_item_device : printer.id;
  if (!Number.isInteger(Number(id)) || Number(id) <= 0) return '';
  return `${hasItemDeviceId ? 'item' : 'legacy'}:${id}`;
}

export default function PrinterTonerLevels({
  ubicationId,
  departmentId,
  modelId,
  availableTonerColors,
  onChooseModel,
  onChoosePrinter,
  onSuggest,
  onResetSuggestion,
}) {
  const [printers, setPrinters] = useState([]);
  const [printerKey, setPrinterKey] = useState('');
  const [loadingPrinters, setLoadingPrinters] = useState(true);
  const [loadingLevels, setLoadingLevels] = useState(false);
  const [levels, setLevels] = useState(null);
  const [error, setError] = useState('');
  const matchingPrinters = printers.filter(
    (printer) => String(printer.id_printer_model) === String(modelId)
  );
  const activeLevels = getCurrentPrinterLevels(levels, printerKey, modelId);

  useEffect(() => {
    let cancelled = false;
    const params = { id_ubication: ubicationId, id_department: departmentId };
    setLoadingPrinters(true);
    Incidents.fetchTonerPrinters(params)
      .then((result) => {
        if (cancelled) return;
        const list = Array.isArray(result) ? result : [];
        setPrinters(list);
        if (list.length === 1) {
          const key = getPrinterKey(list[0]);
          setPrinterKey(key);
          if (key) onChooseModel(list[0].id_printer_model);
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(
            'No se pudo cargar el estado de las impresoras. Puedes seleccionar el color manualmente.'
          );
      })
      .finally(() => {
        if (!cancelled) setLoadingPrinters(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ubicationId, departmentId, onChooseModel]);

  useEffect(() => {
    const matches = printers.filter(
      (printer) => String(printer.id_printer_model) === String(modelId)
    );
    setPrinterKey((current) => {
      if (matches.length === 1) return getPrinterKey(matches[0]);
      return matches.some((printer) => getPrinterKey(printer) === current) ? current : '';
    });
  }, [printers, modelId]);

  useEffect(() => {
    const printer = printers.find(
      (item) => getPrinterKey(item) === printerKey && String(item.id_printer_model) === String(modelId)
    );
    onChoosePrinter(printer || null);
  }, [printers, printerKey, modelId, onChoosePrinter]);

  useEffect(() => {
    const printer = printers.find((item) => getPrinterKey(item) === printerKey);
    if (!printer?.available || String(printer.id_printer_model) !== String(modelId)) {
      setLevels(null);
      setLoadingLevels(false);
      return undefined;
    }
    let cancelled = false;
    setLevels(null);
    setError('');
    setLoadingLevels(true);
    Incidents.fetchTonerLevels(printerKey, {
      id_ubication: ubicationId,
      id_department: departmentId,
      id_printer_model: modelId,
    })
      .then((result) => {
        if (cancelled) return;
        setLevels({ printerId: printerKey, modelId: String(modelId), data: result });
      })
      .catch(() => {
        if (!cancelled)
          setError(
            'No fue posible consultar la impresora. Puedes seleccionar el color manualmente.'
          );
      })
      .finally(() => {
        if (!cancelled) setLoadingLevels(false);
      });
    return () => {
      cancelled = true;
    };
  }, [printerKey, ubicationId, departmentId, modelId, printers]);

  useEffect(() => {
    if (activeLevels?.status !== 'ok' || !availableTonerColors.length) return;
    const lowest = (activeLevels.supplies || [])
      .filter(
        (supply) =>
          Number.isFinite(supply.percent) &&
          supply.percent >= 0 &&
          supply.percent < 10 &&
          availableTonerColors.some((toner) => toner.color === supply.color)
      )
      .sort((a, b) => a.percent - b.percent)[0];
    if (lowest) onSuggest(lowest);
  }, [activeLevels, availableTonerColors, onSuggest]);

  return (
    <div className="rounded-lg border border-blue-100 bg-white p-4">
      {matchingPrinters.length > 1 && (
        <>
          <label htmlFor="physical-printer" className="block text-sm font-medium text-gray-700">
            Hay varias impresoras de este modelo. Seleccione el equipo que necesita
          </label>
          <select
            id="physical-printer"
            value={printerKey}
            onChange={(event) => {
              const key = event.target.value;
              const printer = printers.find((item) => getPrinterKey(item) === key);
              onResetSuggestion();
              setPrinterKey(key);
              if (printer) onChooseModel(printer.id_printer_model);
            }}
            disabled={loadingPrinters}
            className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm disabled:bg-gray-100"
          >
            <option value="">-- Seleccione el equipo por marbete --</option>
            {matchingPrinters.map((printer) => (
              <option key={getPrinterKey(printer)} value={getPrinterKey(printer)}>
                {printer.description ? `${printer.description} · ` : ''}Marbete:{' '}
                {printer.tag || `Equipo ${printer.id}`}
                {printer.available ? '' : ' (sin IP disponible)'}
              </option>
            ))}
          </select>
        </>
      )}
      <div aria-live="polite" className="mt-2 text-xs text-slate-600">
        {loadingPrinters && 'Cargando equipos...'}
        {!loadingPrinters &&
          printers.length === 0 &&
          !error &&
          'No hay equipos disponibles para consultar. Puedes seleccionar el color manualmente.'}
        {!loadingPrinters &&
          modelId &&
          matchingPrinters.length === 0 &&
          printers.length > 0 &&
          'No hay equipos de este modelo disponibles para consultar. Puedes seleccionar el color manualmente.'}
        {!loadingPrinters &&
          printerKey &&
          !printers.find((printer) => getPrinterKey(printer) === printerKey)?.available &&
          'La impresora no tiene IP disponible. Puedes seleccionar el color manualmente.'}
        {loadingLevels && 'Consultando niveles de tóner...'}
        {error && <p className="text-amber-700">{error}</p>}
        {activeLevels?.status === 'unavailable' && (
          <p className="text-amber-700">
            Estado no disponible. Puedes seleccionar el color manualmente.
          </p>
        )}
        {activeLevels?.status === 'ok' && (
          <div>
            <p>
              Última lectura:{' '}
              {activeLevels.checked_at
                ? new Date(activeLevels.checked_at).toLocaleString('es-PA')
                : 'hora no disponible'}
              . Los niveles son orientativos.
            </p>

            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(activeLevels.supplies || [])
                .filter((supply) => TONER_COLOR_LABELS[supply.color])
                .sort(
                  (a, b) =>
                    (Number.isFinite(a.percent) ? a.percent : Infinity) -
                    (Number.isFinite(b.percent) ? b.percent : Infinity)
                )
                .map((supply, index) => {
                  const known =
                    Number.isFinite(supply.percent) && supply.percent >= 0 && supply.percent <= 100;

                  const empty = known && supply.percent === 0;

                  const low = known && supply.percent > 0 && supply.percent < 10;

                  const tonerColors = {
                    BLACK: '#334155',
                    CYAN: '#06B6D4',
                    MAGENTA: '#DB2777',
                    YELLOW: '#EAB308',
                  };

                  const tonerColor = tonerColors[supply.color] || '#64748B';

                  const status = !known
                    ? 'Nivel desconocido'
                    : empty
                      ? 'Tóner agotado'
                      : low
                        ? 'Nivel bajo'
                        : 'Disponible';

                  return (
                    <li
                      key={`${supply.color}-${supply.model || index}`}
                      className={`rounded-xl border bg-white p-4 transition ${
                        empty ? 'border-red-300' : low ? 'border-amber-300' : 'border-slate-200'
                      }`}
                    >
                      {/* Nombre y porcentaje */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            aria-hidden="true"
                            className="h-3 w-3 shrink-0 rounded-full"
                            style={{ backgroundColor: tonerColor }}
                          />

                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900">
                              {TONER_COLOR_LABELS[supply.color]}
                            </p>

                            {supply.model && (
                              <p className="truncate text-xs text-slate-500">{supply.model}</p>
                            )}
                          </div>
                        </div>

                        <span
                          className={`shrink-0 text-xl font-bold tabular-nums ${
                            empty ? 'text-red-700' : low ? 'text-amber-700' : 'text-slate-700'
                          }`}
                        >
                          {known ? `${supply.percent}%` : '—'}
                        </span>
                      </div>

                      {/* Barra de progreso */}
                      {known && (
                        <div
                          role="progressbar"
                          aria-label={`Nivel de tóner ${TONER_COLOR_LABELS[supply.color]}`}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={supply.percent}
                          className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"
                        >
                          <div
                            className="h-full rounded-full transition-all duration-500 motion-reduce:transition-none"
                            style={{
                              width: `${supply.percent}%`,
                              backgroundColor: tonerColor,
                            }}
                          />
                        </div>
                      )}

                      {/* Estado del consumible */}
                      <div
                        className={`mt-3 flex items-center gap-1.5 text-xs font-medium ${
                          empty
                            ? 'text-red-700'
                            : low
                              ? 'text-amber-700'
                              : known
                                ? 'text-slate-500'
                                : 'text-slate-400'
                        }`}
                      >
                        {empty || low ? (
                          <AlertTriangle size={14} />
                        ) : known ? (
                          <CheckCircle2 size={14} />
                        ) : (
                          <Info size={14} />
                        )}

                        {status}
                      </div>
                    </li>
                  );
                })}
            </ul>

            {!(activeLevels.supplies || []).some((supply) => TONER_COLOR_LABELS[supply.color]) && (
              <p className="mt-2">
                La impresora no informó niveles de color reconocibles. Puedes seleccionar el color
                manualmente.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
