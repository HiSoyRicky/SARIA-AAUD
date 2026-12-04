import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildInventorySubmitData,
  createInitialInventoryFormData,
  validateInventoryForm,
} from '../src/modules/inventory/devices/components/forms/inventoryFormModel.js';

test('inicializa campos de edición de vehículo, inmueble, propiedad y traslado', () => {
  const formData = createInitialInventoryFormData({
    id: 8,
    tag: 'AA-008',
    classification_rule: { id: 21, asset_type: { id: 3 } },
    id_device: 4,
    vehicle_details: {
      catalog_id: 18,
      make: 'Toyota',
      model: 'Hilux',
      model_year: 2022,
      plate: 'AB1234',
      engine: 'M-1',
      chassis: 'C-1',
      mileage: 1500,
    },
    real_estate_details: {
      cadastral_number: 'CAT-1',
      address: 'Calle 1',
      area_m2: 240,
      location_geo: '8.9,-79.5',
    },
    property_details: { material: 'Metal', dimensions: '2 x 3' },
    transferdate: '2025-03-04T00:00:00.000Z',
  });

  assert.equal(formData.item_selection, 'rule:21');
  assert.equal(formData.vehicle_catalog_id, 18);
  assert.equal(formData.vehicle_plate, 'AB1234');
  assert.equal(formData.vehicle_mileage, 1500);
  assert.equal(formData.cadastral_number, 'CAT-1');
  assert.equal(formData.real_estate_area_m2, 240);
  assert.equal(formData.property_material, 'Metal');
  assert.equal(formData.property_dimensions, '2 x 3');
  assert.equal(formData.transferDateInput, '2025-03-04');
  assert.equal(formData.transferdate, '04 mar 2025');
});

test('valida campos requeridos de tecnología, ubicación e IP y permite descarte sin ubicación', () => {
  const errors = validateInventoryForm(
    {
      tag: '   ',
      id_ubication: null,
      id_department: null,
      asset_type_id: '',
      id_brand: '',
      id_model: '',
      ip: '300.1.1',
      id_status: null,
      serie: '',
    },
    false,
    true,
    false,
    false,
    false
  );

  assert.deepEqual(errors, {
    tag: 'El marbete es obligatorio',
    id_ubication: 'Seleccione una ubicación',
    id_department: 'Seleccione un departamento',
    asset_type_id: 'Seleccione primero el tipo de bien',
    item_selection: 'Seleccione una clasificación o bien',
    id_brand: 'Seleccione una marca',
    id_model: 'Seleccione un modelo',
    ip: 'La IP no es válida',
    id_status: 'Seleccione un estado',
    serie: 'La serie es obligatoria',
  });

  assert.deepEqual(
    validateInventoryForm(
      {
        tag: 'AA-1',
        id_ubication: null,
        id_department: null,
        asset_type_id: '2',
        id_status: '5',
      },
      true,
      false,
      true,
      true,
      false
    ),
    {
      vehicle_catalog_id:
        'Seleccione marca, modelo, año, tipo y combustible desde el catálogo',
    }
  );
});

test('construye payload completo y parcial sin cambiar coerciones ni permisos', () => {
  const formData = {
    asset_type_id: '2',
    extension_id: '3',
    classification_rule_id: '4',
    id_administrative_area: '',
    id_device: '5',
    id_brand: '6',
    id_model: '7',
    vehicle_model_year: '2023',
    vehicle_mileage: '1200',
    cadastral_number: '',
    real_estate_address: 'Vía 1',
    real_estate_area_m2: '75',
    real_estate_location_geo: '',
    property_material: 'Madera',
    property_dimensions: '',
    transferDateInput: '2025-05-06',
    id_ubication: 11,
    id_department: 12,
    user: '  Ana  ',
    ip: '  ',
    observation: ' Nota ',
    vehicle_plate: 'ABC-123',
  };
  const complete = buildInventorySubmitData(formData, {
    isEdit: false,
    canFullEdit: true,
    canEditLocation: true,
    canEditDepartment: true,
    canEditAssignee: true,
    isVehicle: true,
    selectedVehicleCatalog: { id: 19 },
    isDiscardedStatus: false,
  });

  assert.equal(complete.asset_type_id, 2);
  assert.equal(complete.vehicle_catalog_id, 19);
  assert.equal(complete.vehicle_mileage, 1200);
  assert.equal(complete.real_estate_area_m2, '75');
  assert.equal(complete.vehicle_plate, 'ABC-123');
  assert.equal(complete.transferdate, '2025-05-06');
  assert.equal(complete.user, '  Ana  ');
  assert.equal(complete.ip, null);
  assert.equal(complete.observation, ' Nota ');

  const partial = buildInventorySubmitData(formData, {
    isEdit: true,
    canFullEdit: false,
    canEditLocation: true,
    canEditDepartment: false,
    canEditAssignee: true,
    isVehicle: false,
    selectedVehicleCatalog: null,
    isDiscardedStatus: true,
  });
  assert.deepEqual(partial, { id_ubication: null, user: '  Ana  ' });
});
