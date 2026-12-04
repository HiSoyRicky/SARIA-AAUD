import { FIELD_LABELS, FIELD_ORDER, IGNORED_FIELDS } from './activity.resolver.constants.js';

export function normalizeValue(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }

  return value;
}

export function stringifyForCompare(value) {
  return JSON.stringify(normalizeValue(value) ?? null);
}

export function formatDiffValue(value) {
  const normalized = normalizeValue(value);

  if (normalized === null || normalized === undefined || normalized === '') {
    return '—';
  }

  if (typeof normalized === 'boolean') {
    return normalized ? 'Sí' : 'No';
  }

  if (typeof normalized === 'object') {
    return JSON.stringify(normalized, null, 2);
  }

  return String(normalized);
}

export function formatDateValue(value) {
  if (!value) return '—';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return formatDiffValue(value);

  return new Intl.DateTimeFormat('es-PA', {
    timeZone: 'America/Panama',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);
}

export function isDateField(key) {
  return key.endsWith('_at') || key.endsWith('_date') || key === 'transferdate';
}

export function resolveFieldValue(tables, key, rawValue) {
  if (rawValue === null || rawValue === undefined || rawValue === '') return '—';
  const resolver = tables[key];

  if (!resolver) {
    if (key === 'snapshot' && rawValue && typeof rawValue === 'object') {
      return formatItemSummary(tables, 'BD_INVENTORY', rawValue);
    }

    if (isDateField(key)) {
      return formatDateValue(rawValue);
    }

    return formatDiffValue(rawValue);
  }

  return formatDiffValue(resolver[rawValue] ?? `ID:${rawValue}`);
}

export function sortFieldsByEntity(entityType, keys) {
  const order = FIELD_ORDER[entityType] || [];

  return [...keys].sort((left, right) => {
    const leftIndex = order.indexOf(left);
    const rightIndex = order.indexOf(right);
    const normalizedLeftIndex = leftIndex === -1 ? Number.MAX_SAFE_INTEGER : leftIndex;
    const normalizedRightIndex = rightIndex === -1 ? Number.MAX_SAFE_INTEGER : rightIndex;

    if (normalizedLeftIndex !== normalizedRightIndex) {
      return normalizedLeftIndex - normalizedRightIndex;
    }

    return left.localeCompare(right);
  });
}

export function formatItemSummary(tables, entityType, item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    return formatDiffValue(item);
  }

  if (entityType === 'ROLE_PERMISSIONS' || entityType === 'role_permissions') {
    const lines = [
      `Rol: ${resolveFieldValue(tables, 'id_role', item.id_role)}`,
      `Permiso: ${resolveFieldValue(tables, 'id_permission', item.id_permission)}`,
    ];

    return lines.join('\n');
  }

  if (entityType === 'USER_PERMISSIONS' || entityType === 'user_permissions') {
    const lines = [
      `Usuario: ${resolveFieldValue(tables, 'id_user', item.id_user)}`,
      `Permiso: ${resolveFieldValue(tables, 'id_permission', item.id_permission)}`,
      `Permitido: ${formatDiffValue(item.allow)}`,
    ];

    return lines.join('\n');
  }

  if (entityType === 'TONER_MOVEMENTS' || entityType === 'toner_movements') {
    const lines = [
      `Tóner: ${resolveFieldValue(tables, 'id_toner', item.id_toner)}`,
      `Tipo: ${formatDiffValue(item.movement_type)}`,
      `Cantidad: ${formatDiffValue(item.quantity)}`,
      `Stock: ${formatDiffValue(item.previous_stock)} → ${formatDiffValue(item.new_stock)}`,
      `Usuario: ${resolveFieldValue(tables, 'id_user', item.id_user)}`,
      `Departamento: ${resolveFieldValue(tables, 'id_department', item.id_department)}`,
      `Ubicación: ${resolveFieldValue(tables, 'id_ubication', item.id_ubication)}`,
    ];

    if (item.id_incident) {
      lines.push(`Incidente: ${resolveFieldValue(tables, 'id_incident', item.id_incident)}`);
    }

    if (item.reference) {
      lines.push(`Referencia: ${formatDiffValue(item.reference)}`);
    }

    if (item.receiver_name) {
      lines.push(`Recibido por: ${formatDiffValue(item.receiver_name)}`);
    }

    return lines.filter((line) => !line.endsWith('—')).join('\n');
  }

  return sortFieldsByEntity(entityType, Object.keys(item))
    .filter((key) => !IGNORED_FIELDS.has(key))
    .map((key) => `${FIELD_LABELS[key] || key}: ${resolveFieldValue(tables, key, item[key])}`)
    .join('\n');
}
