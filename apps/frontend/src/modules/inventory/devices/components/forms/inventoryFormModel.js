import {
  formatDateOnlyToDDMMYYYY,
  toDateOnlyInputValue,
} from '../../../../../shared/utils/formatDate.js';

export const ALLOWED_STATUS = new Set([
  'Buen estado',
  'Mal estado',
  'Para descarte',
  'Nuevo',
  'Descartado',
]);

export const PROPERTY_MATERIALS = [
  'Metal',
  'Madera',
  'Plástico',
  'Vidrio',
  'Tela',
  'Concreto',
  'Aluminio',
  'Acero',
  'Cuero',
  'Otro',
];

export const normalizeText = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();

export function createInitialInventoryFormData(initialData = {}) {
  return {
    tag: initialData.tag || '',
    id_ubication: initialData.id_ubication || null,
    id_department: initialData.id_department || null,
    id_administrative_area: initialData.id_administrative_area || '',
    user: initialData.user || '',
    id_device: initialData.id_device || '',
    asset_type_id:
      initialData.asset_type?.id || initialData.classification_rule?.asset_type?.id || '',
    extension_id: initialData.extension?.extension?.id || '',
    classification_rule_id: initialData.classification_rule?.id || '',
    item_selection: initialData.classification_rule?.id
      ? `rule:${initialData.classification_rule.id}`
      : initialData.id_device
        ? `device:${initialData.id_device}`
        : '',
    id_brand: initialData.id_brand || '',
    id_model: initialData.id_model || '',
    serie: initialData.serie || '',
    vehicle_make: initialData.vehicle_details?.make || '',
    vehicle_model: initialData.vehicle_details?.model || '',
    vehicle_model_year: initialData.vehicle_details?.model_year || '',
    vehicle_catalog_brand_id: '',
    vehicle_catalog_model_id: '',
    vehicle_catalog_year: '',
    vehicle_catalog_type: '',
    vehicle_catalog_fuel: '',
    vehicle_catalog_id: initialData.vehicle_details?.catalog_id || '',
    vehicle_plate: initialData.vehicle_details?.plate || '',
    vehicle_engine: initialData.vehicle_details?.engine || '',
    vehicle_chassis: initialData.vehicle_details?.chassis || '',
    vehicle_mileage: initialData.vehicle_details?.mileage ?? '',
    cadastral_number: initialData.real_estate_details?.cadastral_number || '',
    real_estate_address: initialData.real_estate_details?.address || '',
    real_estate_area_m2: initialData.real_estate_details?.area_m2 || '',
    real_estate_location_geo: initialData.real_estate_details?.location_geo || '',
    property_material: initialData.property_details?.material || '',
    property_dimensions: initialData.property_details?.dimensions || '',
    ip: initialData.ip || '',
    id_status: initialData.id_status || null,
    transferdate: initialData.transferdate
      ? formatDateOnlyToDDMMYYYY(initialData.transferdate)
      : '',
    transferDateInput: initialData.transferdate
      ? toDateOnlyInputValue(initialData.transferdate)
      : '',
    observation: initialData.observation || '',
  };
}

export function validateInventoryForm(
  formData,
  isDiscardedStatus,
  isTechnology,
  hasSelectedItem,
  isVehicle,
  hasVehicleCatalog
) {
  const errors = {};

  if (!formData.tag.trim()) {
    errors.tag = 'El marbete es obligatorio';
  }

  if (!isDiscardedStatus && !formData.id_ubication) {
    errors.id_ubication = 'Seleccione una ubicación';
  }

  if (!isDiscardedStatus && !formData.id_department) {
    errors.id_department = 'Seleccione un departamento';
  }

  if (!formData.asset_type_id) {
    errors.asset_type_id = 'Seleccione primero el tipo de bien';
  }

  if (!hasSelectedItem) {
    errors.item_selection = 'Seleccione una clasificación o bien';
  }

  if (isTechnology) {
    if (!formData.id_brand) {
      errors.id_brand = 'Seleccione una marca';
    }

    if (!formData.id_model) {
      errors.id_model = 'Seleccione un modelo';
    }
  }

  const ip = formData.ip?.trim();

  if (ip && !/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip)) {
    errors.ip = 'La IP no es válida';
  }

  if (!formData.id_status) {
    errors.id_status = 'Seleccione un estado';
  }

  if (isTechnology && !formData.serie.trim()) {
    errors.serie = 'La serie es obligatoria';
  }
  if (isVehicle && !hasVehicleCatalog) {
    errors.vehicle_catalog_id =
      'Seleccione marca, modelo, año, tipo y combustible desde el catálogo';
  }

  return errors;
}

export function buildInventorySubmitData(formData, {
  isEdit,
  canFullEdit,
  canEditLocation,
  canEditDepartment,
  canEditAssignee,
  isVehicle,
  selectedVehicleCatalog,
  isDiscardedStatus,
}) {
  const completeSubmitData = {
    ...formData,
    asset_type_id: formData.asset_type_id ? Number(formData.asset_type_id) : null,
    extension_id: formData.extension_id ? Number(formData.extension_id) : null,
    classification_rule_id: formData.classification_rule_id
      ? Number(formData.classification_rule_id)
      : null,
    id_administrative_area: formData.id_administrative_area
      ? Number(formData.id_administrative_area)
      : null,
    id_device: formData.id_device ? Number(formData.id_device) : null,
    id_brand: formData.id_brand ? Number(formData.id_brand) : null,
    id_model: formData.id_model ? Number(formData.id_model) : null,
    vehicle_model_year: formData.vehicle_model_year ? Number(formData.vehicle_model_year) : null,
    vehicle_catalog_id: isVehicle
      ? selectedVehicleCatalog
        ? Number(selectedVehicleCatalog.id)
        : null
      : undefined,
    vehicle_mileage: formData.vehicle_mileage === '' ? null : Number(formData.vehicle_mileage),
    cadastral_number: formData.cadastral_number || null,
    real_estate_address: formData.real_estate_address || null,
    real_estate_area_m2: formData.real_estate_area_m2 || null,
    real_estate_location_geo: formData.real_estate_location_geo || null,
    property_material: formData.property_material || null,
    property_dimensions: formData.property_dimensions || null,
    transferdate: formData.transferDateInput || null,
    id_ubication: isDiscardedStatus ? null : formData.id_ubication,
    id_department: isDiscardedStatus ? null : formData.id_department,
    user: formData.user.trim() === '' ? null : formData.user,
    ip: formData.ip.trim() === '' ? null : formData.ip,
    observation: formData.observation.trim() === '' ? null : formData.observation,
  };

  return isEdit && !canFullEdit
    ? {
        ...(canEditLocation && { id_ubication: completeSubmitData.id_ubication }),
        ...(canEditDepartment && { id_department: completeSubmitData.id_department }),
        ...(canEditAssignee && { user: completeSubmitData.user }),
      }
    : completeSubmitData;
}
