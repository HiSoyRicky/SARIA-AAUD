import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../src/config/prisma.js';
import {
  buildHistoryItem,
  getHistory,
} from '../src/modules/inventory/services/inventory-history.service.js';

async function withPrismaMocks(mocks, callback) {
  const restore = [];

  for (const { model, method, implementation } of mocks) {
    const target = model ? prisma[model] : prisma;
    const original = target[method];
    target[method] = implementation;
    restore.push(() => {
      target[method] = original;
    });
  }

  try {
    return await callback();
  } finally {
    for (const restoreMethod of restore.reverse()) restoreMethod();
  }
}

function snapshots({ offset = 0, tag = 'AA-70' } = {}) {
  return {
    old_values: {
      tag,
      user: 'Ana',
      id_ubication: 10 + offset,
      id_department: 20 + offset,
      id_status: 30 + offset,
      id_device: 40 + offset,
      id_brand: 50 + offset,
      id_model: 60 + offset,
      id_condition: 70 + offset,
      id_administrative_area: 80 + offset,
      asset_classification_rule_id: 90 + offset,
      ip: '10.0.0.1',
      observation: 'Anterior',
    },
    new_values: {
      tag,
      user: 'Pedro',
      id_ubication: 11 + offset,
      id_department: 21 + offset,
      id_status: 31 + offset,
      id_device: 41 + offset,
      id_brand: 51 + offset,
      id_model: 61 + offset,
      id_condition: 71 + offset,
      id_administrative_area: 81 + offset,
      asset_classification_rule_id: 91 + offset,
      ip: '10.0.0.2',
      observation: 'Nueva',
    },
  };
}

function movementRows() {
  const first = snapshots();
  const second = snapshots({ offset: 1, tag: 'AA-71' });
  return [
    {
      id: 501,
      entity_type: 'BD_INVENTORY',
      entity_id: 70,
      action: 'UPDATE',
      ...first,
      source: 'inventory.update',
      created_at: new Date('2026-10-02T10:00:00.000Z'),
      previous_movement_at: new Date('2026-10-01T10:00:00.000Z'),
      actor_id: 42,
      actor_name: 'Ana Pérez',
    },
    {
      id: 502,
      entity_type: 'INVENTORY_DEVICES',
      entity_id: 71,
      action: 'CREATE',
      ...second,
      source: null,
      created_at: new Date('2026-10-03T10:00:00.000Z'),
      previous_movement_at: null,
      actor_id: null,
      actor_name: null,
    },
  ];
}

function makeHistoryHarness({ rows = movementRows(), total = 25, inScopeItem = null } = {}) {
  const calls = [];
  const batches = new Map([
    ['ubications', [
      { id: 10, name: 'Norte' }, { id: 11, name: 'Sur' },
      { id: 12, name: 'Este' }, { id: 13, name: 'Oeste' },
    ]],
    ['departments', [
      { id: 20, name: 'Finanzas' }, { id: 21, name: 'Informática' },
      { id: 22, name: 'Compras' }, { id: 23, name: 'Operaciones' },
    ]],
    ['status', [
      { id: 30, name: 'Activo' }, { id: 31, name: 'Reparación' },
      { id: 32, name: 'Baja' }, { id: 33, name: 'Activo' },
    ]],
    ['devices', [
      { id: 40, name: 'Equipo viejo' }, { id: 41, name: 'Equipo nuevo' },
      { id: 42, name: 'Monitor' }, { id: 43, name: 'Impresora' },
    ]],
    ['brands', [
      { id: 50, name: 'Marca vieja' }, { id: 51, name: 'Marca nueva' },
      { id: 52, name: 'Otra marca' }, { id: 53, name: 'Marca final' },
    ]],
    ['models', [
      { id: 60, name: 'Modelo viejo' }, { id: 61, name: 'Modelo nuevo' },
      { id: 62, name: 'Modelo extra' }, { id: 63, name: 'Modelo final' },
    ]],
    ['inventory_conditions', [
      { id: 70, name: 'Bueno' }, { id: 71, name: 'Regular' },
      { id: 72, name: 'Malo' }, { id: 73, name: 'Bueno' },
    ]],
    ['inventory_administrative_areas', [
      { id: 80, name: 'Tecnología anterior' }, { id: 81, name: 'Tecnología actual' },
      { id: 82, name: 'Patrimonio' }, { id: 83, name: 'Logística' },
    ]],
    ['inventory_asset_classification_rules', [
      { id: 90, classification: { code_new: '12040320', description: 'Equipo informático' }, asset_type: { code: 'TECHNOLOGY', name: 'Tecnología' }, extension: { code: 'DEVICES', name: 'Dispositivos' } },
      { id: 91, classification: { code_new: '12040321', description: 'Monitor' }, asset_type: { code: 'TECHNOLOGY', name: 'Tecnología' }, extension: { code: 'DEVICES', name: 'Dispositivos' } },
      { id: 92, classification: { code_new: '12040322', description: 'Impresora' }, asset_type: { code: 'TECHNOLOGY', name: 'Tecnología' }, extension: { code: 'DEVICES', name: 'Dispositivos' } },
      { id: 93, classification: { code_new: '12040323', description: 'Accesorio' }, asset_type: { code: 'TECHNOLOGY', name: 'Tecnología' }, extension: { code: 'DEVICES', name: 'Dispositivos' } },
    ]],
  ]);

  const tx = {
    $queryRaw: async (query) => {
      calls.push(['tx.$queryRaw', query]);
      return calls.filter(([name]) => name === 'tx.$queryRaw').length === 1
        ? [{ total: BigInt(total) }]
        : rows;
    },
  };

  const mocks = [
    {
      model: 'inventory_items',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['inventory_items.findUnique', query]);
        return inScopeItem;
      },
    },
    {
      model: 'inventory_items',
      method: 'findMany',
      implementation: async (query) => {
        calls.push(['inventory_items.findMany', query]);
        return [70, 71].map((id) => ({
          id,
          ubications: { name: id === 70 ? 'Sur' : 'Este' },
          departments: { name: id === 70 ? 'Informática' : 'Compras' },
          administrative_area: { name: 'Tecnología' },
          status: { name: 'Activo' },
          asset_classification_rule: {
            classification: { code_new: '12040320' },
            asset_type: { code: 'TECHNOLOGY' },
            extension: { code: 'DEVICES' },
          },
          device_details: {
            ip: '10.0.0.9',
            device: { name: 'Equipo actual' },
            brand: { name: 'Marca actual' },
            model: { name: 'Modelo actual' },
          },
        }));
      },
    },
    ...[...batches.keys()].map((model) => ({
      model,
      method: 'findMany',
      implementation: async (query) => {
        calls.push([`${model}.findMany`, query]);
        return batches.get(model);
      },
    })),
    {
      method: '$transaction',
      implementation: async (callback, options) => {
        calls.push(['prisma.$transaction', options]);
        return callback(tx);
      },
    },
  ];

  return { calls, run: (callback) => withPrismaMocks(mocks, callback) };
}

function technologyItem() {
  return {
    id: 70,
    asset_classification_rule: {
      asset_type: { code: 'TECHNOLOGY' },
      extension: { code: 'DEVICES' },
    },
  };
}

function propertyItem() {
  return {
    id: 70,
    asset_classification_rule: {
      asset_type: { code: 'PROPERTY' },
      extension: null,
    },
  };
}

test('conserva los exports getHistory y buildHistoryItem', async () => {
  const service = await import('../src/modules/inventory/services/inventory-history.service.js');
  assert.deepEqual(Object.keys(service), ['buildHistoryItem', 'getHistory']);
  assert.equal(typeof buildHistoryItem, 'function');
});

test('rechaza filtros inválidos antes de consultar el repositorio', async () => {
  const harness = makeHistoryHarness();
  const invalidQueries = [
    [{ action: 'MERGE' }, 'Acción inválida'],
    [{ inventoryId: '1.5' }, 'ID de inventario inválido'],
    [{ search: 'x'.repeat(201) }, 'El filtro de búsqueda excede el límite permitido'],
    [{ actor: 'x'.repeat(101) }, 'El filtro de búsqueda excede el límite permitido'],
    [{ from: 'fecha-no-válida' }, 'Fecha inicial inválida'],
    [{ from: '2026-10-20', to: '2026-10-01' }, 'La fecha inicial no puede ser mayor que la final'],
    [{ page: '-1' }, 'Página inválida'],
    [{ limit: '-1' }, 'Límite inválido'],
  ];

  await harness.run(async () => {
    for (const [query, message] of invalidQueries) {
      await assert.rejects(getHistory(query), { statusCode: 400, message });
    }
  });

  assert.deepEqual(harness.calls, []);
});

test('niega el ID puntual fuera de alcance antes de leer sus movimientos', async () => {
  const harness = makeHistoryHarness({ inScopeItem: propertyItem() });

  await harness.run(async () => {
    await assert.rejects(getHistory({ inventoryId: '70' }, { technologyOnly: true }), {
      statusCode: 403,
      code: 'INVENTORY_OUT_OF_SCOPE',
      message: 'Solo puedes administrar bienes tecnológicos',
    });
  });

  assert.deepEqual(harness.calls.map(([name]) => name), ['inventory_items.findUnique']);
});

test('hidrata por lotes, conserva el envelope paginado y proyecta IDs históricos', async () => {
  const harness = makeHistoryHarness({ inScopeItem: technologyItem() });
  let result;

  await harness.run(async () => {
    result = await getHistory({
      page: '2',
      limit: '10',
      inventoryId: '70',
      action: ' update ',
      search: ' AA-70 ',
      actor: ' Ana ',
      from: '2026-10-01',
      to: '2026-10-31',
    }, { technologyOnly: true });
  });

  assert.deepEqual(Object.keys(result), ['data', 'total', 'page', 'totalPages']);
  assert.equal(result.total, 25);
  assert.equal(result.page, 2);
  assert.equal(result.totalPages, 3);
  assert.equal(result.data.length, 2);

  const [first, second] = result.data;
  assert.equal(first.id, 501);
  assert.equal(first.inventory_id, 70);
  assert.equal(first.tag, 'AA-70');
  assert.equal(first.moved_by.name, 'Ana Pérez');
  assert.equal(first.previous_ubication, 'Norte');
  assert.equal(first.new_ubication, 'Sur');
  assert.equal(first.previous_classification_rule.classification.code_new, '12040320');
  assert.equal(first.new_classification_rule.classification.code_new, '12040321');
  assert.equal(first.time_in_previous_location_ms, 24 * 60 * 60 * 1000);
  assert.deepEqual(first.current_active, {
    ubication: 'Sur',
    department: 'Informática',
    administrative_area: 'Tecnología',
    status: 'Activo',
    classification: '12040320',
    asset_type: 'TECHNOLOGY',
    extension: 'DEVICES',
    technology: {
      device: 'Equipo actual',
      brand: 'Marca actual',
      model: 'Modelo actual',
      ip: '10.0.0.9',
    },
    device: 'Equipo actual',
    brand: 'Marca actual',
    model: 'Modelo actual',
  });
  assert.equal(second.inventory_id, 71);
  assert.equal(second.time_in_previous_location_ms, null);
  assert.equal(second.current_active.ubication, 'Este');

  const hydrationModels = [
    'ubications',
    'departments',
    'status',
    'devices',
    'brands',
    'models',
    'inventory_conditions',
    'inventory_administrative_areas',
    'inventory_asset_classification_rules',
  ];
  for (const model of hydrationModels) {
    assert.equal(harness.calls.filter(([name]) => name === `${model}.findMany`).length, 1, model);
  }
  assert.equal(harness.calls.filter(([name]) => name === 'inventory_items.findMany').length, 1);
  assert.deepEqual(
    harness.calls.find(([name]) => name === 'inventory_items.findMany')[1].where.id.in,
    [70, 71]
  );

  const transaction = harness.calls.find(([name]) => name === 'prisma.$transaction');
  assert.deepEqual(transaction[1], { isolationLevel: 'RepeatableRead' });
  const rawQueries = harness.calls.filter(([name]) => name === 'tx.$queryRaw').map(([, query]) => query);
  assert.equal(rawQueries.length, 2);
  assert.ok(rawQueries[0].values.includes('UPDATE'));
  assert.ok(rawQueries[0].values.includes(70));
  assert.ok(rawQueries[0].values.includes('%Ana%'));
  assert.ok(rawQueries[1].values.includes(10));
});
