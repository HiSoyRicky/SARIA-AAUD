import {
  formatHistoryDate,
  normalizeComparableValue,
  parseMovementObject,
  parseNullableId,
  sanitizeMovementValue,
  toTimestamp,
} from '../utils/inventory.parsers.js';
import {
  HISTORY_FIELD_LABELS,
  IGNORED_DIFF_FIELDS,
} from '../constants/inventory.constants.js';

function formatChangedValue(key, value, maps) {
  switch (key) {
    case 'id_ubication': {
      const id = parseNullableId(value);
      return id ? maps.ubicationsMap.get(id) || String(id) : null;
    }
    case 'id_department': {
      const id = parseNullableId(value);
      return id ? maps.departmentsMap.get(id) || String(id) : null;
    }
    case 'id_status': {
      const id = parseNullableId(value);
      return id ? maps.statusMap.get(id) || String(id) : null;
    }
    case 'id_device': {
      const id = parseNullableId(value);
      return id ? maps.devicesMap.get(id) || String(id) : null;
    }
    case 'id_brand': {
      const id = parseNullableId(value);
      return id ? maps.brandsMap.get(id) || String(id) : null;
    }
    case 'id_model': {
      const id = parseNullableId(value);
      return id ? maps.modelsMap.get(id) || String(id) : null;
    }
    case 'id_condition': {
      const id = parseNullableId(value);
      return id ? maps.conditionsMap.get(id) || String(id) : null;
    }
    case 'id_administrative_area': {
      const id = parseNullableId(value);
      return id ? maps.administrativeAreasMap.get(id) || String(id) : null;
    }
    case 'asset_classification_rule_id': {
      const id = parseNullableId(value);
      const rule = id ? maps.classificationRulesMap.get(id) : null;
      return rule
        ? [
            rule.classification?.code_new,
            rule.classification?.description,
            rule.asset_type?.code,
            rule.extension?.code,
          ]
            .filter(Boolean)
            .join(' · ')
        : id
          ? String(id)
          : null;
    }
    case 'transferdate':
      return formatHistoryDate(value);
    default:
      return sanitizeMovementValue(value);
  }
}

function buildChangedDetails(oldValues, newValues, maps) {
  const oldObj = parseMovementObject(oldValues);
  const newObj = parseMovementObject(newValues);

  const keys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);
  const result = [];

  keys.forEach((key) => {
    if (IGNORED_DIFF_FIELDS.has(key)) return;

    const oldComparable = normalizeComparableValue(oldObj[key]);
    const newComparable = normalizeComparableValue(newObj[key]);

    if (oldComparable === newComparable) return;

    result.push({
      field: HISTORY_FIELD_LABELS[key] || key,
      from: formatChangedValue(key, oldObj[key], maps),
      to: formatChangedValue(key, newObj[key], maps),
    });
  });

  return result;
}

function resolveHistoryIds(oldValues, newValues) {
  return {
    oldUbicationId: parseNullableId(oldValues.id_ubication),
    newUbicationId: parseNullableId(newValues.id_ubication),
    oldDepartmentId: parseNullableId(oldValues.id_department),
    newDepartmentId: parseNullableId(newValues.id_department),
    oldStatusId: parseNullableId(oldValues.id_status),
    newStatusId: parseNullableId(newValues.id_status),
    oldDeviceId: parseNullableId(oldValues.id_device),
    newDeviceId: parseNullableId(newValues.id_device),
    oldBrandId: parseNullableId(oldValues.id_brand),
    newBrandId: parseNullableId(newValues.id_brand),
    oldModelId: parseNullableId(oldValues.id_model),
    newModelId: parseNullableId(newValues.id_model),
    oldConditionId: parseNullableId(oldValues.id_condition),
    newConditionId: parseNullableId(newValues.id_condition),
    oldAdministrativeAreaId: parseNullableId(oldValues.id_administrative_area),
    newAdministrativeAreaId: parseNullableId(newValues.id_administrative_area),
    oldClassificationRuleId: parseNullableId(oldValues.asset_classification_rule_id),
    newClassificationRuleId: parseNullableId(newValues.asset_classification_rule_id),
  };
}

function resolveHistoryNames(ids, maps) {
  const {
    oldUbicationId,
    newUbicationId,
    oldDepartmentId,
    newDepartmentId,
    oldStatusId,
    newStatusId,
    oldDeviceId,
    newDeviceId,
    oldBrandId,
    newBrandId,
    oldModelId,
    newModelId,
    oldConditionId,
    newConditionId,
    oldAdministrativeAreaId,
    newAdministrativeAreaId,
    oldClassificationRuleId,
    newClassificationRuleId,
  } = ids;

  return {
    previousUbication: oldUbicationId ? maps.ubicationsMap.get(oldUbicationId) || null : null,
    newUbication: newUbicationId ? maps.ubicationsMap.get(newUbicationId) || null : null,
    previousDepartment: oldDepartmentId ? maps.departmentsMap.get(oldDepartmentId) || null : null,
    newDepartment: newDepartmentId ? maps.departmentsMap.get(newDepartmentId) || null : null,
    previousStatus: oldStatusId ? maps.statusMap.get(oldStatusId) || null : null,
    newStatus: newStatusId ? maps.statusMap.get(newStatusId) || null : null,
    previousDevice: oldDeviceId ? maps.devicesMap.get(oldDeviceId) || null : null,
    newDevice: newDeviceId ? maps.devicesMap.get(newDeviceId) || null : null,
    previousBrand: oldBrandId ? maps.brandsMap.get(oldBrandId) || null : null,
    newBrand: newBrandId ? maps.brandsMap.get(newBrandId) || null : null,
    previousModel: oldModelId ? maps.modelsMap.get(oldModelId) || null : null,
    newModel: newModelId ? maps.modelsMap.get(newModelId) || null : null,
    previousCondition: oldConditionId ? maps.conditionsMap.get(oldConditionId) || null : null,
    newCondition: newConditionId ? maps.conditionsMap.get(newConditionId) || null : null,
    previousAdministrativeArea: oldAdministrativeAreaId
      ? maps.administrativeAreasMap.get(oldAdministrativeAreaId) || null
      : null,
    newAdministrativeArea: newAdministrativeAreaId
      ? maps.administrativeAreasMap.get(newAdministrativeAreaId) || null
      : null,
    previousClassificationRule: oldClassificationRuleId
      ? maps.classificationRulesMap.get(oldClassificationRuleId) || null
      : null,
    newClassificationRule: newClassificationRuleId
      ? maps.classificationRulesMap.get(newClassificationRuleId) || null
      : null,
  };
}

function resolveMovedBy(
  log,
  shouldUseTransferRequester,
  transferRequesterId,
  transferRequesterName
) {
  if (shouldUseTransferRequester) {
    return {
      id: transferRequesterId,
      name: transferRequesterName,
    };
  }

  if (log.user) {
    return {
      id: log.user.id,
      name: log.user.nombre_completo,
    };
  }

  return null;
}

export function buildHistoryItem({
  log,
  oldValues,
  newValues,
  ubicationsMap,
  departmentsMap,
  statusMap,
  devicesMap,
  brandsMap,
  modelsMap,
  conditionsMap,
  administrativeAreasMap,
  classificationRulesMap,
}) {
  const ids = resolveHistoryIds(oldValues, newValues);
  const names = resolveHistoryNames(ids, {
    ubicationsMap,
    departmentsMap,
    statusMap,
    devicesMap,
    brandsMap,
    modelsMap,
    conditionsMap,
    administrativeAreasMap,
    classificationRulesMap,
  });

  const previousUser = sanitizeMovementValue(oldValues.user) || null;
  const newUser = sanitizeMovementValue(newValues.user) || null;

  const tag = sanitizeMovementValue(newValues.tag) || sanitizeMovementValue(oldValues.tag) || null;
  const serie =
    sanitizeMovementValue(newValues.serie) || sanitizeMovementValue(oldValues.serie) || null;
  const transferSnapshot = parseMovementObject(newValues.transfer_snapshot);
  const transferRequesterName = sanitizeMovementValue(newValues.transfer_requester_name) || null;
  const transferRequesterId = parseNullableId(newValues.transfer_requester_id);
  const shouldUseTransferRequester =
    log.source === 'inventory_transfer_requests.approve' && Boolean(transferRequesterName);

  const changedDetails = buildChangedDetails(oldValues, newValues, {
    ubicationsMap,
    departmentsMap,
    statusMap,
    devicesMap,
    brandsMap,
    modelsMap,
    conditionsMap,
    administrativeAreasMap,
    classificationRulesMap,
  });
  const currentTimestamp = toTimestamp(log.created_at);
  const previousTimestamp = toTimestamp(log.previous_movement_at);
  const timeInPreviousLocation =
    currentTimestamp !== null && previousTimestamp !== null
      ? currentTimestamp - previousTimestamp
      : null;

  return {
    id: log.id,
    inventory_id: log.entity_id,
    action: log.action,
    moved_at: log.created_at,
    time_in_previous_location_ms:
      timeInPreviousLocation > 0 ? timeInPreviousLocation : null,
    moved_by: resolveMovedBy(
      log,
      shouldUseTransferRequester,
      transferRequesterId,
      transferRequesterName
    ),
    tag,
    serie,
    previous_user: previousUser,
    new_user: newUser,
    previous_ubication: names.previousUbication,
    new_ubication: names.newUbication,
    previous_department: names.previousDepartment,
    new_department: names.newDepartment,
    previous_administrative_area: names.previousAdministrativeArea,
    new_administrative_area: names.newAdministrativeArea,
      previous_classification_rule: names.previousClassificationRule,
      new_classification_rule: names.newClassificationRule,
    previous_status: names.previousStatus,
    new_status: names.newStatus,
    previous_device: names.previousDevice,
    new_device: names.newDevice,
    previous_brand: names.previousBrand,
    new_brand: names.newBrand,
    previous_model: names.previousModel,
    new_model: names.newModel,
    device_name: names.newDevice || names.previousDevice,
    brand_name: names.newBrand || names.previousBrand,
    model_name: names.newModel || names.previousModel,
    previous_ip: sanitizeMovementValue(oldValues.ip),
    new_ip: sanitizeMovementValue(newValues.ip),
    previous_observation: sanitizeMovementValue(oldValues.observation),
    new_observation: sanitizeMovementValue(newValues.observation),
    changed_fields: changedDetails,
    transfer_request_id: parseNullableId(newValues.transfer_request_id),
    transfer_snapshot: Object.keys(transferSnapshot).length > 0 ? transferSnapshot : null,
    current_active: null,
  };
}
