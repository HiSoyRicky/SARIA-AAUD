import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../src/config/prisma.js';
import {
  buildDiff,
  buildFieldChange,
  inventoryRecordLabel,
} from '../src/modules/activity/activity.resolver.js';
import { buildDiffWithTables } from '../src/modules/activity/activity.resolver.diff.js';
import {
  buildResolutionTables,
  createResolutionTableLoader,
} from '../src/modules/activity/activity.resolver.tables.js';
import { buildRecordLabelWithTables } from '../src/modules/activity/activity.resolver.records.js';

test('buildFieldChange conserva placeholders y valores de create, update y delete', () => {
  assert.deepEqual(buildFieldChange({}, 'active', null, true, 'CREATE'), {
    field: 'Activo',
    from: '—',
    to: 'Sí',
  });
  assert.deepEqual(buildFieldChange({}, 'quantity', 2, 5, 'UPDATE'), {
    field: 'Cantidad',
    from: '2',
    to: '5',
  });
  assert.deepEqual(buildFieldChange({}, 'active', false, true, 'DELETE'), {
    field: 'Activo',
    from: 'No',
    to: '—',
  });
});

test('buildFieldChange conserva exclusiones y equivalencia entre null y ausente', () => {
  for (const key of ['id', 'client_ip', 'created_at', 'updated_at', 'ticket_number', 'creation_date', 'password']) {
    assert.equal(buildFieldChange({}, key, 'old', 'new', 'UPDATE'), null, key);
  }

  assert.equal(buildFieldChange({}, 'optional', null, undefined, 'UPDATE'), null);
  assert.equal(buildFieldChange({}, 'unchanged', 0, 0, 'UPDATE'), null);
});

test('buildFieldChange mantiene comparación y presentación de objetos y fechas', () => {
  assert.deepEqual(buildFieldChange({}, 'payload', { old: 1 }, { next: true }, 'UPDATE'), {
    field: 'payload',
    from: '{\n  "old": 1\n}',
    to: '{\n  "next": true\n}',
  });

  assert.deepEqual(
    buildFieldChange(
      {},
      'document_uploaded_at',
      new Date('2026-01-02T12:00:00.000Z'),
      new Date('2026-01-03T12:00:00.000Z'),
      'UPDATE'
    ),
    {
      field: 'Documento subido',
      from: '01/02/2026, 07:00:00 a. m.',
      to: '01/03/2026, 07:00:00 a. m.',
    }
  );
});

test('buildFieldChange resuelve IDs conocidos y conserva una etiqueta para referencias ausentes', () => {
  const tables = { id_status: { 3: 'Activo' } };

  assert.deepEqual(buildFieldChange(tables, 'id_status', 3, 99, 'UPDATE'), {
    field: 'Estado',
    from: 'Activo',
    to: 'ID:99',
  });
});

test('buildDiffWithTables conserva el orden de inventario y omite campos excluidos', () => {
  const tables = {
    id_status: { 1: 'Activo' },
    id_department: { 2: 'Finanzas' },
  };

  assert.deepEqual(
    buildDiffWithTables(
      tables,
      { id_department: 2, id_status: 1, tag: 'AA-1', password: 'old', client_ip: '10.0.0.1' },
      { id_department: 4, id_status: 9, tag: 'AA-2', password: 'new', client_ip: '10.0.0.2' },
      'UPDATE',
      'BD_INVENTORY'
    ),
    [
      { field: 'Etiqueta', from: 'AA-1', to: 'AA-2' },
      { field: 'Estado', from: 'Activo', to: 'ID:9' },
      { field: 'Departamento', from: 'Finanzas', to: 'ID:4' },
    ]
  );
});

test('buildDiff conserva arrays de permisos para create, update y delete', async () => {
  const tables = {
    id_role: { 7: 'Administrador' },
    id_permission: { 9: 'Inventario / Ver' },
  };
  const entry = { id_role: 7, id_permission: 9 };

  assert.deepEqual(buildDiffWithTables(tables, null, [entry], 'CREATE', 'ROLE_PERMISSIONS'), [
    {
      field: 'Permiso de rol 1',
      from: '—',
      to: 'Rol: Administrador\nPermiso: Inventario / Ver',
    },
  ]);
  assert.deepEqual(buildDiffWithTables(tables, [entry], null, 'DELETE', 'ROLE_PERMISSIONS'), [
    {
      field: 'Permiso de rol 1',
      from: 'Rol: Administrador\nPermiso: Inventario / Ver',
      to: '—',
    },
  ]);
  assert.deepEqual(buildDiffWithTables(tables, [entry], [entry], 'UPDATE', 'ROLE_PERMISSIONS'), [
    {
      field: 'Permiso de rol 1',
      from: 'Rol: Administrador\nPermiso: Inventario / Ver',
      to: 'Rol: Administrador\nPermiso: Inventario / Ver',
    },
  ]);
  assert.equal(await buildDiff(null, null, 'UPDATE', 'USERS'), null);
});

test('buildResolutionTables conserva aliases y etiquetas de catálogos con fixtures', () => {
  const tables = buildResolutionTables({
    statuses: [{ id: 1, name: 'Activo' }],
    departments: [{ id: 2, name: 'Finanzas' }],
    ubications: [{ id: 3, name: 'Sede central' }],
    users: [{ id: 4, nombre_completo: 'Ana Pérez' }],
    categories: [{ id: 5, name: 'Hardware' }],
    devices: [{ id: 6, name: 'Laptop' }],
    brands: [{ id: 7, name: 'Lenovo' }],
    models: [{ id: 8, name: 'X1' }],
    roles: [{ id: 9, name: 'Administradora' }],
    permissions: [{ id: 10, module: 'inventory', action: 'read' }],
    inventories: [{
      id: 11,
      tag: 'AA-11',
      serie: 'SN-11',
      user: 'Ana Pérez',
      description: 'Equipo de oficina',
      asset_classification_rule: {
        classification: { code_new: '1204', description: 'Bien tecnológico' },
        asset_type: { code: 'DEVICE', name: 'Tecnología' },
      },
      id_device: 6,
      id_brand: 7,
      id_model: 8,
      inventory_devices: {
        device: { name: 'Laptop' },
        brand: { name: 'Lenovo' },
        model: { name: 'X1' },
      },
    }],
    toners: [{ id: 12, color: 'BLACK', toner_model: 'HP', models: { name: 'M404' } }],
    incidents: [{ id: 13, ticket_number: '500', reporter_name: 'Ana Pérez', description: 'Atasco' }],
    classifications: [{ id: 14, code_new: '1204', description: 'Bien tecnológico' }],
    assetTypes: [{ id: 15, name: 'Tecnología' }],
    extensions: [{ id: 16, name: 'Dispositivos' }],
    administrativeAreas: [{ id: 17, name: 'Informática' }],
    conditions: [{ id: 18, name: 'Bueno' }],
    classificationRules: [{
      id: 19,
      device: { name: 'Laptop' },
      classification: { code_new: '1204', description: 'Bien tecnológico' },
    }],
    vehicleCatalog: [{
      id: 20,
      model_year: 2024,
      vehicle_type: 'SUV',
      brand: { name: 'Toyota' },
      model: { name: 'Hilux' },
    }],
  });

  assert.equal(tables.id_status[1], 'Activo');
  assert.equal(tables.department_id[2], 'Finanzas');
  assert.equal(tables.ubication_id[3], 'Sede central');
  assert.equal(tables.id_user[4], 'Ana Pérez');
  assert.equal(tables.id_permission[10], 'Inventario / Ver');
  assert.equal(
    tables.id_inventory[11],
    'AA-11 · Equipo de oficina · Serie SN-11 · Asignado a Ana Pérez · Bien tecnológico · Tecnología · Laptop · Lenovo · X1'
  );
  assert.equal(tables.id_toner[12], 'HP · BLACK · para M404');
  assert.equal(tables.id_incident[13], 'Ticket #500 · Ana Pérez · Atasco');
  assert.equal(tables.classification_id[14], '1204 · Bien tecnológico');
  assert.equal(tables.asset_classification_rule_id[19], 'Laptop · 1204 · Bien tecnológico');
  assert.equal(tables.vehicle_catalog_id[20], 'Toyota · Hilux · 2024 · SUV');
  assert.equal(tables.record.BD_INVENTORY, tables.id_inventory);
  assert.equal(tables.record.bd_inventory, tables.id_inventory);
  assert.equal(tables.record.TONER_MOVEMENTS, null);
});

test('buildRecordLabelWithTables mantiene snapshot histórico y exclusión por source nuevo', () => {
  const tables = {
    id_device: { 1: 'Laptop' },
    id_brand: { 2: 'Lenovo' },
    id_model: { 3: 'X1' },
    id_toner: { 9: 'HP · BLACK' },
    id_user: { 4: 'Ana Pérez' },
    id_department: { 5: 'Finanzas' },
    id_ubication: { 6: 'Sede central' },
    record: {
      BD_INVENTORY: { 44: 'Etiqueta histórica' },
    },
  };

  assert.equal(
    buildRecordLabelWithTables(
      tables,
      'BD_INVENTORY',
      44,
      { tag: 'AA-44', serie: 'SN-44', id_device: 1, id_brand: 2, id_model: 3 },
      { user: 'Ana Pérez' },
      'legacy'
    ),
    'AA-44 · Serie SN-44 · Asignado a Ana Pérez · Laptop · Lenovo · X1'
  );
  assert.equal(
    buildRecordLabelWithTables(tables, 'BD_INVENTORY', 44, { id_device: 1 }, null, 'inventory.update'),
    null
  );
  assert.equal(
    buildRecordLabelWithTables(tables, 'BD_INVENTORY', 44, { id_device: 1 }, null, 'legacy'),
    'Etiqueta histórica'
  );
  assert.equal(
    buildRecordLabelWithTables(
      tables,
      'INVENTORY_TRANSFER_REQUESTS',
      44,
      null,
      { inventory_id: 44 },
      'inventory_transfer_requests.approve'
    ),
    'Activo ID:44'
  );
  assert.equal(
    buildRecordLabelWithTables(
      tables,
      'TONER_MOVEMENTS',
      20,
      null,
      { id_toner: 9, movement_type: 'OUT', quantity: 2, previous_stock: 5, new_stock: 3, id_user: 4, id_department: 5, id_ubication: 6 },
      'toner.movement'
    ),
    'Tóner: HP · BLACK\nTipo: OUT\nCantidad: 2\nStock: 5 → 3\nUsuario: Ana Pérez\nDepartamento: Finanzas\nUbicación: Sede central'
  );
});

test('una carga fría concurrente comparte una promesa y las llamadas siguientes usan caché', async () => {
  let loadCalls = 0;
  let resolveLoad;
  const expected = { id_status: { 1: 'Activo' } };
  const pendingLoad = new Promise((resolve) => {
    resolveLoad = resolve;
  });
  const getTables = createResolutionTableLoader(() => {
    loadCalls += 1;
    return pendingLoad;
  });

  const concurrent = Array.from({ length: 12 }, () => getTables());
  assert.ok(concurrent.every((promise) => promise === concurrent[0]));
  await Promise.resolve();
  assert.equal(loadCalls, 1);

  resolveLoad(expected);
  const results = await Promise.all(concurrent);
  assert.ok(results.every((tables) => tables === expected));
  assert.equal(await getTables(), expected);
  assert.equal(loadCalls, 1);
});

test('el TTL comienza cuando finaliza correctamente la carga', async () => {
  let clock = 0;
  let loadCalls = 0;
  let resolveFirstLoad;
  const firstLoad = new Promise((resolve) => {
    resolveFirstLoad = resolve;
  });
  const getTables = createResolutionTableLoader(
    () => {
      loadCalls += 1;
      return loadCalls === 1 ? firstLoad : Promise.resolve({ generation: loadCalls });
    },
    { ttlMs: 60_000, now: () => clock }
  );

  const firstRequest = getTables();
  await Promise.resolve();
  clock = 1_000;
  resolveFirstLoad({ generation: 1 });
  const firstResult = await firstRequest;

  clock = 60_999;
  assert.equal(await getTables(), firstResult);
  assert.equal(loadCalls, 1);

  clock = 61_000;
  assert.deepEqual(await getTables(), { generation: 2 });
  assert.equal(loadCalls, 2);
});

test('limpia la promesa pendiente tras un rechazo y permite recuperar el servicio', async () => {
  let loadCalls = 0;
  let rejectFirstLoad;
  const firstLoad = new Promise((_resolve, reject) => {
    rejectFirstLoad = reject;
  });
  const getTables = createResolutionTableLoader(() => {
    loadCalls += 1;
    return loadCalls === 1 ? firstLoad : Promise.resolve({ generation: loadCalls });
  });

  const firstRequest = getTables();
  const concurrentRequest = getTables();
  assert.equal(firstRequest, concurrentRequest);
  await Promise.resolve();
  assert.equal(loadCalls, 1);

  rejectFirstLoad(new Error('catalogos no disponibles'));
  await assert.rejects(firstRequest, /catalogos no disponibles/);
  await assert.rejects(concurrentRequest, /catalogos no disponibles/);

  const recovered = await getTables();
  assert.deepEqual(recovered, { generation: 2 });
  assert.equal(await getTables(), recovered);
  assert.equal(loadCalls, 2);
});

test('getResolutionTables mantiene las veinte tablas y su caché con Prisma simulado', async () => {
  const tablesModule = await import(
    `../src/modules/activity/activity.resolver.tables.js?isolated=${Math.random()}`
  );
  const modelNames = [
    'status',
    'departments',
    'ubications',
    'users',
    'categories',
    'devices',
    'brands',
    'models',
    'roles',
    'permissions',
    'bd_inventory',
    'toners',
    'bd_incidents',
    'inventory_asset_classifications',
    'inventory_asset_types',
    'inventory_asset_extensions',
    'inventory_administrative_areas',
    'inventory_conditions',
    'inventory_asset_classification_rules',
    'inventory_vehicle_catalog',
  ];
  const calls = [];
  const delegates = modelNames.map((modelName) => {
    const delegate = prisma[modelName];
    const originalFindMany = delegate.findMany;
    delegate.findMany = async (query) => {
      calls.push({ modelName, query });
      return modelName === 'status' ? [{ id: 1, name: 'Activo' }] : [];
    };
    return { delegate, originalFindMany };
  });

  try {
    const [tables, concurrentTables] = await Promise.all([
      tablesModule.getResolutionTables(),
      tablesModule.getResolutionTables(),
    ]);
    assert.equal(concurrentTables, tables);
    assert.equal(await tablesModule.getResolutionTables(), tables);

    assert.deepEqual(buildDiffWithTables(tables, { id_status: 1 }, { id_status: 2 }, 'UPDATE', 'USERS'), [
      { field: 'Estado', from: 'Activo', to: 'ID:2' },
    ]);
    assert.equal(buildRecordLabelWithTables(
      tables,
      'USERS',
      42,
      { name: 'Antes' },
      { name: 'Después' },
      'users.update'
    ),
      'Después'
    );

    assert.equal(calls.length, 20);
    assert.deepEqual(
      calls.map(({ modelName }) => modelName).sort(),
      [...modelNames].sort()
    );
    assert.deepEqual(calls.find(({ modelName }) => modelName === 'status').query, {
      select: { id: true, name: true },
    });
  } finally {
    for (const { delegate, originalFindMany } of delegates) {
      delegate.findMany = originalFindMany;
    }
  }

  assert.equal(
    inventoryRecordLabel(
      { id_device: { 1: 'Laptop' }, id_brand: { 2: 'Lenovo' }, id_model: { 3: 'X1' } },
      { tag: 'AA-44', id_device: 1 },
      { serie: 'SN-44', user: 'Ana Pérez', id_brand: 2, id_model: 3 }
    ),
    'AA-44 · Serie SN-44 · Asignado a Ana Pérez · Laptop · Lenovo · X1'
  );
});
