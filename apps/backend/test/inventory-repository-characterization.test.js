import assert from 'node:assert/strict';
import test from 'node:test';
import * as repository from '../src/modules/inventory/inventory.repository.js';
import { prisma } from '../src/config/prisma.js';
import { TECHNOLOGY_SCOPE_WHERE } from '../src/modules/inventory/constants/inventory.constants.js';
import { TECHNOLOGY_SCOPE_WHERE as serviceTechnologyScopeWhere } from '../src/modules/inventory/services/inventory-scope.service.js';
import { getAll as getInventory } from '../src/modules/inventory/inventory.service.js';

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

test('mantiene disponibles las 44 exportaciones públicas del repositorio', () => {
  assert.deepEqual(Object.keys(repository).sort(), [
    'areInventoryLocationFieldsNullable',
    'buildInventoryMovementFilters',
    'buildInventoryMovementPageQuery',
    'buildInventorySearchWhere',
    'collectInventoryAssetTypeIds',
    'createWithTechnology',
    'findActiveAssetClassificationRules',
    'findAdministrativeAreaById',
    'findAdministrativeAreas',
    'findAdministrativeAreasByIds',
    'findAssetClassificationRuleById',
    'findAssetClassificationRulesByIds',
    'findAssetExtensionById',
    'findAssetTypeById',
    'findAssetsForClassificationPreview',
    'findAll',
    'findBrandById',
    'findBrandsByIds',
    'findById',
    'findConditionById',
    'findConditionsByIds',
    'findCurrentInventoryByIds',
    'findDepartmentById',
    'findDepartmentsByIds',
    'findDeviceById',
    'findDevicesByIds',
    'findInventoryFilterOptions',
    'findInventoryMovementLogs',
    'findInventoryStats',
    'findItemsForClassificationSync',
    'findModelsByIds',
    'findModelById',
    'findPage',
    'findStatusById',
    'findStatusesByIds',
    'findUbicationById',
    'findUbicationsByIds',
    'findVehicleCatalogById',
    'getInventoryMovementPageMetadata',
    'getInventoryPage',
    'includeRelations',
    'sortInventoryRows',
    'updateWithTechnology',
    'withTransaction',
  ].sort());
});

test('combina búsqueda, filtros y alcance tecnológico sin cambiar las ramas relacionales', () => {
  const where = repository.buildInventorySearchWhere(
    'AA-_%',
    {
      tag: 'AA',
      serie: 'SN',
      department: 'Finanzas',
      brand: 'Toyota',
      asset_type: 'Terreno o inmueble',
    },
    { technologyOnly: true }
  );

  assert.equal(where.AND[1].tag.contains, 'AA');
  assert.equal(where.AND[2].device_details.is.serie.contains, 'SN');
  assert.ok(where.AND[3].OR.some((condition) => condition.device_details));
  assert.equal(where.AND[4].departments.is.name.equals, 'Finanzas');
  assert.equal(where.AND.at(-1), TECHNOLOGY_SCOPE_WHERE);
  assert.ok(where.AND[0].OR.some((condition) =>
    condition.vehicle_details?.is?.OR?.some((field) => field.plate?.contains === 'AA-_%')));
  assert.ok(where.AND[0].OR.some((condition) =>
    condition.real_estate_details?.is?.OR?.some((field) => field.cadastral_number)));
  const assetTypeFilter = where.AND.find((condition) => condition.OR?.some((branch) =>
    branch.asset_classification_rule?.is?.asset_type?.is?.name?.equals === 'Terreno o inmueble'));
  assert.ok(assetTypeFilter);
  assert.ok(assetTypeFilter.OR.some((branch) => branch.real_estate_details?.isNot === null));
});

test('el servicio conserva la exportación compatible del alcance tecnológico', () => {
  assert.equal(serviceTechnologyScopeWhere, TECHNOLOGY_SCOPE_WHERE);
});

test('findAll conserva argumentos Prisma y devuelve el orden local por marbete', async () => {
  const rows = [
    { id: 3, tag: 'AA-10' },
    { id: 2, tag: 'AA-2' },
    { id: 1, tag: 'AA-1' },
  ];
  const calls = [];

  await withPrismaMocks([{
    model: 'inventory_items',
    method: 'findMany',
    implementation: async (query) => {
      calls.push(query);
      return rows;
    },
  }], async () => {
    const result = await repository.findAll('AA', { status: 'Activo' }, { technologyOnly: true });

    assert.deepEqual(result.map((row) => row.id), [1, 2, 3]);
  });

  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].where, repository.buildInventorySearchWhere(
    'AA', { status: 'Activo' }, { technologyOnly: true }
  ));
  assert.equal(calls[0].include, repository.includeRelations);
  assert.deepEqual(calls[0].orderBy, [
    { tag: 'asc' },
    { asset_type: { name: 'asc' } },
    { asset_classification_rule: { asset_type: { name: 'asc' } } },
    { ubications: { name: 'asc' } },
    { departments: { name: 'asc' } },
    { administrative_area: { name: 'asc' } },
    { user: 'asc' },
    { device_details: { device: { name: 'asc' } } },
    { device_details: { brand: { name: 'asc' } } },
    { device_details: { model: { name: 'asc' } } },
    { device_details: { serie: 'asc' } },
    { description: 'asc' },
    { status: { name: 'asc' } },
    { id: 'asc' },
  ]);
});

test('findInventoryFilterOptions preserva facetas en cascada, consultas y respuesta', async () => {
  const calls = [];
  const responses = {
    inventory_items: [
      [{ id_ubication: 10 }],
      [{ id_department: 20 }],
      [{ id_administrative_area: 30 }],
      [{ id_status: 50 }],
      [{ user: 'Zoé' }, { user: null }, { user: 'Ana' }],
      [
        { asset_type_id: 1, asset_classification_rule: { asset_type_id: 2 } },
        { asset_type_id: 1, asset_classification_rule: null },
      ],
      [
        { asset_classification_rule: { classification: { description: 'Clasificación B' } } },
        { asset_classification_rule: { classification: { description: 'Clasificación A' } } },
      ],
    ],
    inventory_item_devices: [
      [{ id_device: 40 }],
      [{ id_brand: 41 }],
      [{ id_model: 42 }],
    ],
    inventory_item_vehicles: [
      [{ make: 'Ford' }, { make: null }, { make: 'Toyota' }],
      [{ model: 'Corolla' }, { model: null }],
    ],
    ubications: [[{ id: 10, name: 'Sede' }]],
    departments: [[{ id: 20, name: 'Finanzas', id_ubication: 10 }]],
    inventory_administrative_areas: [[{ id: 30, name: 'Regional' }]],
    devices: [[{ id: 40, name: 'Laptop' }]],
    brands: [[{ id: 41, name: 'Lenovo' }]],
    models: [[{ id: 42, name: 'T14' }]],
    status: [[{ id: 50, name: 'Activo' }]],
    inventory_asset_types: [[{ id: 1, name: 'Equipo' }, { id: 2, name: 'Mobiliario' }]],
  };
  const mocks = Object.entries(responses).map(([model, queue]) => ({
    model,
    method: 'findMany',
    implementation: async (query) => {
      calls.push({ model, query });
      assert.ok(queue.length, `consulta inesperada a ${model}`);
      return queue.shift();
    },
  }));

  let result;
  await withPrismaMocks(mocks, async () => {
    result = await repository.findInventoryFilterOptions(
      { tag: 'AA-1', ubication: 'Sede', department: 'Finanzas', status: 'Activo' },
      { technologyOnly: true }
    );
  });

  assert.equal(calls.length, 20);
  assert.deepEqual(calls.map(({ model }) => model), [
    'inventory_items', 'inventory_items', 'inventory_items',
    'inventory_item_devices', 'inventory_item_devices', 'inventory_item_devices',
    'inventory_item_vehicles', 'inventory_item_vehicles',
    'inventory_items', 'inventory_items', 'inventory_items',
    'ubications', 'departments', 'inventory_administrative_areas', 'devices',
    'brands', 'models', 'status', 'inventory_asset_types', 'inventory_items',
  ]);
  assert.deepEqual(calls[0].query.where.AND[1], { id_ubication: { not: null } });
  assert.ok(calls[0].query.where.AND[0].AND.some((condition) => condition.departments));
  assert.ok(!calls[0].query.where.AND[0].AND.some((condition) => condition.ubications));
  assert.deepEqual(calls[0].query.distinct, ['id_ubication']);
  assert.deepEqual(calls[0].query.select, { id_ubication: true });
  assert.deepEqual(calls[11].query, {
    where: { id: { in: [10] } },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
  });
  assert.deepEqual(calls[18].query.where.id.in, [2, 1]);
  assert.deepEqual(result, {
    ubications: [{ id: 10, name: 'Sede' }],
    departments: [{ id: 20, name: 'Finanzas', id_ubication: 10 }],
    administrative_areas: [{ id: 30, name: 'Regional' }],
    devices: [{ id: 40, name: 'Laptop' }],
    brands: [{ id: 41, name: 'Lenovo' }],
    models: [{ id: 42, name: 'T14' }],
    vehicle_brands: [{ name: 'Ford' }, { name: 'Toyota' }],
    vehicle_models: [{ name: 'Corolla' }],
    statuses: [{ id: 50, name: 'Activo' }],
    asset_types: ['Clasificación A', 'Clasificación B', 'Equipo', 'Mobiliario'],
    users: ['Ana', 'Zoé'],
  });
  for (const queue of Object.values(responses)) assert.equal(queue.length, 0);
});

test('findInventoryStats conserva filtros y agrupa marbetes y series normalizados', async () => {
  const rows = [
    {
      id: 1,
      tag: '００１２',
      device_details: { serie: 'SÉRIE X', device: { name: 'Laptop' }, brand: null, model: null },
      asset_type: { name: 'Tecnología' },
      status: { name: 'Activo' },
      ubications: { name: 'Sede A' },
      departments: { name: 'Informática' },
    },
    {
      id: 2,
      tag: ' 0012 ',
      device_details: { serie: 'SERIE X', device: { name: 'Laptop' }, brand: null, model: null },
      asset_type: null,
      status: { name: 'PARA DESCARTE' },
      ubications: { name: 'Sede A' },
      departments: null,
    },
    {
      id: 3,
      tag: '0009',
      device_details: { serie: 'S/S' },
      asset_classification_rule: { asset_type: { name: 'Mobiliario' } },
      status: { name: 'MAL ESTADO' },
      ubications: { name: 'Sede B' },
    },
    {
      id: 4,
      tag: 'A-4',
      device_details: null,
      status: { name: 'DESCARTADO' },
      ubications: null,
    },
  ];
  const calls = [];

  await withPrismaMocks([{
    model: 'inventory_items',
    method: 'findMany',
    implementation: async (query) => {
      calls.push(query);
      return rows;
    },
  }], async () => {
    const stats = await repository.findInventoryStats({
      search: '0012',
      filters: { status: 'Activo' },
      scope: { technologyOnly: true },
    });

    assert.equal(stats.total, 4);
    assert.equal(stats.active, 1);
    assert.equal(stats.warning, 2);
    assert.equal(stats.locations, 2);
    assert.deepEqual(stats.duplicateTags.map(({ value, count }) => ({ value, count })), [
      { value: '0012', count: 2 },
    ]);
    assert.deepEqual(stats.duplicateSeries.map(({ value, count }) => ({ value, count })), [
      { value: 'SÉRIE X', count: 2 },
    ]);
    assert.equal(stats.duplicateTags[0].items[1].assetType, 'Sin clasificar');
    assert.equal(stats.duplicateSeries[0].items[0].device, 'Laptop');
  });

  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].where, repository.buildInventorySearchWhere(
    '0012', { status: 'Activo' }, { technologyOnly: true }
  ));
  assert.deepEqual(Object.keys(calls[0].select), [
    'id', 'tag', 'device_details', 'asset_type', 'asset_classification_rule',
    'status', 'ubications', 'departments',
  ]);
});

test('getAll paginado conserva stats y cuenta sus lecturas completas', async () => {
  const rows = [
    {
      id: 1,
      tag: '００１２',
      user: 'Ana',
      description: 'Laptop',
      device_details: {
        serie: 'SÉRIE X',
        device: { name: 'Laptop' },
        brand: { name: 'Dell' },
        model: { name: 'X1' },
      },
      asset_type: { name: 'Tecnología' },
      asset_classification_rule: null,
      status: { name: 'Activo' },
      ubications: { name: 'Sede A' },
      departments: { name: 'Informática' },
    },
    {
      id: 2,
      tag: ' 0012 ',
      user: null,
      description: 'Mesa',
      device_details: {
        serie: 'SERIE X',
        device: { name: 'Mesa' },
        brand: { name: 'Acme' },
        model: { name: 'M1' },
      },
      asset_type: null,
      asset_classification_rule: { asset_type: { name: 'Mobiliario' } },
      status: { name: 'PARA DESCARTE' },
      ubications: { name: 'Sede A' },
      departments: null,
    },
    {
      id: 3,
      tag: '0009',
      user: null,
      description: 'Monitor',
      device_details: { serie: 'S/S' },
      asset_type: { name: 'Tecnología' },
      asset_classification_rule: null,
      status: { name: 'MAL ESTADO' },
      ubications: { name: 'Sede B' },
      departments: { name: 'Finanzas' },
    },
    {
      id: 4,
      tag: 'A-4',
      user: null,
      description: 'Descartado',
      device_details: null,
      asset_type: null,
      asset_classification_rule: null,
      status: { name: 'DESCARTADO' },
      ubications: null,
      departments: null,
    },
  ];
  const calls = [];
  const transactionClient = {
    inventory_items: {
      findMany: async (query) => {
        calls.push({ client: 'transaction', query });
        return [...rows];
      },
    },
  };
  const mockCalls = [
    {
      method: '$transaction',
      implementation: async (callback) => callback(transactionClient),
    },
    {
      model: 'inventory_items',
      method: 'findMany',
      implementation: async (query) => {
        calls.push({ client: 'global', query });
        return [...rows];
      },
    },
  ];
  let result;

  await withPrismaMocks(mockCalls, async () => {
    result = await getInventory({ page: '1', limit: '2' });
  });

  assert.deepEqual(Object.keys(result), [
    'data', 'page', 'limit', 'offset', 'total', 'totalPages', 'stats',
  ]);
  assert.equal(result.page, 1);
  assert.equal(result.limit, 2);
  assert.equal(result.offset, 0);
  assert.equal(result.total, 4);
  assert.equal(result.totalPages, 2);
  assert.equal(result.data.length, 2);
  assert.deepEqual(result.data.map(({ id }) => id), repository.getInventoryPage([...rows], 0, 2).map(({ id }) => id));
  assert.deepEqual(result.stats, {
    total: 4,
    active: 1,
    warning: 2,
    locations: 2,
    duplicateTags: [{
      value: '0012',
      items: [
        {
          id: 1,
          tag: '００１２',
          serie: 'SÉRIE X',
          device: 'Laptop',
          brand: 'Dell',
          model: 'X1',
          assetType: 'Tecnología',
          location: 'Sede A',
          department: 'Informática',
        },
        {
          id: 2,
          tag: ' 0012 ',
          serie: 'SERIE X',
          device: 'Mesa',
          brand: 'Acme',
          model: 'M1',
          assetType: 'Mobiliario',
          location: 'Sede A',
          department: null,
        },
      ],
      count: 2,
    }],
    duplicateSeries: [{
      value: 'SÉRIE X',
      items: [
        {
          id: 1,
          tag: '００１２',
          serie: 'SÉRIE X',
          device: 'Laptop',
          brand: 'Dell',
          model: 'X1',
          assetType: 'Tecnología',
          location: 'Sede A',
          department: 'Informática',
        },
        {
          id: 2,
          tag: ' 0012 ',
          serie: 'SERIE X',
          device: 'Mesa',
          brand: 'Acme',
          model: 'M1',
          assetType: 'Mobiliario',
          location: 'Sede A',
          department: null,
        },
      ],
      count: 2,
    }],
  });

  assert.equal(calls.length, 2);
  assert.equal(calls.filter(({ query }) => !query.where?.AND?.some((condition) => condition.id?.in)).length, 1);
});

test('findPage usa el cliente recibido, conserva transacción y devuelve páginas vacías', async () => {
  const calls = [];
  let transactionCalls = 0;
  const db = {
    inventory_items: {
      findMany: async (query) => {
        calls.push(query);
        return [];
      },
    },
  };
  const client = {
    $transaction: async (callback) => {
      transactionCalls += 1;
      return callback(db);
    },
  };

  const result = await repository.findPage(
    { search: 'AA', filters: { status: 'Activo' }, scope: { technologyOnly: true }, skip: 20, take: 10 },
    client
  );

  assert.deepEqual(result, {
    data: [],
    total: 0,
    stats: {
      total: 0,
      active: 0,
      warning: 0,
      locations: 0,
      duplicateTags: [],
      duplicateSeries: [],
    },
  });
  assert.equal(transactionCalls, 1);
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0].where, repository.buildInventorySearchWhere(
    'AA', { status: 'Activo' }, { technologyOnly: true }
  ));
  assert.ok(calls[0].select.asset_classification_rule);
  assert.equal(calls[0].include, undefined);
  assert.deepEqual(calls[1].where.AND[1], { id: { in: [] } });
});

test('findItemsForClassificationSync propaga el cliente y sus filtros sin usar Prisma global', async () => {
  const calls = [];
  const result = [{ id: 10, device_details: { id_device: 4 } }];
  const db = {
    inventory_items: {
      findMany: async (query) => {
        calls.push(query);
        return result;
      },
    },
  };

  assert.equal(await repository.findItemsForClassificationSync({}, db), result);
  assert.deepEqual(calls[0], {
    where: {},
    include: { device_details: true },
    orderBy: { id: 'asc' },
  });
  assert.equal(await repository.findItemsForClassificationSync({ deviceIds: [4, 7] }, db), result);
  assert.deepEqual(calls[1].where, { device_details: { is: { id_device: { in: [4, 7] } } } });
  assert.equal(
    await repository.findItemsForClassificationSync(
      {
        deviceIds: [],
        ruleIds: [12],
        genericScopes: [{ assetTypeId: 3, extensionId: 2, administrativeAreaId: 8 }],
      },
      db
    ),
    result
  );
  assert.deepEqual(calls[2].where, {
    OR: [
      { asset_classification_rule_id: { in: [12] } },
      { asset_type_id: 3, extension_id: 2 },
    ],
  });
});

test('findInventoryMovementLogs conserva conteo, página, RepeatableRead y mapeo del actor', async () => {
  const rawQueries = [];
  let transactionOptions;
  const tx = {
    $queryRaw: async (query) => {
      rawQueries.push(query);
      if (rawQueries.length === 1) return [{ total: '2' }];
      return [
        { id: 20, actor_id: 8, actor_name: 'Ana Pérez', action: 'UPDATE' },
        { id: 19, actor_id: null, actor_name: null, action: 'CREATE' },
      ];
    },
  };

  await withPrismaMocks([{
    method: '$transaction',
    implementation: async (callback, options) => {
      transactionOptions = options;
      return callback(tx);
    },
  }], async () => {
    const result = await repository.findInventoryMovementLogs({
      inventoryId: 17,
      action: 'UPDATE',
      from: new Date('2026-10-01T00:00:00.000Z'),
      to: new Date('2026-10-31T23:59:59.999Z'),
      actor: 'Ana%',
      search: 'AA_%',
      page: 9,
      limit: 10,
      technologyOnly: true,
    });

    assert.equal(result.total, 2);
    assert.equal(result.page, 1);
    assert.equal(result.totalPages, 1);
    assert.deepEqual(result.data.map((row) => row.user), [
      { id: 8, nombre_completo: 'Ana Pérez' },
      null,
    ]);
  });

  assert.deepEqual(transactionOptions, { isolationLevel: 'RepeatableRead' });
  assert.equal(rawQueries.length, 2);
  assert.match(rawQueries[0].sql, /COUNT\(\*\)::bigint/);
  assert.match(rawQueries[0].sql, /legacy_inventory_map/);
  assert.ok(rawQueries[0].values.includes(17));
  assert.ok(rawQueries[0].values.includes('UPDATE'));
  assert.ok(rawQueries[0].values.includes('%Ana\\%%'));
  assert.ok(rawQueries[0].values.includes('%AA\\_\\%%'));
  assert.match(rawQueries[1].sql, /LEAD\(al\.created_at\)/);
  assert.match(rawQueries[1].sql, /ORDER BY created_at DESC, id DESC/);
  assert.equal(rawQueries[1].values.at(-2), 10);
  assert.equal(rawQueries[1].values.at(-1), 0);
});

test('createWithTechnology persiste extensiones y auditoría en una sola transacción', async () => {
  const operations = [];
  const created = { id: 71, tag: '000071', description: 'Bien' };
  const tx = {
    inventory_items: {
      create: async (query) => {
        operations.push(['inventory_items.create', query]);
        return { id: created.id };
      },
      findUnique: async (query) => {
        operations.push(['inventory_items.findUnique', query]);
        return created;
      },
    },
    inventory_item_devices: { create: async (query) => operations.push(['devices.create', query]) },
    inventory_item_vehicles: { create: async (query) => operations.push(['vehicles.create', query]) },
    inventory_item_real_estate: { create: async (query) => operations.push(['real_estate.create', query]) },
    inventory_item_properties: { create: async (query) => operations.push(['properties.create', query]) },
    activity_logs: {
      create: async (query) => {
        operations.push(['activity_logs.create', query]);
        return { id: 90 };
      },
    },
  };
  let transactionCalls = 0;

  await withPrismaMocks([{
    method: '$transaction',
    implementation: async (callback) => {
      transactionCalls += 1;
      return callback(tx);
    },
  }], async () => {
    const result = await repository.createWithTechnology({
      inventoryData: { tag: '000071', description: 'Bien' },
      technologyData: { id_device: 1, id_brand: 2, id_model: 3, ip: '10.0.0.1' },
      vehicleData: { plate: 'AA-1' },
      realEstateData: { cadastral_number: 'C-1' },
      propertyData: { area_m2: 10 },
      userId: 5,
    });

    assert.equal(result, created);
  });

  assert.equal(transactionCalls, 1);
  assert.deepEqual(operations.map(([name]) => name), [
    'inventory_items.create',
    'devices.create',
    'vehicles.create',
    'real_estate.create',
    'properties.create',
    'inventory_items.findUnique',
    'activity_logs.create',
  ]);
  assert.deepEqual(operations[0][1], { data: { tag: '000071', description: 'Bien' } });
  assert.deepEqual(operations[1][1].data, {
    id_device: 1, id_brand: 2, id_model: 3, ip: '10.0.0.1', item_id: 71,
  });
  assert.equal(operations[5][1].where.id, 71);
  assert.equal(operations[5][1].include, repository.includeRelations);
  assert.equal(operations[6][1].data.entity_id, 71);
  assert.equal(operations[6][1].data.action, 'CREATE');
  assert.equal(operations[6][1].data.source, 'inventory.create');
  assert.equal(operations[6][1].data.user_id, 5);
});

test('updateWithTechnology bloquea, actualiza extensiones y audita dentro de la transacción', async () => {
  const operations = [];
  const current = {
    id: 71,
    tag: 'AA-1',
    device_details: { id_device: 1, id_brand: 2, id_model: 3, ip: '10.0.0.1' },
  };
  const updated = {
    id: 71,
    tag: 'AA-2',
    device_details: { id_device: 4, id_brand: 5, id_model: 6, ip: '10.0.0.2' },
  };
  let reads = 0;
  const tx = {
    $queryRaw: async (strings, ...values) => {
      operations.push(['lock', strings.join('?'), values]);
    },
    inventory_items: {
      findUnique: async (query) => {
        operations.push(['inventory_items.findUnique', query]);
        reads += 1;
        return reads === 1 ? current : updated;
      },
      update: async (query) => operations.push(['inventory_items.update', query]),
    },
    inventory_item_devices: {
      upsert: async (query) => operations.push(['devices.upsert', query]),
      deleteMany: async (query) => operations.push(['devices.deleteMany', query]),
    },
    inventory_item_vehicles: { upsert: async (query) => operations.push(['vehicles.upsert', query]) },
    inventory_item_real_estate: { upsert: async (query) => operations.push(['real_estate.upsert', query]) },
    inventory_item_properties: { upsert: async (query) => operations.push(['properties.upsert', query]) },
    activity_logs: { create: async (query) => operations.push(['activity_logs.create', query]) },
  };

  await withPrismaMocks([{
    method: '$transaction',
    implementation: async (callback) => callback(tx),
  }], async () => {
    const result = await repository.updateWithTechnology({
      id: '71',
      inventoryData: { tag: 'AA-2', updated_by: 999 },
      technologyData: { id_device: 4, id_brand: 5, id_model: 6, ip: '10.0.0.2' },
      vehicleData: { plate: 'AA-2' },
      realEstateData: { cadastral_number: 'C-2' },
      propertyData: { area_m2: 20 },
      expectedInventory: current,
      userId: 8,
    });

    assert.equal(result, updated);
  });

  assert.deepEqual(operations.map(([name]) => name), [
    'lock',
    'inventory_items.findUnique',
    'inventory_items.update',
    'devices.upsert',
    'vehicles.upsert',
    'real_estate.upsert',
    'properties.upsert',
    'inventory_items.findUnique',
    'activity_logs.create',
  ]);
  assert.match(operations[0][1], /FOR UPDATE/);
  assert.deepEqual(operations[0][2], [71]);
  assert.deepEqual(operations[2][1], {
    where: { id: 71 },
    data: { tag: 'AA-2', updated_by: 8 },
  });
  assert.deepEqual(operations[3][1], {
    where: { item_id: 71 },
    create: { id_device: 4, id_brand: 5, id_model: 6, ip: '10.0.0.2', item_id: 71 },
    update: { id_device: 4, id_brand: 5, id_model: 6, ip: '10.0.0.2' },
  });
  assert.equal(operations[8][1].data.action, 'UPDATE');
  assert.equal(operations[8][1].data.source, 'inventory.update');
});

test('updateWithTechnology propaga conflicto concurrente y no escribe extensiones', async () => {
  const current = { id: 71, tag: 'actual' };
  const staleExpected = { id: 71, tag: 'anterior' };
  const operations = [];
  const tx = {
    $queryRaw: async () => operations.push('lock'),
    inventory_items: {
      findUnique: async () => current,
      update: async () => operations.push('update'),
    },
  };

  await withPrismaMocks([{
    method: '$transaction',
    implementation: async (callback) => callback(tx),
  }], async () => {
    await assert.rejects(
      repository.updateWithTechnology({
        id: 71,
        inventoryData: { tag: 'nuevo' },
        expectedInventory: staleExpected,
      }),
      { statusCode: 409, code: 'INVENTORY_CONCURRENT_UPDATE' }
    );
  });

  assert.deepEqual(operations, ['lock']);
});

// Mantener al final: el resultado de la lectura de information_schema queda en caché por proceso.
test('areInventoryLocationFieldsNullable conserva consulta legacy y cachea la introspección', async () => {
  const queries = [];

  await withPrismaMocks([{
    method: '$queryRawUnsafe',
    implementation: async (query) => {
      queries.push(query);
      return [{ all_nullable: true }];
    },
  }], async () => {
    assert.equal(await repository.areInventoryLocationFieldsNullable(), true);
    assert.equal(await repository.areInventoryLocationFieldsNullable(), true);
  });

  assert.equal(queries.length, 1);
  assert.match(queries[0], /information_schema\.columns/);
  assert.match(queries[0], /table_name = 'bd_inventory'/);
  assert.match(queries[0], /'id_ubication', 'id_department'/);
});
