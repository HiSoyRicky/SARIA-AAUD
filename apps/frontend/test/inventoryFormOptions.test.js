import assert from 'node:assert/strict';
import test from 'node:test';
import { getInventoryFormOptions } from '../src/modules/inventory/devices/components/forms/inventoryFormOptions.js';

function emptyOptions() {
  return {
    devices: [],
    brands: [],
    models: [],
    statuses: [],
    assetTypes: [],
    assetExtensions: [],
    classificationRules: [],
    vehicleCatalog: [],
  };
}

test('conserva reglas heredadas al editar y detecta bienes inmuebles', () => {
  const legacyRule = {
    id: 31,
    asset_type: { id: 3, code: 'PROPERTY', name: 'Propiedad' },
    extension: { id: 4, code: 'PROPERTIES', active: true, name: 'Propiedades' },
    classification: { code_new: '12040101', description: 'Terreno' },
  };
  const options = emptyOptions();
  options.assetTypes = [{ id: 3, code: 'PROPERTY', name: 'Propiedad' }];
  options.classificationRules = [legacyRule];
  const result = getInventoryFormOptions(
    { asset_type_id: '3', item_selection: 'rule:31' },
    options,
    { isEdit: true, initialData: { classification_rule: legacyRule } }
  );

  assert.equal(result.hasSelectedItem, true);
  assert.equal(result.selectedRule, legacyRule);
  assert.equal(result.isProperty, true);
  assert.equal(result.isRealEstate, true);
});

test('deriva selección y opciones dependientes del catálogo vehicular', () => {
  const options = emptyOptions();
  const rule = {
    id: 22,
    asset_type: { id: 2, code: 'VEHICLE', name: 'Vehículo' },
    extension: { id: 5, code: 'VEHICLES', active: true, name: 'Vehículos' },
    classification: { code_new: '12040302', description: 'Vehículo de transporte' },
  };
  options.assetTypes = [{ id: 2, code: 'VEHICLE', name: 'Vehículo' }];
  options.classificationRules = [rule];
  options.vehicleCatalog = [
    {
      id: 90,
      id_brand: 10,
      id_model: 11,
      model_year: 2023,
      vehicle_type: 'SUV',
      fuel_type: 'Gasolina',
      brand: { id: 10, name: 'Marca A' },
      model: { id: 11, name: 'Modelo A' },
    },
    {
      id: 91,
      id_brand: 10,
      id_model: 11,
      model_year: 2022,
      vehicle_type: 'Sedán',
      fuel_type: 'Diésel',
      brand: { id: 10, name: 'Marca A' },
      model: { id: 11, name: 'Modelo A' },
    },
  ];
  const result = getInventoryFormOptions(
    {
      asset_type_id: '2',
      item_selection: 'rule:22',
      vehicle_catalog_brand_id: '10',
      vehicle_catalog_model_id: '11',
      vehicle_catalog_year: '2023',
      vehicle_catalog_type: 'SUV',
      vehicle_catalog_fuel: 'Gasolina',
    },
    options,
    { isEdit: false, initialData: {} }
  );

  assert.equal(result.isVehicle, true);
  assert.equal(result.selectedRule, rule);
  assert.deepEqual(result.vehicleYears, ['2023', '2022']);
  assert.deepEqual(result.vehicleTypes, ['SUV']);
  assert.deepEqual(result.vehicleFuels, ['Gasolina']);
  assert.equal(result.selectedVehicleCatalog.id, 90);
});
