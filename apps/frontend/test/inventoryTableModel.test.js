import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildVisibleInventoryColumns,
  getInventoryAssetTypeFilterValue,
  getInventoryAssetTypeLabel,
  getInventoryStatusClasses,
  hasInventoryColumnData,
} from '../src/modules/inventory/devices/components/tables/inventoryTableModel.js';

function buildColumns(overrides = {}) {
  return buildVisibleInventoryColumns({
    loading: false,
    filteredInventory: [],
    skeletonColumnCount: 8,
    isColumnVisible: () => false,
    isAssetScope: false,
    isVehicleFilter: false,
    showDeviceName: false,
    showSerie: false,
    showIpColumn: false,
    showVehicleField: () => false,
    realEstateFields: [],
    ...overrides,
  });
}

const columnKeys = (columns) => columns.map(({ key }) => key);

test('detecta datos contextuales de vehículo y oculta columnas sin datos', () => {
  const inventory = [
    { vehicle_details: { plate: 'AB1234', model_year: 2022 } },
    { vehicle_details: { plate: '   ', model_year: null } },
  ];

  assert.equal(hasInventoryColumnData(inventory, 'vehicle_plate'), true);
  assert.equal(hasInventoryColumnData(inventory, 'vehicle_model_year'), true);
  assert.equal(hasInventoryColumnData(inventory, 'vehicle_type'), false);
  assert.equal(hasInventoryColumnData(inventory, 'ip'), false);
  assert.equal(
    hasInventoryColumnData([{ vehicle_details: { plate: '   ' } }], 'vehicle_plate'),
    false
  );
});

test('detecta tipo y combustible con los nombres reales del detalle de vehículo', () => {
  const vehicleWithData = [
    { vehicle_details: { vehicle_type: 'Camioneta', fuel_type: 'Gasolina' } },
  ];
  const vehicleWithoutData = [
    { vehicle_details: { vehicle_type: '  ', fuel_type: null } },
  ];

  assert.equal(hasInventoryColumnData(vehicleWithData, 'vehicle_type'), true);
  assert.equal(hasInventoryColumnData(vehicleWithData, 'vehicle_fuel'), true);
  assert.equal(hasInventoryColumnData(vehicleWithoutData, 'vehicle_type'), false);
  assert.equal(hasInventoryColumnData(vehicleWithoutData, 'vehicle_fuel'), false);
});

test('mantiene etiquetas de clasificación para inmuebles, propiedades y activos comunes', () => {
  const realEstate = { real_estate_details: { cadastral_number: 'CAT-01' } };
  const classifiedProperty = {
    property_details: { material: 'Metal' },
    classification: { description: 'Mobiliario' },
    asset_type: { name: 'Bien mueble' },
  };
  const genericAsset = { asset_type: { name: 'Equipo' }, asset_type_name: 'Equipo' };

  assert.equal(getInventoryAssetTypeLabel(realEstate), 'Terreno o inmueble');
  assert.equal(getInventoryAssetTypeFilterValue(realEstate), 'Terreno o inmueble');
  assert.equal(getInventoryAssetTypeLabel(classifiedProperty), 'Mobiliario');
  assert.equal(getInventoryAssetTypeFilterValue(classifiedProperty), 'Mobiliario');
  assert.equal(getInventoryAssetTypeLabel(genericAsset), 'Equipo');
  assert.equal(getInventoryAssetTypeFilterValue(genericAsset), 'Equipo');
});

test('mantiene los estilos de fila para estados de inventario', () => {
  assert.deepEqual(getInventoryStatusClasses('descartado'), {
    row: 'bg-red-50 transition hover:bg-red-100/70',
    text: 'text-red-600 font-bold',
  });
  assert.deepEqual(getInventoryStatusClasses('PARA DESCARTE'), {
    row: 'bg-yellow-50 transition hover:bg-yellow-100/70',
    text: 'text-yellow-600 font-bold',
  });
  assert.deepEqual(getInventoryStatusClasses('ACTIVO'), {
    row: 'transition hover:bg-slate-50',
    text: '',
  });
});

test('comparte el orden y conteo de columnas del activo común', () => {
  const visibleKeys = new Set([
    'tag',
    'ubication_name',
    'department_name',
    'user',
    'device_name',
    'brand_name',
    'model_name',
    'serie',
    'ip',
  ]);
  const columns = buildColumns({
    isAssetScope: true,
    isColumnVisible: (key) => visibleKeys.has(key),
    showDeviceName: true,
    showSerie: true,
    showIpColumn: true,
  });

  assert.deepEqual(columnKeys(columns), [
    'tag',
    'asset_type',
    'ubication_name',
    'department_name',
    'user',
    'device_name',
    'brand_name',
    'model_name',
    'serie',
    'ip',
    'actions',
  ]);
  assert.equal(columns.length, 11);
});

test('mantiene columnas obligatorias de vehículo y agrega solo datos opcionales presentes', () => {
  const vehicleKeys = new Set(['tag', 'ubication_name']);
  const vehicleWithoutOptionalData = [
    {
      vehicle_details: {
        plate: null,
        model_year: null,
        vehicle_type: ' ',
        fuel_type: null,
      },
    },
  ];
  const withoutOptionalData = buildColumns({
    isAssetScope: true,
    isVehicleFilter: true,
    filteredInventory: vehicleWithoutOptionalData,
    isColumnVisible: (key) => vehicleKeys.has(key),
    showIpColumn: true,
    showVehicleField: (key) => hasInventoryColumnData(vehicleWithoutOptionalData, key),
  });

  assert.deepEqual(columnKeys(withoutOptionalData), [
    'tag',
    'asset_type',
    'ubication_name',
    'brand_name',
    'model_name',
    'vehicle_plate',
    'actions',
  ]);

  const vehicleWithOptionalData = [
    {
      vehicle_details: {
        plate: 'AB1234',
        model_year: 2022,
        vehicle_type: 'Camioneta',
        fuel_type: 'Diésel',
      },
    },
  ];
  const withOptionalData = buildColumns({
    isAssetScope: true,
    isVehicleFilter: true,
    filteredInventory: vehicleWithOptionalData,
    isColumnVisible: (key) => vehicleKeys.has(key),
    showVehicleField: (key) => hasInventoryColumnData(vehicleWithOptionalData, key),
  });

  assert.deepEqual(columnKeys(withOptionalData), [
    'tag',
    'asset_type',
    'ubication_name',
    'brand_name',
    'model_name',
    'vehicle_model_year',
    'vehicle_plate',
    'vehicle_type',
    'vehicle_fuel',
    'actions',
  ]);
  assert.equal(withOptionalData.length, 10);
});

test('incluye campos de inmueble solo en el contexto correspondiente', () => {
  const realEstateFields = [
    ['cadastral_number', 'Número catastral'],
    ['area_m2', 'Área (m²)'],
  ];
  const realEstateColumns = buildColumns({
    isAssetScope: true,
    realEstateFields,
  });
  const regularColumns = buildColumns({
    isAssetScope: false,
    realEstateFields: [],
  });

  assert.deepEqual(columnKeys(realEstateColumns), [
    'asset_type',
    'real_estate_cadastral_number',
    'real_estate_area_m2',
    'actions',
  ]);
  assert.equal(realEstateColumns[1].field, 'cadastral_number');
  assert.deepEqual(columnKeys(regularColumns), ['actions']);
});

test('header, filas, loading y empty comparten el mismo conteo canónico', () => {
  const assetSkeleton = buildColumns({
    loading: true,
    filteredInventory: [],
    skeletonColumnCount: 9,
    isAssetScope: true,
  });
  const equipmentSkeleton = buildColumns({
    loading: true,
    filteredInventory: [],
    skeletonColumnCount: 8,
  });
  const assetEmpty = buildColumns({ isAssetScope: true });
  const equipmentEmpty = buildColumns();

  assert.equal(assetSkeleton.length, 9);
  assert.ok(assetSkeleton.every(({ type }) => type === 'skeleton'));
  assert.equal(equipmentSkeleton.length, 8);
  assert.ok(equipmentSkeleton.every(({ type }) => type === 'skeleton'));
  assert.deepEqual(columnKeys(assetEmpty), ['asset_type', 'actions']);
  assert.deepEqual(columnKeys(equipmentEmpty), ['actions']);
});
