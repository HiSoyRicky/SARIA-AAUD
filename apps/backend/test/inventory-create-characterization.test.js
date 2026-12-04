import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../src/config/prisma.js';
import { create } from '../src/modules/inventory/inventory.service.js';

test('conserva los exports públicos del servicio de inventario', async () => {
  const service = await import('../src/modules/inventory/inventory.service.js');
  assert.deepEqual(Object.keys(service), [
    'create',
    'getAdministrativeAreas',
    'getAll',
    'getClassificationRules',
    'getInventoryFilterOptions',
    'resolveInventoryPagination',
  ]);
});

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

function technologyRule(overrides = {}) {
  return {
    id: 60,
    device_id: 7,
    administrative_area_id: 50,
    asset_type_id: 3,
    extension_id: 1,
    active: true,
    is_default: false,
    classification: {
      id: 20,
      code_new: '12040320',
      description: 'Equipo informático',
      parent_id: null,
      level: 4,
      active: true,
      is_assignable: true,
    },
    asset_type: { id: 3, code: 'TECHNOLOGY', name: 'Tecnología', active: true },
    extension: { id: 1, code: 'DEVICES', name: 'Dispositivos', active: true },
    device: { id: 7, name: 'Computadora' },
    administrative_area: { id: 50, name: 'Tecnología' },
    ...overrides,
  };
}

function validTechnologyPayload(overrides = {}) {
  return {
    tag: 'AA-01',
    id_ubication: '3',
    id_department: '4',
    user: '  Ana  ',
    id_device: '7',
    id_brand: '8',
    id_model: '9',
    serie: '  SN-01  ',
    ip: ' 10.0.0.1 ',
    id_status: '1',
    transferdate: '2026-05-10',
    observation: '  Observación  ',
    description: '  Equipo de prueba  ',
    id_condition: '2',
    classification_rule_id: '60',
    ...overrides,
  };
}

function makeTechnologyRecord(inventoryData, technologyData, rule, realEstateData) {
  return {
    id: 99,
    ...inventoryData,
    status: { name: 'Activo' },
    condition: { name: 'Bueno' },
    ubications: { name: 'Sede central' },
    departments: { name: 'Administración' },
    administrative_area: rule?.administrative_area ?? null,
    asset_classification_rule: rule ?? null,
    device_details: technologyData
      ? {
          id: 101,
          item_id: 99,
          ...technologyData,
          device: { name: 'Computadora' },
          brand: { name: 'Marca' },
          model: { name: 'Modelo' },
        }
      : null,
    vehicle_details: null,
    real_estate_details: realEstateData || null,
    property_details: null,
  };
}

function makeTransactionHarness({ rule, calls = [], failAt = null }) {
  let inventoryData;
  let technologyData;
  let realEstateData;
  let record;
  const tx = {
    inventory_items: {
      create: async ({ data }) => {
        calls.push(['tx.inventory_items.create', data]);
        inventoryData = data;
        return { id: 99 };
      },
      findUnique: async (query) => {
        calls.push(['tx.inventory_items.findUnique', query]);
        record = makeTechnologyRecord(inventoryData, technologyData, rule, realEstateData);
        return record;
      },
    },
    inventory_item_devices: {
      create: async ({ data }) => {
        calls.push(['tx.inventory_item_devices.create', data]);
        technologyData = data;
      },
    },
    inventory_item_vehicles: {
      create: async ({ data }) => calls.push(['tx.inventory_item_vehicles.create', data]),
    },
    inventory_item_real_estate: {
      create: async ({ data }) => {
        calls.push(['tx.inventory_item_real_estate.create', data]);
        realEstateData = data;
      },
    },
    inventory_item_properties: {
      create: async ({ data }) => calls.push(['tx.inventory_item_properties.create', data]),
    },
    activity_logs: {
      create: async ({ data }) => {
        calls.push(['tx.activity_logs.create', data]);
        if (failAt === 'activity_logs.create') throw new Error('audit failed');
      },
    },
  };

  const mocks = [
    {
      model: 'inventory_asset_classification_rules',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['inventory_asset_classification_rules.findUnique', query]);
        return rule;
      },
    },
    {
      model: 'inventory_asset_classification_rules',
      method: 'findFirst',
      implementation: async (query) => {
        calls.push(['inventory_asset_classification_rules.findFirst', query]);
        return rule;
      },
    },
    {
      model: 'inventory_asset_classification_rules',
      method: 'findMany',
      implementation: async (query) => {
        calls.push(['inventory_asset_classification_rules.findMany', query]);
        return [];
      },
    },
    {
      model: 'inventory_asset_types',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['inventory_asset_types.findUnique', query]);
        return { id: query.where.id, code: 'TECHNOLOGY', active: true };
      },
    },
    {
      model: 'inventory_asset_extensions',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['inventory_asset_extensions.findUnique', query]);
        return { id: query.where.id, code: 'DEVICES', active: true };
      },
    },
    {
      model: 'devices',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['devices.findUnique', query]);
        return { id: query.where.id, name: 'Computadora' };
      },
    },
    {
      model: 'brands',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['brands.findUnique', query]);
        return { id: query.where.id, name: 'Marca' };
      },
    },
    {
      model: 'models',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['models.findUnique', query]);
        return { id: query.where.id, id_brand: 8, id_device: 7, name: 'Modelo' };
      },
    },
    {
      model: 'status',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['status.findUnique', query]);
        return { id: query.where.id, name: 'Activo' };
      },
    },
    {
      model: 'inventory_conditions',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['inventory_conditions.findUnique', query]);
        return { id: query.where.id, name: 'Bueno' };
      },
    },
    {
      model: 'inventory_administrative_areas',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['inventory_administrative_areas.findUnique', query]);
        return { id: query.where.id, name: 'Tecnología' };
      },
    },
    {
      model: 'ubications',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['ubications.findUnique', query]);
        return { id: query.where.id, name: 'Sede central' };
      },
    },
    {
      model: 'departments',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['departments.findUnique', query]);
        return { id: query.where.id, name: 'Administración' };
      },
    },
    {
      method: '$transaction',
      implementation: async (callback) => {
        calls.push(['prisma.$transaction']);
        if (failAt === 'transaction') throw { code: 'P2002' };
        return callback(tx);
      },
    },
  ];

  return {
    calls,
    run: (callback) => withPrismaMocks(mocks, callback),
  };
}

const allPermissionsUser = { id: 42, permissionsLoaded: true, permissions: ['*.*'] };

test('rechaza crear sin dispositivo ni regla antes de consultar referencias', async () => {
  const rule = technologyRule();
  const harness = makeTransactionHarness({ rule });

  await harness.run(async () => {
    await assert.rejects(create({}, allPermissionsUser), {
      statusCode: 400,
      message: 'Seleccione primero el tipo y la clasificación del bien',
    });
  });

  assert.deepEqual(harness.calls, []);
});

test('rechaza combinar un dispositivo con una regla genérica', async () => {
  const rule = technologyRule({ device_id: null });
  const harness = makeTransactionHarness({ rule });

  await harness.run(async () => {
    await assert.rejects(create(validTechnologyPayload(), allPermissionsUser), {
      statusCode: 400,
      message: 'La clasificación seleccionada no corresponde al bien elegido',
    });
  });

  assert.equal(
    harness.calls.some(([name]) => name === 'tx.inventory_items.create'),
    false
  );
});

test('permite el alta tecnológica sin regla específica cuando se informa tipo y extensión', async () => {
  const harness = makeTransactionHarness({ rule: null });
  let result;

  await harness.run(async () => {
    result = await create(
      validTechnologyPayload({
        classification_rule_id: undefined,
        asset_type_id: '3',
        extension_id: '1',
      }),
      allPermissionsUser
    );
  });

  const inventoryWrite = harness.calls.find(([name]) => name === 'tx.inventory_items.create')[1];
  assert.equal(inventoryWrite.asset_type_id, 3);
  assert.equal(inventoryWrite.extension_id, 1);
  assert.equal(inventoryWrite.asset_classification_rule_id, null);
  assert.equal(result.success, true);
});

test('caracteriza el alta tecnológica, sus normalizaciones, referencias y respuesta', async () => {
  const rule = technologyRule();
  const harness = makeTransactionHarness({ rule });
  let result;

  await harness.run(async () => {
    result = await create(validTechnologyPayload(), allPermissionsUser);
  });

  const inventoryWrite = harness.calls.find(([name]) => name === 'tx.inventory_items.create')[1];
  assert.equal(inventoryWrite.tag, 'AA-01');
  assert.equal(inventoryWrite.id_ubication, 3);
  assert.equal(inventoryWrite.id_department, 4);
  assert.equal(inventoryWrite.user, 'Ana');
  assert.equal(inventoryWrite.description, '  Equipo de prueba  ');
  assert.equal(inventoryWrite.id_status, 1);
  assert.equal(inventoryWrite.id_condition, 2);
  assert.equal(inventoryWrite.id_administrative_area, 50);
  assert.equal(inventoryWrite.asset_type_id, 3);
  assert.equal(inventoryWrite.extension_id, 1);
  assert.equal(inventoryWrite.asset_classification_rule_id, 60);
  assert.equal(inventoryWrite.created_by, 42);
  assert.ok(inventoryWrite.created_at instanceof Date);
  assert.ok(inventoryWrite.transferdate instanceof Date);
  assert.equal(inventoryWrite.transferdate.toISOString(), '2026-05-10T05:00:00.000Z');

  const technologyWrite = harness.calls.find(([name]) => name === 'tx.inventory_item_devices.create')[1];
  assert.deepEqual(technologyWrite, {
    id_device: 7,
    id_brand: 8,
    id_model: 9,
    serie: 'SN-01',
    ip: ' 10.0.0.1 ',
    item_id: 99,
  });
  assert.equal(harness.calls.filter(([name]) => name === 'tx.activity_logs.create').length, 1);

  assert.equal(result.success, true);
  assert.equal(result.message, 'Dispositivo creado exitosamente');
  assert.equal(result.inventory.id, 99);
  assert.equal(result.inventory.serie, 'SN-01');
  assert.equal(result.inventory.status_name, 'Activo');
  assert.equal(result.inventory.classification_rule.id, 60);
});

test('deniega bienes no tecnológicos al usuario limitado antes de consultar referencias', async () => {
  const rule = technologyRule({
    id: 61,
    device_id: null,
    asset_type_id: 4,
    extension_id: null,
    classification: { ...technologyRule().classification, code_new: '12050101' },
    asset_type: { id: 4, code: 'PROPERTY', name: 'Bienes patrimoniales', active: true },
    extension: null,
  });
  const harness = makeTransactionHarness({ rule });
  const payload = validTechnologyPayload({
    id_device: undefined,
    id_brand: undefined,
    id_model: undefined,
    serie: '',
    classification_rule_id: '61',
  });
  const limitedUser = { id: 42, permissionsLoaded: true, permissions: [] };

  await harness.run(async () => {
    await assert.rejects(create(payload, limitedUser), {
      statusCode: 403,
      code: 'INVENTORY_OUT_OF_SCOPE',
      message: 'Solo puedes dar de alta bienes tecnológicos',
    });
  });

  assert.deepEqual(harness.calls.map(([name]) => name), [
    'inventory_asset_classification_rules.findUnique',
  ]);
});

test('convierte la superficie de terreno a metros cuadrados y persiste la extensión inmobiliaria', async () => {
  const rule = technologyRule({
    id: 62,
    device_id: null,
    asset_type_id: 4,
    extension_id: null,
    classification: { ...technologyRule().classification, code_new: '12040101' },
    asset_type: { id: 4, code: 'PROPERTY', name: 'Bienes patrimoniales', active: true },
    extension: null,
  });
  const harness = makeTransactionHarness({ rule });
  const payload = validTechnologyPayload({
    id_device: undefined,
    id_brand: undefined,
    id_model: undefined,
    serie: '',
    classification_rule_id: '62',
    real_estate_area_m2: '1 ha + 250 m²',
    cadastral_number: '  F-123  ',
    real_estate_address: '  Finca norte  ',
    real_estate_location_geo: '  8.9,-79.5  ',
  });
  let result;

  await harness.run(async () => {
    result = await create(payload, allPermissionsUser);
  });

  const realEstateWrite = harness.calls.find(([name]) => name === 'tx.inventory_item_real_estate.create')[1];
  assert.deepEqual(realEstateWrite, {
    cadastral_number: 'F-123',
    address: 'Finca norte',
    area_m2: '10250.00',
    location_geo: '8.9,-79.5',
    item_id: 99,
  });
  assert.equal(harness.calls.some(([name]) => name === 'tx.inventory_item_properties.create'), false);
  assert.equal(result.inventory.real_estate_details.area_m2, '10250.00');
});

test('traduce conflicto de unicidad del repositorio a respuesta 409', async () => {
  const rule = technologyRule();
  const harness = makeTransactionHarness({ rule, failAt: 'transaction' });

  await harness.run(async () => {
    await assert.rejects(create(validTechnologyPayload(), allPermissionsUser), {
      statusCode: 409,
      message: 'Ya existe un dispositivo con ese tag o serie',
    });
  });
});
