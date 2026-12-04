import AppError from '../../../common/utils/AppError.js';
import {
  getResolvedUserPermissionCodes,
  hasPermissionCode,
} from '../../../common/rbac/permissions.service.js';
import {
  isDiscardedStatus,
  parseOptionalPositiveInt,
} from '../utils/inventory.parsers.js';
import {
  INVENTORY_FIELD_LABELS,
  INVENTORY_FIELD_PERMISSIONS,
  INVENTORY_UPDATE_FIELDS,
} from '../constants/inventory.constants.js';
import * as repository from '../inventory.repository.js';

const TECHNOLOGY_UPDATE_FIELDS = ['id_device', 'id_brand', 'id_model', 'serie', 'ip'];

export async function assertInventoryUpdatePermissions(payload, currentUser) {
  const grantedCodes = await getResolvedUserPermissionCodes(currentUser);
  const hasFullUpdate = hasPermissionCode({
    grantedCodes,
    requiredCode: 'inventory.update',
  });

  if (hasFullUpdate) {
    return;
  }

  const requestedFields = Object.keys(payload || {}).filter(
    (field) => INVENTORY_UPDATE_FIELDS.has(field) && payload[field] !== undefined
  );

  const unauthorizedFields = requestedFields.filter((field) => {
    const requiredPermission = INVENTORY_FIELD_PERMISSIONS[field];

    return (
      !requiredPermission ||
      !hasPermissionCode({
        grantedCodes,
        requiredCode: requiredPermission,
      })
    );
  });

  if (unauthorizedFields.length) {
    const labels = unauthorizedFields.map((field) => INVENTORY_FIELD_LABELS[field] || field);

    throw new AppError(
      `No tienes permiso para modificar: ${labels.join(', ')}`,
      403,
      'INVENTORY_FIELDS_NOT_ALLOWED'
    );
  }
}

export function parseUpdateIds(payload) {
  const {
    id_ubication,
    id_department,
    id_device,
    id_brand,
    id_model,
    id_status,
    id_condition,
    id_administrative_area,
  } = payload;

  const ids = {
    parsedUbication: parseOptionalPositiveInt(id_ubication),
    parsedDepartment: parseOptionalPositiveInt(id_department),
    parsedDevice: parseOptionalPositiveInt(id_device),
    parsedBrand: parseOptionalPositiveInt(id_brand),
    parsedModel: parseOptionalPositiveInt(id_model),
    parsedStatus: parseOptionalPositiveInt(id_status),
    parsedCondition: parseOptionalPositiveInt(id_condition),
    parsedAdministrativeArea: parseOptionalPositiveInt(id_administrative_area),
  };

  const validations = [
    ['id_ubication', ids.parsedUbication, 'Ubicación inválida'],
    ['id_department', ids.parsedDepartment, 'Departamento inválido'],
    ['id_device', ids.parsedDevice, 'Dispositivo inválido'],
    ['id_brand', ids.parsedBrand, 'Marca inválida'],
    ['id_model', ids.parsedModel, 'Modelo inválido'],
    ['id_status', ids.parsedStatus, 'Estado inválido'],
    ['id_condition', ids.parsedCondition, 'Condición física inválida'],
    ['id_administrative_area', ids.parsedAdministrativeArea, 'Área administradora inválida'],
  ];

  for (const [field, value, message] of validations) {
    if (payload[field] !== undefined && Number.isNaN(value)) {
      throw new AppError(message, 400);
    }
  }

  return ids;
}

async function validateUpdateReference({ provided, id, finder, message }) {
  if (provided === undefined || id === null) {
    return;
  }

  const result = await finder(id);

  if (!result) {
    throw new AppError(message, 400);
  }
}

export async function validateUpdateReferences(payload, ids) {
  await Promise.all([
    validateUpdateReference({
      provided: payload.id_ubication,
      id: ids.parsedUbication,
      finder: repository.findUbicationById,
      message: 'La ubicación proporcionada no existe',
    }),

    validateUpdateReference({
      provided: payload.id_department,
      id: ids.parsedDepartment,
      finder: repository.findDepartmentById,
      message: 'El departamento proporcionado no existe',
    }),

    validateUpdateReference({
      provided: payload.id_device,
      id: ids.parsedDevice,
      finder: repository.findDeviceById,
      message: 'El dispositivo proporcionado no existe',
    }),

    validateUpdateReference({
      provided: payload.id_brand,
      id: ids.parsedBrand,
      finder: repository.findBrandById,
      message: 'La marca proporcionada no existe',
    }),

    validateUpdateReference({
      provided: payload.id_model,
      id: ids.parsedModel,
      finder: repository.findModelById,
      message: 'El modelo proporcionado no existe',
    }),
    validateUpdateReference({
      provided: payload.id_condition,
      id: ids.parsedCondition,
      finder: repository.findConditionById,
      message: 'La condición física proporcionada no existe',
    }),
    validateUpdateReference({
      provided: payload.id_administrative_area,
      id: ids.parsedAdministrativeArea,
      finder: repository.findAdministrativeAreaById,
      message: 'El área administradora proporcionada no existe',
    }),
  ]);
}

export async function validateTechnologyUpdate(technology) {
  if (![technology.id_device, technology.id_brand, technology.id_model].every(Number.isInteger)) {
    throw new AppError('El activo debe conservar un dispositivo, marca y modelo válidos', 400);
  }

  if (!technology.serie) {
    throw new AppError('El campo serie es obligatorio', 400);
  }

  await validateModelBelongsTo(technology);
}

export async function validateOptionalTechnology(technology) {
  if (technology.id_model === null) {
    return;
  }

  if (technology.id_brand === null) {
    throw new AppError('El modelo requiere una marca', 400);
  }

  await validateModelBelongsTo(technology);
}

async function validateModelBelongsTo(technology) {
  const model = await repository.findModelById(technology.id_model);

  if (!model || model.id_brand !== technology.id_brand || model.id_device !== technology.id_device) {
    throw new AppError('El modelo no corresponde a la marca y dispositivo seleccionados', 400);
  }
}

export function hasTechnologyUpdate(payload) {
  return TECHNOLOGY_UPDATE_FIELDS.some((field) => payload[field] !== undefined);
}

export async function resolveUpdateLocation(existing, payload, ids) {
  const { id_ubication, id_department, id_status } = payload;

  const currentStatus = await repository.findStatusById(existing.id_status);

  if (!currentStatus) {
    throw new AppError('El estado actual del equipo no existe', 400);
  }

  let targetStatus = currentStatus;

  if (id_status !== undefined) {
    const status = await repository.findStatusById(ids.parsedStatus);

    if (!status) {
      throw new AppError('El estado proporcionado no existe', 400);
    }

    targetStatus = status;
  }

  const finalIsDiscarded = isDiscardedStatus(targetStatus.name);

  const supportsNullLocation = finalIsDiscarded
    ? await repository.areInventoryLocationFieldsNullable()
    : true;

  const effectiveUbication =
    id_ubication !== undefined ? ids.parsedUbication : existing.id_ubication;

  const effectiveDepartment =
    id_department !== undefined ? ids.parsedDepartment : existing.id_department;

  if (!finalIsDiscarded) {
    if (!effectiveUbication || !effectiveDepartment) {
      throw new AppError('Ubicación y departamento son obligatorios para este estado', 400);
    }

    const [ubicationExists, departmentExists] = await Promise.all([
      repository.findUbicationById(effectiveUbication),
      repository.findDepartmentById(effectiveDepartment),
    ]);

    if (!ubicationExists) {
      throw new AppError('La ubicación proporcionada no existe', 400);
    }

    if (!departmentExists) {
      throw new AppError('El departamento proporcionado no existe', 400);
    }
  }

  return {
    finalIsDiscarded,
    supportsNullLocation,
    effectiveUbication,
    effectiveDepartment,
  };
}
