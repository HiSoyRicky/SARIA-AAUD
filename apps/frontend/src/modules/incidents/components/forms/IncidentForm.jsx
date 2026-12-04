// IncidentForm.jsx

import { LoaderCircle, Send, Ticket, UserRound } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import UbiDepSelector from '../../../../shared/common/UbiDepSelector';
import ModalLayer from '../../../../shared/components/ui/ModalLayer';
import useAuth from '../../../../shared/hooks/useAuth';
import { useIncidentForm } from '../../hooks/useIncidentForm';
import { TONER_COLOR_LABELS } from '../../utils/tonerForm';
import PrinterTonerLevels from './PrinterTonerLevels';

const FIELD_CLASS =
  'w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400';

const LABEL_CLASS = 'mb-1 block text-sm font-medium text-slate-700';

const ERROR_CLASS = 'mt-1 text-xs font-medium text-red-600';

function IncidentForm({ onSubmit }) {
  const { logout } = useAuth();
  const [suggestion, setSuggestion] = useState(null);

  const {
    register,
    submit,
    errors,
    isSubmitting,
    watch,
    setValue,
    showModal,
    incidentId,
    categories,
    isLoadingCategories,
    categoriesError,
    isTonerCategory,
    isOtherCategory,
    tonerPrinters,
    availableTonerColors,
    tonerDescription,
    isLoadingTonerOptions,
    tonerOptionsError,
    selectedUbication,
    selectedDepartment,
    newIncident,
    handleUbiDepChange,
  } = useIncidentForm({ onSubmit });

  const printerModelId = watch('id_printer_model');
  const ubicationId = watch('id_ubication');
  const departmentId = watch('id_department');
  const choosePrinterModel = useCallback(
    (id) => setValue('id_printer_model', String(id), { shouldValidate: true, shouldDirty: true }),
    [setValue]
  );
  const choosePrinter = useCallback(
    (printer) => {
      const isCentral = printer?.id_item_device != null;
      const isLegacy = !isCentral && printer?.id != null;
      setValue('id_printer_device', isLegacy ? String(printer.id) : '', { shouldDirty: true });
      setValue('id_item_device', isCentral ? String(printer.id_item_device) : '', {
        shouldDirty: true,
      });
    },
    [setValue]
  );
  const suggestToner = useCallback(
    (supply) => {
      setSuggestion({ ...supply, modelId: printerModelId });
      setValue('toner_color', supply.color, { shouldValidate: true, shouldDirty: true });
    },
    [printerModelId, setValue]
  );
  const resetTonerSuggestion = useCallback(() => {
    setSuggestion(null);
    setValue('toner_color', '', { shouldValidate: false, shouldDirty: true });
  }, [setValue]);
  useEffect(() => {
    setSuggestion(null);
  }, [printerModelId, ubicationId, departmentId, isTonerCategory]);

  const descriptionPlaceholder = isTonerCategory
    ? 'Se auto-completa al elegir color; puedes agregar más detalle si lo deseas.'
    : 'Describa el problema con el mayor detalle posible';
  const pendingSuggestion =
    isTonerCategory &&
    suggestion?.modelId === watch('id_printer_model') &&
    suggestion?.color === watch('toner_color');

  return (
    <section className="w-full">
      <div className="w-full">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <form
            onSubmit={(event) => {
              if (pendingSuggestion) {
                event.preventDefault();
                return;
              }
              submit(event);
            }}
            noValidate
            className="p-6 space-y-6 md:p-8"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <UserRound size={17} />
              </div>

              <h2 className="text-sm font-semibold text-slate-900">Información del solicitante</h2>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="reporter_name" className={LABEL_CLASS}>
                  Nombre completo <span className="ml-1 text-red-500">*</span>
                </label>
                <input
                  id="reporter_name"
                  type="text"
                  {...register('reporter_name')}
                  className={FIELD_CLASS}
                  placeholder="Ingresa tu nombre completo"
                />
                {errors.reporter_name?.message && (
                  <p className={ERROR_CLASS}>{errors.reporter_name.message}</p>
                )}
              </div>

              <div>
                <label htmlFor="email" className={LABEL_CLASS}>
                  Correo electrónico (opcional):
                </label>
                <input
                  id="email"
                  type="email"
                  {...register('email')}
                  className={FIELD_CLASS}
                  placeholder="ejemplo@aaud.gob.pa"
                />
                {errors.email?.message && <p className={ERROR_CLASS}>{errors.email.message}</p>}
              </div>
            </div>

            <input type="hidden" {...register('id_ubication')} />
            <input type="hidden" {...register('id_department')} />
            <input type="hidden" {...register('id_toner')} />
            <input type="hidden" {...register('id_printer_device')} />
            <input type="hidden" {...register('id_item_device')} />

            <div className="space-y-2">
              <UbiDepSelector
                id_ubication={watch('id_ubication')}
                id_department={watch('id_department')}
                onChange={handleUbiDepChange}
                errors={{
                  ubication: errors.id_ubication?.message,
                  department: errors.id_department?.message,
                }}
                mode="incident"
              />
            </div>

            <div className="flex items-center gap-2.5 border-t border-slate-200 pt-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <Ticket size={17} />
              </div>

              <h2 className="text-sm font-semibold text-slate-900">Detalles de la incidencia</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="id_category" className={LABEL_CLASS}>
                  Categoría: <span className="ml-1 text-red-500">*</span>
                </label>
                <select
                  id="id_category"
                  {...register('id_category')}
                  disabled={isLoadingCategories || categories.length === 0}
                  className={FIELD_CLASS}
                >
                  <option value="" disabled>
                    Escoge una categoría
                  </option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                {isLoadingCategories && (
                  <p className="mt-1 text-xs text-blue-600">Cargando categorías...</p>
                )}
                {categoriesError && <p className="mt-1 text-xs text-red-500">{categoriesError}</p>}
                {errors.id_category?.message && (
                  <p className={ERROR_CLASS}>{errors.id_category.message}</p>
                )}
              </div>

              {isOtherCategory && (
                <div>
                  <label htmlFor="other_category_detail" className="grid gap-4 md:grid-cols-2">
                    Especifique otra categoría:
                  </label>
                  <input
                    id="other_category_detail"
                    type="text"
                    {...register('other_category_detail')}
                    className={FIELD_CLASS}
                    placeholder="Ej: Problema con la impresora"
                  />
                  {errors.other_category_detail?.message && (
                    <p className="mt-1 text-xs text-red-500">
                      {errors.other_category_detail.message}
                    </p>
                  )}
                </div>
              )}
            </div>

            {isTonerCategory && (
              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 space-y-4">
                <div>
                  <h3 className="text-sm font-semibold text-blue-900">Solicitud de tóner</h3>
                  <p className="mt-1 text-xs text-blue-800/80">
                    Consulta los niveles de la impresora antes de elegir el color. La descripción se
                    completará automáticamente.
                  </p>
                </div>

                {isLoadingTonerOptions && (
                  <p className="text-xs text-blue-700">Cargando impresoras disponibles...</p>
                )}

                {tonerOptionsError && <p className="text-xs text-red-600">{tonerOptionsError}</p>}

                <div>
                  <label htmlFor="id_printer_model" className={LABEL_CLASS}>
                    Impresora:
                  </label>
                  <select
                    id="id_printer_model"
                    {...register('id_printer_model')}
                    disabled={isLoadingTonerOptions || tonerPrinters.length === 0}
                    className={FIELD_CLASS}
                  >
                    <option value="" disabled>
                      -- Seleccione una impresora --
                    </option>
                    {tonerPrinters.map((printer) => (
                      <option key={printer.id_printer_model} value={printer.id_printer_model}>
                        {`${printer.brand || 'Sin marca'} / ${printer.printer_model}`}
                      </option>
                    ))}
                  </select>
                  {errors.id_printer_model?.message && (
                    <p className={ERROR_CLASS}>{errors.id_printer_model.message}</p>
                  )}
                </div>

                {watch('id_ubication') && watch('id_department') && (
                  <PrinterTonerLevels
                    key={`${watch('id_ubication')}-${watch('id_department')}`}
                    ubicationId={watch('id_ubication')}
                    departmentId={watch('id_department')}
                    modelId={watch('id_printer_model')}
                    availableTonerColors={availableTonerColors}
                    onChooseModel={choosePrinterModel}
                    onChoosePrinter={choosePrinter}
                    onSuggest={suggestToner}
                    onResetSuggestion={resetTonerSuggestion}
                  />
                )}
                {pendingSuggestion && (
                  <div
                    role="status"
                    className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900"
                  >
                    <p className="font-semibold">
                      Seleccionamos {TONER_COLOR_LABELS[suggestion.color]} ({suggestion.percent} %).
                      ¿Es el tóner que necesitas?
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSuggestion(null)}
                        className="rounded-md bg-blue-700 px-3 py-2 font-semibold text-white"
                      >
                        Sí, es correcto
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSuggestion(null);
                          setValue('toner_color', '', { shouldValidate: false, shouldDirty: true });
                        }}
                        className="rounded-md border border-blue-300 bg-white px-3 py-2 font-semibold text-blue-800"
                      >
                        No, elegir otro
                      </button>
                    </div>
                  </div>
                )}
                <div>
                  <label
                    htmlFor="toner_color"
                    className="block mb-1 text-sm font-medium text-gray-700"
                  >
                    Color del tóner:
                  </label>
                  <select
                    id="toner_color"
                    {...register('toner_color')}
                    disabled={!watch('id_printer_model') || availableTonerColors.length === 0}
                    className="w-full px-3 py-2 text-sm text-gray-700 bg-white border border-gray-200 rounded-lg shadow-sm disabled:bg-gray-100 disabled:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500/70 focus:border-blue-500"
                  >
                    <option value="" disabled>
                      -- Seleccione un color --
                    </option>
                    {availableTonerColors.map((tonerColor) => (
                      <option
                        key={`${tonerColor.id_toner}-${tonerColor.color}`}
                        value={tonerColor.color}
                      >
                        {tonerColor.toner_model
                          ? `${tonerColor.label} (${tonerColor.toner_model})`
                          : tonerColor.label}
                      </option>
                    ))}
                  </select>
                  {errors.toner_color?.message && (
                    <p className="mt-1 text-xs text-red-500">{errors.toner_color.message}</p>
                  )}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="description" className="block mb-1 text-sm font-medium text-gray-700">
                {isTonerCategory ? 'Descripción de la solicitud:' : 'Descripción del problema:'}{' '}
                <span className="ml-1 text-red-500">*</span>
              </label>
              {isTonerCategory && tonerDescription ? (
                <>
                  <input type="hidden" {...register('description')} />
                  <input
                    id="description"
                    readOnly
                    value={tonerDescription}
                    className={`${FIELD_CLASS} bg-slate-100`}
                  />
                  <label htmlFor="toner-notes" className={`${LABEL_CLASS} mt-3`}>
                    Observaciones adicionales (opcional):
                  </label>
                  <textarea
                    id="toner-notes"
                    value={
                      String(watch('description') || '').startsWith(tonerDescription)
                        ? String(watch('description'))
                            .slice(tonerDescription.length)
                            .replace(/^\n/, '')
                        : ''
                    }
                    onChange={(event) =>
                      setValue(
                        'description',
                        `${tonerDescription}${event.target.value ? `\n${event.target.value}` : ''}`,
                        { shouldValidate: true, shouldDirty: true }
                      )
                    }
                    className={FIELD_CLASS}
                    placeholder="Agrega información adicional si la necesitas"
                    rows={3}
                  />
                </>
              ) : (
                <textarea
                  id="description"
                  {...register('description')}
                  className={`${FIELD_CLASS} min-h-20 resize-y`}
                  placeholder={descriptionPlaceholder}
                  rows={3}
                />
              )}
              {errors.description?.message && (
                <p className={ERROR_CLASS}>{errors.description.message}</p>
              )}
            </div>

            {errors.root?.message && <p className="text-xs text-red-500">{errors.root.message}</p>}

            <div className="flex flex-col gap-3 border-t border-slate-200 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">
                <span className="font-semibold text-red-500">*</span> Campos obligatorios
              </p>

              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  isLoadingCategories ||
                  categories.length === 0 ||
                  pendingSuggestion
                }
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 disabled:cursor-not-allowed disabled:bg-slate-400 sm:w-auto"
              >
                {isSubmitting ? (
                  <>
                    <LoaderCircle size={18} className="animate-spin" />
                    Registrando incidencia...
                  </>
                ) : (
                  <>
                    <Send size={17} />
                    Reportar incidencia
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      {showModal && (
        <ModalLayer>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md">
            <div className="w-full max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white shadow-2xl">
              <div className="border-b border-gray-200 px-6 py-4">
                <h2 className="text-center text-lg font-bold text-gray-900">
                  Incidencia registrada
                </h2>
              </div>

              <div className="px-6 py-5 text-center">
                <div className="mb-3 text-4xl text-green-600">✅</div>
                <h5 className="mb-2 text-lg font-bold text-center">
                  ¡Incidencia registrada con éxito!
                </h5>

                {incidentId && (
                  <p className="mb-2">
                    <strong>Número de incidencia:</strong>{' '}
                    <span className="text-blue-600">#{incidentId.ticket_number}</span>
                  </p>
                )}

                <p className="mb-1">
                  <strong>Nombre:</strong> {watch('reporter_name') || 'N/A'}
                </p>
                <p className="mb-1">
                  <strong>Ubicación:</strong> {selectedUbication}
                </p>
                <p className="mb-1">
                  <strong>Departamento:</strong> {selectedDepartment}
                </p>

                <p className="mt-3 text-sm text-gray-600">
                  ¿Deseas reportar otra incidencia o cerrar sesión?
                </p>
              </div>

              <div className="flex flex-col gap-2 border-t border-gray-200 px-6 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={newIncident}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  Nueva Incidencia
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  Cerrar Sesión
                </button>
              </div>
            </div>
          </div>
        </ModalLayer>
      )}
    </section>
  );
}

export default IncidentForm;
