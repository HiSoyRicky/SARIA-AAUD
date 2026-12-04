import { getResolutionTables } from './activity.resolver.tables.js';
import { formatDiffValue, formatItemSummary, resolveFieldValue } from './activity.resolver.format.js';

export function inventoryRecordLabel(tables, oldValues, newValues) {
  const values = { ...(oldValues || {}), ...(newValues || {}) };
  if (!values.tag) return null;

  return [
    values.tag,
    values.description,
    values.serie && `Serie ${values.serie}`,
    values.user && `Asignado a ${values.user}`,
    ...['id_device', 'id_brand', 'id_model'].map((key) =>
      values[key] && tables[key]?.[values[key]]
    ),
  ].filter(Boolean).join(' · ');
}

export function buildRecordLabelWithTables(tables, entityType, entityId, oldValues, newValues, source) {
  const isInventory = ['BD_INVENTORY', 'bd_inventory'].includes(entityType);
  if (isInventory) {
    const snapshotLabel = inventoryRecordLabel(tables, oldValues, newValues);
    if (snapshotLabel) return snapshotLabel;
    // Los eventos nuevos usan IDs de inventory_items, no de bd_inventory.
    if (source?.startsWith('inventory.') || source === 'inventory_transfer_requests.approve') {
      return null;
    }
  }
  const recordResolver = tables.record?.[entityType];

  if (recordResolver && entityId && recordResolver[entityId]) {
    return recordResolver[entityId];
  }

  const values = newValues && !Array.isArray(newValues) ? newValues : oldValues;

  if (!values || Array.isArray(values)) {
    return null;
  }

  if (entityType === 'TONER_MOVEMENTS' || entityType === 'toner_movements') {
    return formatItemSummary(tables, entityType, values);
  }

  if (entityType === 'TONER_STOCK' || entityType === 'toner_stock') {
    return `Tóner: ${resolveFieldValue(tables, 'id_toner', values.id_toner)}`;
  }

  if (entityType === 'USER_PERMISSIONS' || entityType === 'user_permissions') {
    return formatItemSummary(tables, entityType, values);
  }

  if (entityType === 'ROLE_PERMISSIONS' || entityType === 'role_permissions') {
    return formatItemSummary(tables, entityType, values);
  }

  if (
    entityType === 'INVENTORY_TRANSFER_REQUESTS' ||
    entityType === 'inventory_transfer_requests'
  ) {
    return values.inventory_id ? `Activo ID:${values.inventory_id}` : null;
  }

  if (entityType === 'TONERS' || entityType === 'toners') {
    return [
      values.toner_model || 'Tóner',
      values.color,
      values.id_printer_model &&
        `para ${resolveFieldValue(tables, 'id_printer_model', values.id_printer_model)}`,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  if (values.name) {
    return formatDiffValue(values.name);
  }

  if (values.nombre_completo) {
    return formatDiffValue(values.nombre_completo);
  }

  return null;
}

export async function buildRecordLabel(entityType, entityId, oldValues, newValues, source) {
  const tables = await getResolutionTables();
  return buildRecordLabelWithTables(tables, entityType, entityId, oldValues, newValues, source);
}
