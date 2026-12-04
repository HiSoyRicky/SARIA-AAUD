// inventory-history.service.js

import AppError from '../../../common/utils/AppError.js';
import { parseIntSafe, parseOptionalPositiveInt } from '../utils/inventory.parsers.js';
import { mapUpdateInventoryResponse } from '../inventory.dto.js';
import { isTechnologyRule, resolveClassificationRule } from './inventory-classification.service.js';
import * as repository from '../inventory.repository.js';
import {
  assertInventoryItemInScope,
  resolveInventoryScope,
} from './inventory-scope.service.js';
import {
  assertInventoryUpdatePermissions,
  hasTechnologyUpdate,
  parseUpdateIds,
  resolveUpdateLocation,
  validateOptionalTechnology,
  validateTechnologyUpdate,
  validateUpdateReferences,
} from './inventory-update.validation.js';
import {
  buildInventoryUpdateData,
  currentDeviceId,
  hasTechnicalValues,
  propertyUpdateData,
  realEstateUpdateData,
  resolveEffectiveTechnology,
  vehicleUpdateData,
} from './inventory-update.data.js';

function handleUpdateError(error) {
  if (error.code === 'P2003') {
    return new AppError('ID de referencia inválido (FK no existe)', 400);
  }

  if (error.code === 'P2002') {
    return new AppError('Ya existe un dispositivo con ese tag o serie', 409);
  }

  if (error.code === 'P2004') {
    return new AppError('Error de restricción en la base de datos', 400);
  }

  if (error.code === 'P2011') {
    return new AppError(
      'La base de datos no permite valores nulos para ubicación/departamento. Falta aplicar la migración.',
      400
    );
  }

  return error;
}

export const update = async (idParam, payload, currentUser) => {
  const id = parseIntSafe(idParam);

  if (Number.isNaN(id)) {
    throw new AppError('ID inválido', 400);
  }

  const existing = await repository.findById(id);

  if (!existing) {
    throw new AppError('Equipo no encontrado', 404);
  }

  const scope = await resolveInventoryScope(currentUser);
  assertInventoryItemInScope(existing, scope);
  await assertInventoryUpdatePermissions(payload, currentUser);

  const userId = currentUser?.id;

  const selectedRuleId = parseOptionalPositiveInt(payload.classification_rule_id);
  if (Number.isNaN(selectedRuleId)) {
    throw new AppError('La clasificación seleccionada no es válida', 400);
  }
  const selectedRule = selectedRuleId ? await resolveClassificationRule(selectedRuleId) : null;

  const ids = parseUpdateIds(payload);

  await validateUpdateReferences(payload, ids);

  const deviceChanged =
    payload.id_device !== undefined && ids.parsedDevice !== currentDeviceId(existing);

  if (deviceChanged && !Number.isInteger(ids.parsedDevice)) {
    throw new AppError('Debe seleccionar el bien', 400);
  }

  const nextRule = deviceChanged
    ? await resolveClassificationRule({ deviceId: ids.parsedDevice })
    : null;
  const effectiveRule = deviceChanged
    ? nextRule
    : selectedRule || existing.asset_classification_rule;

  const isTechnology = effectiveRule
    ? isTechnologyRule(effectiveRule)
    : deviceChanged ||
      Boolean(existing.device_details) ||
      ['id_brand', 'id_model', 'ip'].some((field) => payload[field] !== undefined);

  if (scope?.technologyOnly && !isTechnology) {
    throw new AppError('Solo puedes administrar bienes tecnológicos', 403, 'INVENTORY_OUT_OF_SCOPE');
  }

  const technology = resolveEffectiveTechnology(existing, payload, ids);
  const technologyTouched = deviceChanged || isTechnology || hasTechnicalValues(technology);

  if (isTechnology) {
    await validateTechnologyUpdate(technology);
  } else {
    await validateOptionalTechnology(technology);
  }

  const location = await resolveUpdateLocation(existing, payload, ids);

  const updateData = buildInventoryUpdateData({
    payload,
    ids,
    location,
    userId,
    existing,
  });

  if (deviceChanged) {
    updateData.asset_classification_rule_id = nextRule?.id ?? null;

    if (nextRule?.administrative_area_id != null && payload.id_administrative_area === undefined) {
      updateData.id_administrative_area = nextRule.administrative_area_id;
    }
  } else if (selectedRule) {
    updateData.asset_classification_rule_id = selectedRule.id;
    updateData.asset_type_id = selectedRule.asset_type_id;
    updateData.extension_id = selectedRule.extension_id;
    if (selectedRule.administrative_area_id != null && payload.id_administrative_area === undefined) {
      updateData.id_administrative_area = selectedRule.administrative_area_id;
    }
  }

  if (payload.id_administrative_area !== undefined && !selectedRule && !deviceChanged) {
    updateData.id_administrative_area = ids.parsedAdministrativeArea;
  }

  const updateTechnology = technologyTouched || Boolean(existing.device_details);
  const isVehicle = effectiveRule?.extension?.code === 'VEHICLES';
  const isLandOrBuilding = ['120401', '120402', '1205'].some((prefix) =>
    effectiveRule?.classification?.code_new?.startsWith(prefix)
  );
  const isProperty = effectiveRule?.asset_type?.code === 'PROPERTY' && !isLandOrBuilding;
  if (isLandOrBuilding) {
    const currentArea = existing.real_estate_details?.area_m2 == null ? '' : String(existing.real_estate_details.area_m2);
    const nextArea = payload.real_estate_area_m2 === undefined ? currentArea : String(payload.real_estate_area_m2 || '').trim();
    if (nextArea && !/^\d{1,8}(\.\d{1,2})?$/.test(nextArea)) {
      throw new AppError('El área del terreno debe ser un número positivo con hasta 2 decimales', 400);
    }
  }
  if (payload.vehicle_catalog_id !== undefined && !isVehicle) {
    throw new AppError('La configuración vehicular no corresponde a este activo', 400);
  }
  const vehicleCatalogEntry = isVehicle && payload.vehicle_catalog_id !== undefined
    ? await repository.findVehicleCatalogById(payload.vehicle_catalog_id)
    : null;
  if (isVehicle && payload.vehicle_catalog_id !== undefined && !vehicleCatalogEntry) {
    throw new AppError('Seleccione una configuración de vehículo válida', 400);
  }
  const vehicleData = isVehicle ? vehicleUpdateData(existing, payload, vehicleCatalogEntry) : null;
  const realEstateData = isLandOrBuilding ? realEstateUpdateData(existing, payload) : null;
  const propertyData = isProperty ? propertyUpdateData(existing, payload) : null;

  if (
    Object.keys(updateData).length === 1 &&
    !(updateTechnology && hasTechnologyUpdate(payload)) &&
    !vehicleData &&
    !realEstateData &&
    !propertyData
  ) {
    throw new AppError('No hay campos para actualizar', 400);
  }

  try {
    const updated = await repository.updateWithTechnology({
      id,
      inventoryData: updateData,
      technologyData: technologyTouched ? technology : null,
      vehicleData,
      realEstateData,
      propertyData,
      expectedInventory: existing,
      userId,
      updateTechnology,
    });

    return mapUpdateInventoryResponse(updated);
  } catch (error) {
    throw handleUpdateError(error);
  }
};
