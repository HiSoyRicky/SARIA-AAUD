import { formatDateToDDMMYYYY } from '../../../../shared/utils/formatDate.js';

export const ACTION_OPTIONS = [
  { value: '', label: 'Todas las acciones' },
  { value: 'CREATE', label: 'Creación' },
  { value: 'UPDATE', label: 'Actualización' },
  { value: 'DELETE', label: 'Eliminación' },
];

export function formatMovementDate(value) {
  return formatDateToDDMMYYYY(value, '-');
}

export function formatDurationFromMs(value) {
  if (value === null || value === undefined) return '-';

  const totalMs = Number(value);
  if (!Number.isFinite(totalMs) || totalMs <= 0) return '-';

  const days = Math.floor(totalMs / 86400000);

  return `${days} día${days === 1 ? '' : 's'}`;
}

export function valueOrDash(value) {
  if (value === null || value === undefined) return '-';

  if (value && typeof value === 'object') {
    return (
      value.name || value.label || value.title || value.nombre_completo || value.username || '-'
    );
  }

  const trimmed = String(value).trim();
  return trimmed === '' ? '-' : trimmed;
}

export function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

export function changedFieldValue(fieldName, changedFields = []) {
  if (!Array.isArray(changedFields)) return null;

  const normalizedTarget = normalizeText(fieldName);
  const change = changedFields.find((item) => normalizeText(item?.field) === normalizedTarget);
  if (!change) return null;

  return change.to ?? change.from ?? null;
}

export function firstNonDash(...values) {
  for (const value of values) {
    const normalized = valueOrDash(value);
    if (normalized !== '-') return normalized;
  }

  return '-';
}

export function buildTransferPreviewDevice(item) {
  const snapshot =
    item?.transfer_snapshot && typeof item.transfer_snapshot === 'object'
      ? item.transfer_snapshot
      : null;
  const technicianName = firstNonDash(item.moved_by?.name);

  if (snapshot) {
    const snapshotTransfiere = firstNonDash(
      snapshot.userTransfiere,
      snapshot.userName,
      technicianName,
      item.previous_user
    );

    return {
      ...snapshot,
      technicianName,
      role: snapshot.role || 'transfiere',
      userName: snapshot.userName || snapshotTransfiere,
      userTransfiere: snapshotTransfiere,
      userRecibe: firstNonDash(snapshot.userRecibe, item.new_user),
      ubication_name: firstNonDash(snapshot.ubication_name, item.previous_ubication),
      department_name: firstNonDash(snapshot.department_name, item.previous_department),
      ubication_destino_name: firstNonDash(snapshot.ubication_destino_name, item.new_ubication),
      department_destino_name: firstNonDash(snapshot.department_destino_name, item.new_department),
      device_name: firstNonDash(
        snapshot.device_name,
        item.device_name,
        item.new_device,
        item.previous_device,
        item.current_active?.device
      ),
      brand_name: firstNonDash(
        snapshot.brand_name,
        item.brand_name,
        item.new_brand,
        item.previous_brand,
        item.current_active?.brand
      ),
      model_name: firstNonDash(
        snapshot.model_name,
        item.model_name,
        item.new_model,
        item.previous_model,
        item.current_active?.model
      ),
      serie: firstNonDash(snapshot.serie, item.serie),
      tag: firstNonDash(snapshot.tag, item.tag),
      status_name: firstNonDash(snapshot.status_name, item.new_status, item.current_active?.status),
      observation: firstNonDash(snapshot.observation, item.new_observation),
    };
  }

  const previousUser = valueOrDash(item.previous_user);
  const newUser = valueOrDash(item.new_user);

  return {
    technicianName,
    role: 'transfiere',
    userName: previousUser,
    userRecibe: newUser,
    userTransfiere: previousUser,
    ubication_name: valueOrDash(item.previous_ubication),
    department_name: valueOrDash(item.previous_department),
    ubication_destino_name: valueOrDash(item.new_ubication),
    department_destino_name: valueOrDash(item.new_department),
    device_name: firstNonDash(
      changedFieldValue('Equipo', item.changed_fields),
      changedFieldValue('Dispositivo', item.changed_fields),
      item.device_name,
      item.new_device,
      item.previous_device,
      item.current_active?.device
    ),
    brand_name: firstNonDash(
      changedFieldValue(item.changed_fields, 'Marca'),
      item.brand_name,
      item.new_brand,
      item.previous_brand,
      item.current_active?.brand
    ),
    model_name: firstNonDash(
      changedFieldValue(item.changed_fields, 'Modelo'),
      item.model_name,
      item.new_model,
      item.previous_model,
      item.current_active?.model
    ),
    serie: changedFieldValue('Serie', item.changed_fields) || valueOrDash(item.serie),
    tag: changedFieldValue('Marbete', item.changed_fields) || valueOrDash(item.tag),
    status_name: changedFieldValue('Estado', item.changed_fields) || valueOrDash(item.new_status),
    observation:
      changedFieldValue('Observación', item.changed_fields) || valueOrDash(item.new_observation),
  };
}
