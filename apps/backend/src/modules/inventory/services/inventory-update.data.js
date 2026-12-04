import AppError from '../../../common/utils/AppError.js';
import { parseTransferDate } from '../utils/inventory.parsers.js';

export function currentDeviceId(existing) {
  return existing.device_details?.id_device ?? existing.asset_classification_rule?.device_id ?? null;
}

function normalizeOptionalText(value) {
  return typeof value === 'string' ? value.trim() || null : null;
}

function parseOptionalNonNegativeInt(value) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : Number.NaN;
}

export function resolveEffectiveTechnology(existing, payload, ids) {
  const technology = existing.device_details;

  return {
    id_device: ids.parsedDevice ?? currentDeviceId(existing),
    id_brand: payload.id_brand !== undefined ? ids.parsedBrand : technology?.id_brand ?? null,
    id_model: payload.id_model !== undefined ? ids.parsedModel : technology?.id_model ?? null,
    serie:
      payload.serie !== undefined
        ? normalizeOptionalText(payload.serie)
        : technology?.serie ?? null,
    ip: payload.ip !== undefined ? normalizeOptionalText(payload.ip) : technology?.ip ?? null,
  };
}

export function hasTechnicalValues(technology) {
  return [technology.id_brand, technology.id_model, technology.serie, technology.ip].some(
    (value) => value !== null && value !== undefined
  );
}

export function vehicleUpdateData(existing, payload, catalogEntry) {
  const current = existing.vehicle_details || {};
  const mileage = payload.vehicle_mileage === undefined
    ? current.mileage ?? null
    : parseOptionalNonNegativeInt(payload.vehicle_mileage);
  if (Number.isNaN(mileage)) throw new AppError('El kilometraje no es válido', 400);
  const text = (key, existingValue) =>
    payload[key] === undefined ? existingValue ?? null : normalizeOptionalText(payload[key]);
  return {
    make: catalogEntry?.brand.name ?? current.make ?? null,
    model: catalogEntry?.model.name ?? current.model ?? null,
    model_year: catalogEntry?.model_year ?? current.model_year ?? null,
    plate: text('vehicle_plate', current.plate),
    engine: text('vehicle_engine', current.engine),
    chassis: text('vehicle_chassis', current.chassis),
    vehicle_type: catalogEntry?.vehicle_type ?? current.vehicle_type ?? null,
    fuel_type: catalogEntry?.fuel_type ?? current.fuel_type ?? null,
    mileage,
  };
}

export function realEstateUpdateData(existing, payload) {
  const current = existing.real_estate_details || {};
  const area = payload.real_estate_area_m2 === undefined
    ? current.area_m2 == null ? null : String(current.area_m2)
    : normalizeOptionalText(payload.real_estate_area_m2);
  if (area && !/^\d{1,8}(\.\d{1,2})?$/.test(area)) {
    throw new AppError('El área del terreno debe ser un número positivo con hasta 2 decimales', 400);
  }
  const text = (key, existingValue) =>
    payload[key] === undefined ? existingValue ?? null : normalizeOptionalText(payload[key]);
  return {
    cadastral_number: text('cadastral_number', current.cadastral_number),
    address: text('real_estate_address', current.address),
    area_m2: area,
    location_geo: text('real_estate_location_geo', current.location_geo),
  };
}

export function propertyUpdateData(existing, payload) {
  const current = existing.property_details || {};
  const text = (key, existingValue) =>
    payload[key] === undefined ? existingValue ?? null : normalizeOptionalText(payload[key]);
  return {
    material: text('property_material', current.material),
    dimensions: text('property_dimensions', current.dimensions),
  };
}

function applyLocationUpdate(updateData, payload, location, ids, existing) {
  const { id_ubication, id_department } = payload;

  const { parsedUbication, parsedDepartment } = ids;

  const { finalIsDiscarded, supportsNullLocation } = location;

  if (finalIsDiscarded) {
    Object.assign(
      updateData,
      supportsNullLocation
        ? {
            id_ubication: null,
            id_department: null,
          }
        : {
            id_ubication: existing.id_ubication,
            id_department: existing.id_department,
          }
    );

    return;
  }

  if (id_ubication !== undefined) {
    updateData.id_ubication = parsedUbication;
  }

  if (id_department !== undefined) {
    updateData.id_department = parsedDepartment;
  }
}

function applySimpleUpdateFields(updateData, payload, ids) {
  const fields = [
    ['tag', payload.tag],
    ['id_status', ids.parsedStatus],
    ['user', payload.user],
    ['observation', payload.observation],
    ['description', payload.description],
    ['id_condition', ids.parsedCondition],
    ['id_administrative_area', ids.parsedAdministrativeArea],
  ];

  for (const [field, value] of fields) {
    if (payload[field] !== undefined) {
      updateData[field] = field === 'user' && typeof value === 'string' ? value.trim() || null : value;
    }
  }

}

function applyTransferDateUpdate(updateData, transferdate) {
  if (transferdate === undefined) {
    return;
  }

  const parsedTransferDate = parseTransferDate(transferdate);

  if (transferdate && !parsedTransferDate) {
    throw new AppError('El campo transferdate debe ser una fecha válida', 400);
  }

  updateData.transferdate = parsedTransferDate;
}

export function buildInventoryUpdateData({ payload, ids, location, userId, existing }) {
  const updateData = {
    updated_by: userId,
  };

  applyLocationUpdate(updateData, payload, location, ids, existing);

  applySimpleUpdateFields(updateData, payload, ids);

  applyTransferDateUpdate(updateData, payload.transferdate);

  return updateData;
}
