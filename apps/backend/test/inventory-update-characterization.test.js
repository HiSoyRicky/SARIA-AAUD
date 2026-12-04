import assert from 'node:assert/strict';
import test from 'node:test';
import { prisma } from '../src/config/prisma.js';
import { update } from '../src/modules/inventory/services/inventory-update.service.js';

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

function technologyItem(overrides = {}) {
  return {
    id: 71,
    tag: 'AA-71',
    id_ubication: 10,
    id_department: 20,
    user: 'Ana',
    description: 'Equipo original',
    id_status: 30,
    id_condition: 40,
    id_administrative_area: 50,
    transferdate: null,
    observation: 'Observación original',
    asset_classification_rule_id: 60,
    asset_classification_rule: {
      id: 60,
      device_id: 7,
      administrative_area_id: 50,
      asset_type: { code: 'TECHNOLOGY' },
      extension: { code: 'DEVICES' },
      classification: { code_new: '12040320' },
    },
    device_details: {
      id_device: 7,
      id_brand: 8,
      id_model: 9,
      serie: 'SN-71',
      ip: '10.0.0.71',
    },
    vehicle_details: null,
    property_details: null,
    real_estate_details: null,
    ...overrides,
  };
}

function makeTransaction({ current, updated = current, failAt = null, calls = [] }) {
  let reads = 0;
  const tx = {
    $queryRaw: async (strings, ...values) => {
      calls.push(['tx.lock', strings.join('?'), values]);
    },
    inventory_items: {
      findUnique: async (query) => {
        calls.push(['tx.inventory_items.findUnique', query]);
        reads += 1;
        return reads === 1 ? current : updated;
      },
      update: async (query) => {
        calls.push(['tx.inventory_items.update', query]);
        if (failAt === 'inventory_items.update') throw { code: 'P2002' };
      },
    },
    inventory_item_devices: {
      upsert: async (query) => calls.push(['tx.inventory_item_devices.upsert', query]),
      deleteMany: async (query) => calls.push(['tx.inventory_item_devices.deleteMany', query]),
    },
    inventory_item_vehicles: {
      upsert: async (query) => calls.push(['tx.inventory_item_vehicles.upsert', query]),
    },
    inventory_item_real_estate: {
      upsert: async (query) => calls.push(['tx.inventory_item_real_estate.upsert', query]),
    },
    inventory_item_properties: {
      upsert: async (query) => calls.push(['tx.inventory_item_properties.upsert', query]),
    },
    activity_logs: {
      create: async (query) => {
        calls.push(['tx.activity_logs.create', query]);
        if (failAt === 'activity_logs.create') throw new Error('audit failed');
      },
    },
  };
  return tx;
}

function serviceHarness({ existing, user, tx, calls = [], extraMocks = [] }) {
  const mocks = [
    {
      model: 'inventory_items',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['global.inventory_items.findUnique', query]);
        return existing;
      },
    },
    {
      model: 'status',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['global.status.findUnique', query]);
        return { id: query.where.id, name: 'Activo' };
      },
    },
    {
      model: 'ubications',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['global.ubications.findUnique', query]);
        return { id: query.where.id, name: 'Sede' };
      },
    },
    {
      model: 'departments',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['global.departments.findUnique', query]);
        return { id: query.where.id, name: 'Finanzas' };
      },
    },
    {
      model: 'models',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['global.models.findUnique', query]);
        return { id: query.where.id, id_brand: 8, id_device: 7 };
      },
    },
    {
      method: '$transaction',
      implementation: async (callback) => {
        calls.push(['global.$transaction']);
        return callback(tx);
      },
    },
    ...extraMocks,
  ];

  return {
    run: (callback) => withPrismaMocks(mocks, callback),
    user: user || { id: 42, permissionsLoaded: true, permissions: ['*.*'] },
    calls,
  };
}

test('conserva el único export público update', async () => {
  const service = await import('../src/modules/inventory/services/inventory-update.service.js');
  assert.deepEqual(Object.keys(service), ['update']);
});

test('rechaza IDs inválidos antes de consultar el inventario', async () => {
  const calls = [];
  const harness = serviceHarness({ existing: null, tx: {}, calls });

  await harness.run(async () => {
    await assert.rejects(update('71.5', {}, harness.user), {
      statusCode: 400,
      message: 'ID inválido',
    });
  });

  assert.deepEqual(calls, []);
});

test('devuelve 404 para un bien inexistente sin iniciar una transacción', async () => {
  const calls = [];
  const harness = serviceHarness({ existing: null, tx: {}, calls });

  await harness.run(async () => {
    await assert.rejects(update(71, {}, harness.user), {
      statusCode: 404,
      message: 'Equipo no encontrado',
    });
  });

  assert.deepEqual(calls.map(([name]) => name), ['global.inventory_items.findUnique']);
});

test('rechaza alcance y permisos de campo antes de consultar relaciones o escribir', async () => {
  const property = technologyItem({
    asset_classification_rule: {
      id: 61,
      device_id: null,
      asset_type: { code: 'PROPERTY' },
      extension: null,
      classification: { code_new: '12050101' },
    },
    asset_classification_rule_id: 61,
    device_details: null,
  });
  const scopeCalls = [];
  const scopeHarness = serviceHarness({
    existing: property,
    tx: {},
    user: { id: 42, permissionsLoaded: true, permissions: [] },
    calls: scopeCalls,
  });

  await scopeHarness.run(async () => {
    await assert.rejects(update(71, { description: 'Cambio' }, scopeHarness.user), {
      statusCode: 403,
      code: 'INVENTORY_OUT_OF_SCOPE',
    });
  });

  assert.deepEqual(scopeCalls.map(([name]) => name), ['global.inventory_items.findUnique']);

  const permissionCalls = [];
  const permissionHarness = serviceHarness({
    existing: technologyItem(),
    tx: {},
    user: { id: 42, permissionsLoaded: true, permissions: ['inventory.read'] },
    calls: permissionCalls,
  });

  await permissionHarness.run(async () => {
    await assert.rejects(update(71, { id_ubication: 12 }, permissionHarness.user), {
      statusCode: 403,
      code: 'INVENTORY_FIELDS_NOT_ALLOWED',
      message: 'No tienes permiso para modificar: Ubicación',
    });
  });

  assert.deepEqual(permissionCalls.map(([name]) => name), ['global.inventory_items.findUnique']);
});

test('rechaza una actualización tecnológica incompleta sin ejecutar escrituras', async () => {
  const calls = [];
  const current = technologyItem();
  const harness = serviceHarness({
    existing: current,
    tx: makeTransaction({ current, calls }),
    calls,
  });

  await harness.run(async () => {
    await assert.rejects(update(71, { serie: '   ' }, harness.user), {
      statusCode: 400,
      message: 'El campo serie es obligatorio',
    });
  });

  assert.deepEqual(calls.map(([name]) => name), ['global.inventory_items.findUnique']);
});

test('actualiza campos tecnológicos parciales sin perder omitidos y normaliza textos vacíos', async () => {
  const calls = [];
  const current = technologyItem();
  const updated = technologyItem({
    observation: 'Actualizado',
    device_details: { ...current.device_details, ip: null },
  });
  const tx = makeTransaction({ current, updated, calls });
  const harness = serviceHarness({ existing: current, updated, tx, calls });

  let result;
  await harness.run(async () => {
    result = await update(71, { ip: '  ', observation: 'Actualizado' }, harness.user);
  });

  assert.deepEqual(calls.map(([name]) => name), [
    'global.inventory_items.findUnique',
    'global.models.findUnique',
    'global.status.findUnique',
    'global.ubications.findUnique',
    'global.departments.findUnique',
    'global.$transaction',
    'tx.lock',
    'tx.inventory_items.findUnique',
    'tx.inventory_items.update',
    'tx.inventory_item_devices.upsert',
    'tx.inventory_items.findUnique',
    'tx.activity_logs.create',
  ]);

  const inventoryWrite = calls.find(([name]) => name === 'tx.inventory_items.update')[1];
  assert.deepEqual(inventoryWrite, {
    where: { id: 71 },
    data: { observation: 'Actualizado', updated_by: 42 },
  });
  const technologyWrite = calls.find(([name]) => name === 'tx.inventory_item_devices.upsert')[1];
  assert.deepEqual(technologyWrite, {
    where: { item_id: 71 },
    create: { id_device: 7, id_brand: 8, id_model: 9, serie: 'SN-71', ip: null, item_id: 71 },
    update: { id_device: 7, id_brand: 8, id_model: 9, serie: 'SN-71', ip: null },
  });
  const audit = calls.find(([name]) => name === 'tx.activity_logs.create')[1].data;
  assert.equal(audit.action, 'UPDATE');
  assert.equal(audit.source, 'inventory.update');
  assert.equal(audit.user_id, 42);
  assert.equal(audit.old_values.tag, 'AA-71');
  assert.equal(audit.old_values.observation, 'Observación original');
  assert.equal(audit.old_values.id_device, 7);
  assert.equal(audit.old_values.id_brand, 8);
  assert.equal(audit.old_values.id_model, 9);
  assert.equal(audit.old_values.ip, '10.0.0.71');
  assert.equal(audit.new_values.tag, 'AA-71');
  assert.equal(audit.new_values.observation, 'Actualizado');
  assert.equal(audit.new_values.id_device, 7);
  assert.equal(audit.new_values.id_brand, 8);
  assert.equal(audit.new_values.id_model, 9);
  assert.equal(audit.new_values.ip, null);
  assert.equal(result.success, true);
  assert.equal(result.inventory.id, 71);
  assert.equal(result.inventory.observation, 'Actualizado');
});

test('actualiza ubicación, departamento, estado, responsable y fecha con los valores parseados', async () => {
  const current = technologyItem();
  const transferdate = new Date('2026-11-15T05:00:00.000Z');
  const updated = technologyItem({
    id_ubication: 11,
    id_department: 22,
    id_status: 31,
    user: 'Pedro',
    transferdate,
  });
  const calls = [];
  const tx = makeTransaction({ current, updated, calls });
  const harness = serviceHarness({ existing: current, updated, tx, calls });

  await harness.run(async () => {
    await update(71, {
      id_ubication: 11,
      id_department: 22,
      id_status: 31,
      user: '  Pedro  ',
      transferdate: '2026-11-15',
    }, harness.user);
  });

  const write = calls.find(([name]) => name === 'tx.inventory_items.update')[1];
  assert.deepEqual({ ...write, data: { ...write.data, transferdate: undefined } }, {
    where: { id: 71 },
    data: {
      id_ubication: 11,
      id_department: 22,
      id_status: 31,
      user: 'Pedro',
      updated_by: 42,
      transferdate: undefined,
    },
  });
  assert.ok(write.data.transferdate instanceof Date);
  assert.equal(write.data.transferdate.toISOString(), transferdate.toISOString());
  assert.equal(calls.filter(([name]) => name === 'global.status.findUnique').length, 2);
  assert.equal(calls.filter(([name]) => name === 'global.ubications.findUnique').length, 2);
  assert.equal(calls.filter(([name]) => name === 'global.departments.findUnique').length, 2);
});

test('al pasar a descartado limpia ubicación y departamento cuando las columnas aceptan null', async () => {
  const current = technologyItem();
  const updated = technologyItem({
    id_status: 99,
    id_ubication: null,
    id_department: null,
  });
  const calls = [];
  const tx = makeTransaction({ current, updated, calls });
  const harness = serviceHarness({
    existing: current,
    updated,
    tx,
    calls,
    extraMocks: [
      {
        model: 'status',
        method: 'findUnique',
        implementation: async (query) => {
          calls.push(['global.status.findUnique', query]);
          return {
            id: query.where.id,
            name: query.where.id === 99 ? 'Descartado' : 'Activo',
          };
        },
      },
      {
        method: '$queryRawUnsafe',
        implementation: async (query) => {
          calls.push(['global.$queryRawUnsafe', query]);
          return [{ all_nullable: true }];
        },
      },
    ],
  });

  await harness.run(async () => {
    await update(71, { id_status: 99 }, harness.user);
  });

  const write = calls.find(([name]) => name === 'tx.inventory_items.update')[1];
  assert.deepEqual(write, {
    where: { id: 71 },
    data: {
      updated_by: 42,
      id_ubication: null,
      id_department: null,
      id_status: 99,
    },
  });
  assert.equal(calls.filter(([name]) => name === 'global.status.findUnique').length, 2);
  assert.equal(calls.filter(([name]) => name === 'global.$queryRawUnsafe').length, 1);
  assert.ok(!calls.some(([name]) => name === 'global.ubications.findUnique'));
  assert.ok(!calls.some(([name]) => name === 'global.departments.findUnique'));
});

test('el cambio de dispositivo resuelve su regla y prioriza el área administrativa de esa regla', async () => {
  const current = technologyItem();
  const nextRule = {
    id: 100,
    device_id: 5,
    asset_type_id: 2,
    extension_id: 3,
    administrative_area_id: 99,
    active: true,
    classification: { active: true, is_assignable: true, code_new: '12040321' },
    asset_type: { active: true, code: 'TECHNOLOGY' },
    extension: { active: true, code: 'DEVICES' },
  };
  const updated = technologyItem({
    asset_classification_rule_id: 100,
    id_administrative_area: 99,
    asset_classification_rule: nextRule,
    device_details: {
      id_device: 5,
      id_brand: 6,
      id_model: 15,
      serie: 'SN-5',
      ip: '10.0.0.71',
    },
  });
  const calls = [];
  const tx = makeTransaction({ current, updated, calls });
  const harness = serviceHarness({
    existing: current,
    updated,
    tx,
    calls,
    extraMocks: [
      {
        model: 'devices',
        method: 'findUnique',
        implementation: async (query) => {
          calls.push(['global.devices.findUnique', query]);
          return { id: query.where.id };
        },
      },
      {
        model: 'brands',
        method: 'findUnique',
        implementation: async (query) => {
          calls.push(['global.brands.findUnique', query]);
          return { id: query.where.id };
        },
      },
      {
        model: 'models',
        method: 'findUnique',
        implementation: async (query) => {
          calls.push(['global.models.findUnique', query]);
          return { id: query.where.id, id_brand: 6, id_device: 5 };
        },
      },
      {
        model: 'inventory_asset_classification_rules',
        method: 'findMany',
        implementation: async (query) => {
          calls.push(['global.inventory_asset_classification_rules.findMany', query]);
          return [nextRule];
        },
      },
    ],
  });

  await harness.run(async () => {
    await update(71, {
      id_device: 5,
      id_brand: 6,
      id_model: 15,
      serie: 'SN-5',
    }, harness.user);
  });

  const ruleLookup = calls.find(([name]) => name === 'global.inventory_asset_classification_rules.findMany')[1];
  assert.equal(ruleLookup.where.device_id, 5);
  const inventoryWrite = calls.find(([name]) => name === 'tx.inventory_items.update')[1];
  assert.deepEqual(inventoryWrite, {
    where: { id: 71 },
    data: {
      updated_by: 42,
      asset_classification_rule_id: 100,
      id_administrative_area: 99,
    },
  });
  const technologyWrite = calls.find(([name]) => name === 'tx.inventory_item_devices.upsert')[1];
  assert.deepEqual(technologyWrite.update, {
    id_device: 5,
    id_brand: 6,
    id_model: 15,
    serie: 'SN-5',
    ip: '10.0.0.71',
  });
});

test('una regla explícita actualiza clasificación, extensión y área sin cambiar el dispositivo', async () => {
  const current = technologyItem();
  const selectedRule = {
    id: 101,
    device_id: 7,
    asset_type_id: 2,
    extension_id: 3,
    administrative_area_id: 99,
    active: true,
    classification: { active: true, is_assignable: true, code_new: '12040321' },
    asset_type: { active: true, code: 'TECHNOLOGY' },
    extension: { active: true, code: 'DEVICES' },
  };
  const updated = technologyItem({
    asset_classification_rule_id: 101,
    asset_type_id: 2,
    extension_id: 3,
    id_administrative_area: 99,
    asset_classification_rule: selectedRule,
  });
  const calls = [];
  const tx = makeTransaction({ current, updated, calls });
  const harness = serviceHarness({
    existing: current,
    updated,
    tx,
    calls,
    extraMocks: [{
      model: 'inventory_asset_classification_rules',
      method: 'findUnique',
      implementation: async (query) => {
        calls.push(['global.inventory_asset_classification_rules.findUnique', query]);
        return selectedRule;
      },
    }],
  });

  await harness.run(async () => {
    await update(71, { classification_rule_id: 101 }, harness.user);
  });

  const write = calls.find(([name]) => name === 'tx.inventory_items.update')[1];
  assert.deepEqual(write, {
    where: { id: 71 },
    data: {
      updated_by: 42,
      asset_classification_rule_id: 101,
      asset_type_id: 2,
      extension_id: 3,
      id_administrative_area: 99,
    },
  });
  assert.equal(calls.filter(([name]) => name === 'global.inventory_asset_classification_rules.findUnique').length, 1);
  assert.equal(calls.filter(([name]) => name === 'global.inventory_asset_classification_rules.findFirst').length, 0);
  const technologyWrite = calls.find(([name]) => name === 'tx.inventory_item_devices.upsert')[1];
  assert.equal(technologyWrite.update.id_device, 7);
});

test('prepara datos vehiculares conservando valores omitidos y convirtiendo vacío en null', async () => {
  const current = technologyItem({
    asset_classification_rule_id: 81,
    asset_classification_rule: {
      id: 81,
      device_id: null,
      asset_type: { code: 'VEHICLE' },
      extension: { code: 'VEHICLES' },
      classification: { code_new: '12040302' },
    },
    device_details: null,
    vehicle_details: {
      make: 'Ford',
      model: 'Ranger',
      model_year: 2020,
      plate: 'AA-71',
      engine: 'M-71',
      chassis: 'C-71',
      vehicle_type: 'PICKUP',
      fuel_type: 'DIESEL',
      mileage: 120,
    },
  });
  const updated = technologyItem({
    ...current,
    vehicle_details: { ...current.vehicle_details, plate: null, mileage: null },
  });
  const calls = [];
  const tx = makeTransaction({ current, updated, calls });
  const harness = serviceHarness({ existing: current, updated, tx, calls });

  await harness.run(async () => {
    await update(71, { vehicle_plate: '   ', vehicle_mileage: '' }, harness.user);
  });

  const vehicleWrite = calls.find(([name]) => name === 'tx.inventory_item_vehicles.upsert')[1];
  const expected = {
    make: 'Ford',
    model: 'Ranger',
    model_year: 2020,
    plate: null,
    engine: 'M-71',
    chassis: 'C-71',
    vehicle_type: 'PICKUP',
    fuel_type: 'DIESEL',
    mileage: null,
  };
  assert.deepEqual(vehicleWrite, {
    where: { item_id: 71 },
    create: { ...expected, item_id: 71 },
    update: expected,
  });
  assert.deepEqual(
    calls.find(([name]) => name === 'tx.inventory_items.update')[1],
    { where: { id: 71 }, data: { updated_by: 42 } }
  );
  assert.ok(!calls.some(([name]) => name === 'tx.inventory_item_devices.deleteMany'));
});

test('prepara los datos de terrenos preservando omitidos y normalizando dirección vacía', async () => {
  const current = technologyItem({
    asset_classification_rule_id: 82,
    asset_classification_rule: {
      id: 82,
      device_id: null,
      asset_type: { code: 'PROPERTY' },
      extension: null,
      classification: { code_new: '12040101' },
    },
    device_details: null,
    real_estate_details: {
      cadastral_number: 'CAT-71',
      address: 'Dirección original',
      area_m2: '100.00',
      location_geo: '8.9,-79.5',
    },
  });
  const updated = technologyItem({
    ...current,
    real_estate_details: {
      ...current.real_estate_details,
      address: null,
      area_m2: '120.50',
    },
  });
  const calls = [];
  const tx = makeTransaction({ current, updated, calls });
  const harness = serviceHarness({ existing: current, updated, tx, calls });

  await harness.run(async () => {
    await update(71, { real_estate_address: '', real_estate_area_m2: '120.50' }, harness.user);
  });

  const write = calls.find(([name]) => name === 'tx.inventory_item_real_estate.upsert')[1];
  const expected = {
    cadastral_number: 'CAT-71',
    address: null,
    area_m2: '120.50',
    location_geo: '8.9,-79.5',
  };
  assert.deepEqual(write, {
    where: { item_id: 71 },
    create: { ...expected, item_id: 71 },
    update: expected,
  });
});

test('prepara propiedad preservando dimensiones omitidas y normalizando material vacío', async () => {
  const current = technologyItem({
    asset_classification_rule_id: 83,
    asset_classification_rule: {
      id: 83,
      device_id: null,
      asset_type: { code: 'PROPERTY' },
      extension: { code: 'PROPERTIES' },
      classification: { code_new: '12060101' },
    },
    device_details: null,
    property_details: { material: 'Madera', dimensions: '1 x 2 m' },
  });
  const updated = technologyItem({
    ...current,
    property_details: { material: null, dimensions: '1 x 2 m' },
  });
  const calls = [];
  const tx = makeTransaction({ current, updated, calls });
  const harness = serviceHarness({ existing: current, updated, tx, calls });

  await harness.run(async () => {
    await update(71, { property_material: '', property_dimensions: undefined }, harness.user);
  });

  const write = calls.find(([name]) => name === 'tx.inventory_item_properties.upsert')[1];
  assert.deepEqual(write, {
    where: { item_id: 71 },
    create: { material: null, dimensions: '1 x 2 m', item_id: 71 },
    update: { material: null, dimensions: '1 x 2 m' },
  });
});

test('rechaza área territorial inválida antes de iniciar la transacción', async () => {
  const current = technologyItem({
    asset_classification_rule: {
      id: 82,
      device_id: null,
      asset_type: { code: 'PROPERTY' },
      extension: null,
      classification: { code_new: '12040101' },
    },
    device_details: null,
    real_estate_details: { area_m2: '100.00' },
  });
  const calls = [];
  const harness = serviceHarness({
    existing: current,
    tx: makeTransaction({ current, calls }),
    calls,
  });

  await harness.run(async () => {
    await assert.rejects(update(71, { real_estate_area_m2: '12.345' }, harness.user), {
      statusCode: 400,
      message: 'El área del terreno debe ser un número positivo con hasta 2 decimales',
    });
  });

  assert.ok(!calls.some(([name]) => name === 'global.$transaction'));
  assert.ok(!calls.some(([name]) => name.startsWith('tx.')));
});

test('traduce unicidad del repositorio y no continúa con extensiones ni auditoría', async () => {
  const current = technologyItem();
  const calls = [];
  const tx = makeTransaction({ current, failAt: 'inventory_items.update', calls });
  const harness = serviceHarness({ existing: current, tx, calls });

  await harness.run(async () => {
    await assert.rejects(update(71, { observation: 'duplicado' }, harness.user), {
      statusCode: 409,
      message: 'Ya existe un dispositivo con ese tag o serie',
    });
  });

  assert.deepEqual(calls.map(([name]) => name).slice(-3), [
    'tx.lock',
    'tx.inventory_items.findUnique',
    'tx.inventory_items.update',
  ]);
  assert.ok(!calls.some(([name]) => name === 'tx.activity_logs.create'));
});
