import { getResolutionTables } from './activity.resolver.tables.js';
import { ENTITY_ITEM_LABELS, FIELD_LABELS, IGNORED_FIELDS } from './activity.resolver.constants.js';
import { formatItemSummary, resolveFieldValue, sortFieldsByEntity, stringifyForCompare } from './activity.resolver.format.js';

function buildArrayDiff(tables, oldValues, newValues, action, entityType) {
  const source = action === 'DELETE' ? oldValues : newValues;
  const items = Array.isArray(source) ? source : [];
  const itemLabel = ENTITY_ITEM_LABELS[entityType] || 'Registro';

  return items.map((item, index) => ({
    field: `${itemLabel} ${index + 1}`,
    from: action === 'CREATE' ? '—' : formatItemSummary(tables, entityType, item),
    to: action === 'DELETE' ? '—' : formatItemSummary(tables, entityType, item),
  }));
}

export function buildFieldChange(tables, key, oldRaw, newRaw, action) {
  if (IGNORED_FIELDS.has(key)) {
    return null;
  }

  if (stringifyForCompare(oldRaw) === stringifyForCompare(newRaw)) {
    return null;
  }

  // Evita falsos positivos en null vs undefined
  if (oldRaw == null && newRaw == null) {
    return null;
  }

  return {
    field: FIELD_LABELS[key] || key,
    from: action === 'CREATE' ? '—' : resolveFieldValue(tables, key, oldRaw),
    to: action === 'DELETE' ? '—' : resolveFieldValue(tables, key, newRaw),
  };
}

export function buildDiffWithTables(tables, oldValues, newValues, action, entityType) {
  if (!oldValues && !newValues) {
    return null;
  }

  if (Array.isArray(oldValues) || Array.isArray(newValues)) {
    const arrayChanges = buildArrayDiff(tables, oldValues, newValues, action, entityType);

    return arrayChanges.length > 0 ? arrayChanges : null;
  }

  const changes = [];
  const keys = new Set([...Object.keys(oldValues || {}), ...Object.keys(newValues || {})]);

  for (const key of sortFieldsByEntity(entityType, keys)) {
    const change = buildFieldChange(tables, key, oldValues?.[key], newValues?.[key], action);

    if (change) {
      changes.push(change);
    }
  }

  return changes.length > 0 ? changes : null;
}

export async function buildDiff(oldValues, newValues, action, entityType) {
  if (!oldValues && !newValues) {
    return null;
  }

  const tables = await getResolutionTables();
  return buildDiffWithTables(tables, oldValues, newValues, action, entityType);
}
