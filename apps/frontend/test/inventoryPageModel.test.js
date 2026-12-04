import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildInventoryFilterOptions,
  getStaleInventoryFilterKeys,
  getTransferSummary,
} from '../src/modules/inventory/devices/pages/inventoryPageModel.js';

test('combina marcas y modelos tecnológicos y vehiculares sin duplicados', () => {
  const options = buildInventoryFilterOptions({
    brands: [{ name: 'ACME' }, { name: 'AAUD' }],
    vehicle_brands: [{ name: 'ACME' }, { name: 'Ford' }],
    models: [{ name: 'Modelo 1' }],
    vehicle_models: [{ name: 'Modelo 1' }, { name: 'F-150' }],
    asset_types: ['Equipo', 'Vehículo'],
  });

  assert.deepEqual(options.brand_name, ['ACME', 'AAUD', 'Ford']);
  assert.deepEqual(options.model_name, ['Modelo 1', 'F-150']);
  assert.deepEqual(options.asset_type_name, ['Equipo', 'Vehículo']);
  assert.deepEqual(options.asset_types, ['Equipo', 'Vehículo']);
});

test('solo marca como obsoletos los filtros seleccionables fuera de sus opciones', () => {
  const stale = getStaleInventoryFilterKeys(
    {
      ubication_name: 'Sede vieja',
      department_name: 'Finanzas',
      user: 'Persona',
      device_name: 'Laptop',
    },
    {
      ubication_name: ['Sede nueva'],
      department_name: ['Finanzas'],
      user: [],
      device_name: ['Laptop'],
      brand_name: [],
      model_name: [],
      administrative_area_name: [],
      status_name: [],
      asset_type_name: [],
    }
  );

  assert.deepEqual(stale, ['ubication_name']);
});

test('resume el traslado usando snapshot o inventario alternativo y valores por defecto', () => {
  const summary = getTransferSummary({
    inventory_snapshot: {
      tag: 'AA-12',
      device_name: 'Laptop',
      brand_name: 'ACME',
      model_name: 'Pro',
      ubication_name: 'Sede A',
      department_name: 'Finanzas',
      user: 'Ana',
    },
    snapshot: { ubication_destino_name: 'Sede B', department_destino_name: 'Legal' },
  });

  assert.deepEqual(summary, {
    tag: 'AA-12',
    deviceName: 'Laptop',
    brandModel: 'ACME Pro',
    origin: 'Sede A / Finanzas',
    destination: 'Sede B / Legal',
    requestedAt: '-',
    userRecibe: 'Ana',
  });
  assert.deepEqual(getTransferSummary(null), {
    tag: '-',
    deviceName: 'Equipo',
    brandModel: '',
    origin: '-',
    destination: '-',
    requestedAt: '-',
    userRecibe: '-',
  });
});
