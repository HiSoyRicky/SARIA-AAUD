import { useEffect, useMemo, useState } from 'react';
import ModalLayer from '../../../../../shared/components/ui/ModalLayer';
import PrintWizardDestinationStep from './PrintWizardDestinationStep';
import PrintWizardRoleStep from './PrintWizardRoleStep';
import PrintWizardStepper from './PrintWizardStepper';
import PrintWizardSummaryStep from './PrintWizardSummaryStep';
import PrintWizardTypeStep from './PrintWizardTypeStep';
import {
  PRINT_DOCUMENT_CONFIG,
  canGoNext,
  canPrintDiscardReason,
  createPrintRequest,
  getDiscardReasonLength,
  getDiscardReasonRemaining,
  getNextStep,
  normalizeText,
} from './printWizardModel';

export default function PrintWizardModal({
  open,
  device,
  departments = [],
  administrativeAreas = [],
  authData,
  allowTransfer = true,
  onClose,
  onPrint,
}) {
  const [docType, setDocType] = useState('transfer');
  const [step, setStep] = useState(1);
  const [localDevice, setLocalDevice] = useState(null);
  const [discardReason, setDiscardReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const documentConfig = PRINT_DOCUMENT_CONFIG[docType];
  const discardReasonLength = getDiscardReasonLength(discardReason);
  const discardReasonRemaining = getDiscardReasonRemaining(discardReason);

  useEffect(() => {
    if (!open) return;
    setDocType(allowTransfer ? 'transfer' : 'delete');
    setStep(1);
    setLocalDevice(device ? { ...device } : null);
    setDiscardReason('');
  }, [allowTransfer, open, device]);

  // Cerrar con ESC
  useEffect(() => {
    if (!open) return;
    const onKey = (event) => event.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const summary = useMemo(() => {
    if (!localDevice) return [];
    return [
      { label: 'Marbete', value: localDevice.tag || 'Sin número' },
      { label: 'Equipo', value: localDevice.device_name || 'Desconocido' },
      {
        label: 'Marca / Modelo',
        value: `${localDevice.brand_name || '-'} ${localDevice.model_name || ''}`.trim(),
      },
      { label: 'Serie', value: localDevice.serie || 'No especificada' },
      { label: 'Ubicación actual', value: localDevice.ubication_name || 'Sin ubicación' },
      { label: 'Departamento', value: localDevice.department_name || 'Sin departamento' },
      {
        label: 'Área administradora',
        value:
          localDevice.administrative_area_destino_name ||
          localDevice.administrative_area_name ||
          'Sin área',
      },
      { label: 'Usuario asignado', value: localDevice.userRecibe || 'Sin asignar' },
    ];
  }, [localDevice]);

  const isInformaticsDestination = useMemo(() => {
    return normalizeText(localDevice?.department_destino_name).includes('INFORMATICA');
  }, [localDevice?.department_destino_name]);

  useEffect(() => {
    if (!open || !localDevice) return;

    if (isInformaticsDestination && localDevice.userRecibe) {
      setLocalDevice((previous) => ({
        ...previous,
        userRecibe: '',
      }));
    }
  }, [open, isInformaticsDestination, localDevice]);

  const setRole = (role) => {
    const techName = authData?.name;
    setLocalDevice((previous) => ({
      ...previous,
      role,
      userTransfiere: role === 'transfiere' ? techName : previous?.userTransfiere || '',
      userRecibe: role === 'recibe' ? techName : previous?.userRecibe || '',
    }));
  };

  const next = () => {
    const canProceed = canGoNext({ docType, step, localDevice });
    if (!canProceed) return;
    setStep((currentStep) => getNextStep({ docType, step: currentStep }));
  };

  const back = () => setStep((currentStep) => Math.max(currentStep - 1, 1));

  const handleConfirmPrint = async () => {
    if (!localDevice) return;
    if (docType === 'delete' && !canPrintDiscardReason(discardReason)) return;

    try {
      setSubmitting(true);
      await onPrint?.(createPrintRequest(docType, localDevice, discardReason));
    } catch (error) {
      console.error('Error printing document:', error);
    } finally {
      setSubmitting(false);
    }
  };

  const confirmButtonLabel = submitting ? 'Procesando...' : documentConfig.confirmLabel;

  if (!open || !localDevice) return null;

  return (
    <ModalLayer>
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4 backdrop-blur-md">
        {/* click afuera cierra */}
        <div className="relative z-[81] w-full max-w-3xl max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white shadow-2xl">
          <div className="flex items-start justify-between gap-3 p-4 border-b md:p-5">
            <div>
              <h3 className="text-lg font-extrabold text-gray-900 md:text-xl">
                {documentConfig.title}
              </h3>
              <p className="mt-1 text-sm text-gray-600">
                Configura el documento paso a paso y luego imprime.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 text-sm font-semibold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
              aria-label="Cerrar"
            >
              ✕
            </button>
          </div>

          <div className="p-4 md:p-5">
            <PrintWizardStepper steps={documentConfig.steps} step={step} />

            <div className="p-4 border rounded-2xl bg-gray-50">
              {step === 1 && (
                <PrintWizardTypeStep
                  allowTransfer={allowTransfer}
                  docType={docType}
                  onSelect={setDocType}
                />
              )}

              {docType === 'transfer' && step === 2 && (
                <PrintWizardRoleStep localDevice={localDevice} onSelectRole={setRole} />
              )}

              {docType === 'transfer' && step === 3 && (
                <PrintWizardDestinationStep
                  localDevice={localDevice}
                  departments={departments}
                  administrativeAreas={administrativeAreas}
                  isInformaticsDestination={isInformaticsDestination}
                  setLocalDevice={setLocalDevice}
                />
              )}

              {((docType === 'transfer' && step === 4) ||
                (docType === 'delete' && step === 2)) && (
                <PrintWizardSummaryStep
                  docType={docType}
                  localDevice={localDevice}
                  summary={summary}
                  discardReason={discardReason}
                  discardReasonLength={discardReasonLength}
                  discardReasonRemaining={discardReasonRemaining}
                  setDiscardReason={setDiscardReason}
                />
              )}
            </div>

            <div className="flex items-center justify-between gap-3 mt-4">
              <button
                type="button"
                onClick={back}
                disabled={step === 1 || submitting}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-200 rounded-lg hover:bg-gray-300 disabled:opacity-50"
              >
                Atrás
              </button>

              <div className="flex items-center gap-2">
                {((docType === 'delete' && step === 1) ||
                  (docType === 'transfer' && step < documentConfig.steps.length)) && (
                  <button
                    type="button"
                    onClick={next}
                    disabled={!canGoNext({ docType, step, localDevice }) || submitting}
                    className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                  >
                    Siguiente
                  </button>
                )}

                {((docType === 'delete' && step === 2) ||
                  (docType === 'transfer' && step === documentConfig.steps.length)) && (
                  <button
                    type="button"
                    onClick={handleConfirmPrint}
                    disabled={
                      submitting || (docType === 'delete' && !canPrintDiscardReason(discardReason))
                    }
                    className={[
                      'rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60',
                      docType === 'transfer'
                        ? 'bg-blue-600 hover:bg-blue-700'
                        : 'bg-red-600 hover:bg-red-700',
                    ].join(' ')}
                  >
                    {confirmButtonLabel}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </ModalLayer>
  );
}
