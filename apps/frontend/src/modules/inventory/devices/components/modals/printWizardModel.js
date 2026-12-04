export const MIN_DISCARD_REASON_LENGTH = 30;
export const MAX_DISCARD_REASON_LENGTH = 300;

export const PRINT_DOCUMENT_CONFIG = {
  transfer: {
    title: 'Asistente de impresión — Traslado',
    confirmLabel: 'Imprimir traslado',
    steps: ['Tipo', 'Rol', 'Destino', 'Resumen'],
  },
  delete: {
    title: 'Asistente de impresión — Descarte',
    confirmLabel: 'Imprimir descarte',
    steps: ['Tipo', 'Resumen'],
  },
};

export function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

export function canGoNext({ docType, step, localDevice }) {
  if (docType === 'delete') return true;
  if (step === 2) return !!localDevice?.role;
  if (step === 3) {
    return !!localDevice?.ubication_destino_id && !!localDevice?.department_destino_id;
  }

  return true;
}

export function getNextStep({ docType, step }) {
  if (docType === 'delete') return 2;
  return Math.min(step + 1, PRINT_DOCUMENT_CONFIG.transfer.steps.length);
}

export function getDiscardReasonLength(value) {
  return String(value || '').trim().length;
}

export function getDiscardReasonRemaining(value) {
  return Math.max(MIN_DISCARD_REASON_LENGTH - getDiscardReasonLength(value), 0);
}

export function canSetDiscardReason(value) {
  return getDiscardReasonLength(value) <= MAX_DISCARD_REASON_LENGTH;
}

export function canPrintDiscardReason(value) {
  return getDiscardReasonLength(value) >= MIN_DISCARD_REASON_LENGTH;
}

export function createPrintRequest(docType, localDevice, discardReason) {
  return {
    docType,
    payload:
      docType === 'delete'
        ? { ...localDevice, observation: String(discardReason || '').trim() }
        : localDevice,
  };
}

