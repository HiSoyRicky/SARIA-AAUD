// inventory-history.service.js

import {
  parseMovementObject,
  parseNullableId,
  parseOptionalDate,
  parseOptionalPositiveInt,
  parsePagination,
} from '../utils/inventory.parsers.js';
import { ALLOWED_HISTORY_ACTIONS } from '../constants/inventory.constants.js';
import * as repository from '../inventory.repository.js';
import { assertInventoryItemInScope } from './inventory-scope.service.js';
import AppError from '../../../common/utils/AppError.js';
import { buildHistoryItem } from './inventory-history.mapper.js';

export const getHistory = async (query, scope = {}) => {
  const { page, limit } = parsePagination(query);
  const search = String(query?.search || '').trim();
  const actor = String(query?.actor || '').trim();
  const action =
    String(query?.action || '')
      .trim()
      .toUpperCase() || null;
  const inventoryId = parseOptionalPositiveInt(query?.inventoryId);

  if (action && !ALLOWED_HISTORY_ACTIONS.has(action)) {
    throw new AppError('Acción inválida', 400);
  }
  if (Number.isNaN(inventoryId)) {
    throw new AppError('ID de inventario inválido', 400);
  }
  if (search.length > 200 || actor.length > 100) {
    throw new AppError('El filtro de búsqueda excede el límite permitido', 400);
  }

  const from = parseOptionalDate(query?.from, 'Fecha inicial');
  const to = parseOptionalDate(query?.to, 'Fecha final');

  if (from) {
    from.setHours(0, 0, 0, 0);
  }

  if (to) {
    to.setHours(23, 59, 59, 999);
  }

  if (from && to && from > to) {
    throw new AppError('La fecha inicial no puede ser mayor que la final', 400);
  }

  if (scope.technologyOnly && inventoryId) {
    const item = await repository.findById(inventoryId);
    assertInventoryItemInScope(item, scope);
  }

  const result = await repository.findInventoryMovementLogs({
    action,
    from,
    to,
    inventoryId,
    actor,
    search,
    page,
    limit,
    technologyOnly: Boolean(scope.technologyOnly),
  });
  const logs = result.data;

  const ubicationIds = new Set();
  const departmentIds = new Set();
  const statusIds = new Set();
  const deviceIds = new Set();
  const brandIds = new Set();
  const modelIds = new Set();
  const conditionIds = new Set();
  const administrativeAreaIds = new Set();
  const classificationRuleIds = new Set();

  const rawMovements = logs.map((log) => {
    const oldValues = parseMovementObject(log.old_values);
    const newValues = parseMovementObject(log.new_values);

    const oldUbicationId = parseNullableId(oldValues.id_ubication);
    const newUbicationId = parseNullableId(newValues.id_ubication);
    const oldDepartmentId = parseNullableId(oldValues.id_department);
    const newDepartmentId = parseNullableId(newValues.id_department);
    const oldStatusId = parseNullableId(oldValues.id_status);
    const newStatusId = parseNullableId(newValues.id_status);
    const oldDeviceId = parseNullableId(oldValues.id_device);
    const newDeviceId = parseNullableId(newValues.id_device);
    const oldBrandId = parseNullableId(oldValues.id_brand);
    const newBrandId = parseNullableId(newValues.id_brand);
    const oldModelId = parseNullableId(oldValues.id_model);
    const newModelId = parseNullableId(newValues.id_model);
    const oldConditionId = parseNullableId(oldValues.id_condition);
    const newConditionId = parseNullableId(newValues.id_condition);
    const oldAdministrativeAreaId = parseNullableId(oldValues.id_administrative_area);
    const newAdministrativeAreaId = parseNullableId(newValues.id_administrative_area);
    const oldClassificationRuleId = parseNullableId(oldValues.asset_classification_rule_id);
    const newClassificationRuleId = parseNullableId(newValues.asset_classification_rule_id);

    if (oldUbicationId) ubicationIds.add(oldUbicationId);
    if (newUbicationId) ubicationIds.add(newUbicationId);

    if (oldDepartmentId) departmentIds.add(oldDepartmentId);
    if (newDepartmentId) departmentIds.add(newDepartmentId);

    if (oldStatusId) statusIds.add(oldStatusId);
    if (newStatusId) statusIds.add(newStatusId);
    if (oldDeviceId) deviceIds.add(oldDeviceId);
    if (newDeviceId) deviceIds.add(newDeviceId);
    if (oldBrandId) brandIds.add(oldBrandId);
    if (newBrandId) brandIds.add(newBrandId);
    if (oldModelId) modelIds.add(oldModelId);
    if (newModelId) modelIds.add(newModelId);
    if (oldConditionId) conditionIds.add(oldConditionId);
    if (newConditionId) conditionIds.add(newConditionId);
    if (oldAdministrativeAreaId) administrativeAreaIds.add(oldAdministrativeAreaId);
    if (newAdministrativeAreaId) administrativeAreaIds.add(newAdministrativeAreaId);
    if (oldClassificationRuleId) classificationRuleIds.add(oldClassificationRuleId);
    if (newClassificationRuleId) classificationRuleIds.add(newClassificationRuleId);

    return {
      log,
      oldValues,
      newValues,
    };
  });

  const [
    ubications,
    departments,
    statuses,
    devices,
    brands,
    models,
    conditions,
    administrativeAreas,
    classificationRules,
  ] = await Promise.all([
    repository.findUbicationsByIds([...ubicationIds]),
    repository.findDepartmentsByIds([...departmentIds]),
    repository.findStatusesByIds([...statusIds]),
    repository.findDevicesByIds([...deviceIds]),
    repository.findBrandsByIds([...brandIds]),
    repository.findModelsByIds([...modelIds]),
    repository.findConditionsByIds([...conditionIds]),
    repository.findAdministrativeAreasByIds([...administrativeAreaIds]),
    repository.findAssetClassificationRulesByIds([...classificationRuleIds]),
  ]);

  const ubicationsMap = new Map(ubications.map((item) => [item.id, item.name]));
  const departmentsMap = new Map(departments.map((item) => [item.id, item.name]));
  const statusMap = new Map(statuses.map((item) => [item.id, item.name]));
  const devicesMap = new Map(devices.map((item) => [item.id, item.name]));
  const brandsMap = new Map(brands.map((item) => [item.id, item.name]));
  const modelsMap = new Map(models.map((item) => [item.id, item.name]));
  const conditionsMap = new Map(conditions.map((item) => [item.id, item.name]));
  const administrativeAreasMap = new Map(
    administrativeAreas.map((item) => [item.id, item.name])
  );
  const classificationRulesMap = new Map(classificationRules.map((item) => [item.id, item]));

  const mapped = rawMovements.map(({ log, oldValues, newValues }) =>
    buildHistoryItem({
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
    })
  );

  const inventoryIds = [...new Set(mapped.map((item) => item.inventory_id).filter(Boolean))];
  const currentInventory = await repository.findCurrentInventoryByIds(inventoryIds);
  const currentByInventoryId = new Map(
    currentInventory.map((row) => [
      row.id,
      {
        ubication: row.ubications?.name || null,
        department: row.departments?.name || null,
        administrative_area: row.administrative_area?.name || null,
        status: row.status?.name || null,
        classification: row.asset_classification_rule?.classification?.code_new || null,
        asset_type: row.asset_classification_rule?.asset_type?.code || null,
        extension: row.asset_classification_rule?.extension?.code || null,
                technology: row.device_details
                  ? {
                      device: row.device_details.device?.name || null,
                      brand: row.device_details.brand?.name || null,
                      model: row.device_details.model?.name || null,
                      ip: row.device_details.ip || null,
                    }
                  : null,
        device: row.device_details?.device?.name || null,
        brand: row.device_details?.brand?.name || null,
        model: row.device_details?.model?.name || null,
      },
    ])
  );

  for (const item of mapped) {
    item.current_active = currentByInventoryId.get(item.inventory_id) || null;
  }

  return {
    data: mapped,
    total: result.total,
    page: result.page,
    totalPages: result.totalPages,
  };
};

export { buildHistoryItem };
