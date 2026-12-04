import { formatDateTime, formatDateToDDMMYYYY } from '../../../../shared/utils/formatDate.js';

export const MOVEMENT_OPTIONS = [
  { value: '', label: 'Todos los tipos' },
  { value: 'IN', label: 'Entradas' },
  { value: 'OUT', label: 'Salidas' },
  { value: 'ADJUSTMENT', label: 'Ajustes' },
];

export const EMPTY_METRICS = { total: 0, IN: 0, OUT: 0, ADJUSTMENT: 0 };

export function valueOrDash(value) {
  if (value === null || value === undefined) return '-';
  const trimmed = String(value).trim();
  return trimmed === '' ? '-' : trimmed;
}

export function formatDatePart(date) {
  return date ? formatDateToDDMMYYYY(date, '-') : '-';
}

export function formatTimePart(date) {
  if (!date) return '-';
  const full = formatDateTime(date, '-');
  const parts = full.split(',');
  return parts.length > 1 ? parts.slice(1).join(',').trim() : '-';
}

export function formatPrintDate(date) {
  return date ? formatDateToDDMMYYYY(date, '-') : formatDateToDDMMYYYY(new Date(), '-');
}

export function stockDelta(previousStock, newStock) {
  const previous = Number(previousStock);
  const current = Number(newStock);

  if (!Number.isFinite(previous) || !Number.isFinite(current)) return '-';

  const delta = current - previous;
  if (delta === 0) return '0';

  return `${delta > 0 ? '+' : ''}${delta}`;
}

export function stockDeltaClass(previousStock, newStock) {
  const previous = Number(previousStock);
  const current = Number(newStock);
  if (!Number.isFinite(previous) || !Number.isFinite(current)) {
    return 'text-slate-500';
  }

  if (current > previous) return 'text-emerald-700';
  if (current < previous) return 'text-rose-700';
  return 'text-slate-500';
}

export function buildMovementMetrics(summary, total) {
  return {
    ...EMPTY_METRICS,
    ...(summary || { EMPTY: true }),
    total: Number(summary?.total ?? total) || 0,
  };
}
