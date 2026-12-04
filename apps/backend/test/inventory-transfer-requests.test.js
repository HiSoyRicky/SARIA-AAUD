import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPreviewInventory,
  createPendingTransferRequest,
} from '../src/modules/inventoryTransferRequests/inventoryTransferRequests.service.js';

const baseInventory = {
  id: 7,
  tag: 'AAUD-007',
  serie: 'S/S',
  user: 'Responsable',
  id_device: 2,
  id_brand: 3,
  id_model: 4,
  ip: null,
  id_status: 5,
  status: { name: 'BUEN ESTADO' },
  ubications: { name: 'Origen' },
  departments: { name: 'Departamento' },
  administrative_area: { id: 1, name: 'TECNOLOGÍA' },
  id_administrative_area: 1,
  device_details: null,
};

test('construye preview general sin extensión tecnológica', () => {
  const snapshot = { ubication_destino_id: 9, ubication_destino_name: 'Destino' };
  const originalSnapshot = structuredClone(snapshot);
  const preview = buildPreviewInventory(
    { snapshot },
    baseInventory
  );

  assert.equal(preview.tag, 'AAUD-007');
  assert.equal(preview.ubication_name, 'Destino');
  assert.equal(preview.extension, null);
  assert.equal(preview.device_name, null);
  assert.deepEqual(snapshot, originalSnapshot);
});

test('mantiene la identidad real del bien aunque el snapshot incluya valores falsos', () => {
  const item = {
    ...baseInventory,
    tag: 'AAUD-007',
    device_details: {
      id: 11,
      serie: 'SERIE-REAL',
      ip: '192.0.2.7',
      device: { id: 20, name: 'Laptop' },
      brand: { id: 30, name: 'Dell' },
      model: { id: 40, name: 'Latitude' },
    },
  };

  const preview = buildPreviewInventory(
    {
      snapshot: {
        tag: 'MARBETE-FALSO',
        serie: 'SERIE-FALSA',
        ip: '203.0.113.7',
        ubication_destino_id: 9,
        ubication_destino_name: 'Destino validado',
      },
    },
    item
  );

  assert.equal(preview.tag, 'AAUD-007');
  assert.equal(preview.serie, 'SERIE-REAL');
  assert.equal(preview.ip, '192.0.2.7');
  assert.equal(preview.ubication_name, 'Destino validado');
});

test('conserva clasificación y tecnología opcional en preview', () => {
  const preview = buildPreviewInventory(
    { snapshot: {} },
    {
      ...baseInventory,
      asset_classification_rule: {
        id: 4,
        active: true,
        is_default: true,
        classification: { id: 8, code_new: '12040320', description: 'Equipo informático' },
        asset_type: { id: 9, code: 'TECHNOLOGY', name: 'Tecnología' },
        extension: { id: 10, code: 'DEVICES', name: 'Dispositivos' },
      },
      device_details: {
        id: 11,
        item_id: 7,
        id_device: 20,
        id_brand: 30,
        id_model: 40,
        ip: '10.0.0.7',
        device: { id: 20, name: 'Laptop' },
        brand: { id: 30, name: 'Dell' },
        model: { id: 40, name: 'Latitude' },
      },
    }
  );

  assert.equal(preview.classification.code_new, '12040320');
  assert.equal(preview.asset_type.code, 'TECHNOLOGY');
  assert.equal(preview.extension.type, 'DEVICES');
  assert.equal(preview.device_name, 'Laptop');
  assert.equal(preview.ip, '10.0.0.7');
});

test('persiste nombres de destino canónicos y datos de identidad del inventario', async () => {
  const item = {
    ...baseInventory,
    id_ubication: 1,
    id_department: 2,
    id_administrative_area: 1,
    tag: 'AAUD-007',
    device_details: { serie: 'SERIE-REAL', ip: '192.0.2.7' },
  };
  let createdData;
  const tx = {
    $queryRaw: async () => [],
    inventory_items: { findUnique: async () => item },
    inventory_transfer_requests: {
      findFirst: async () => null,
      create: async ({ data }) => {
        createdData = data;
        return { id: 12, ...data };
      },
    },
    ubications: {
      findUnique: async ({ where }) => ({ id: where.id, name: 'Sede verificada' }),
    },
    departments: {
      findUnique: async ({ where }) => ({ id: where.id, name: 'Operaciones', id_ubication: 9 }),
    },
    inventory_administrative_areas: {
      findUnique: async ({ where }) => ({ id: where.id, name: 'Área verificada' }),
    },
  };

  const result = await createPendingTransferRequest({
    db: { $transaction: (callback) => callback(tx) },
    itemId: item.id,
    requesterId: 3,
    scope: { technologyOnly: false },
    snapshot: {
      tag: 'MARBETE-FALSO',
      serie: 'SERIE-FALSA',
      ip: '203.0.113.7',
      ubication_destino_id: 9,
      ubication_destino_name: 'INFORMATICA falsa',
      department_destino_id: 10,
      department_destino_name: 'INFORMATICA falsa',
      administrative_area_destino_id: null,
      administrative_area_destino_name: 'Área falsa',
      userRecibe: 'QA Receiver',
    },
  });

  assert.equal(result.snapshot.tag, 'AAUD-007');
  assert.equal(result.snapshot.serie, 'SERIE-REAL');
  assert.equal(result.snapshot.ip, '192.0.2.7');
  assert.equal(result.snapshot.ubication_destino_name, 'Sede verificada');
  assert.equal(result.snapshot.department_destino_name, 'Operaciones');
  assert.equal(result.snapshot.administrative_area_destino_id, 1);
  assert.equal(result.snapshot.administrative_area_destino_name, 'Área verificada');
  assert.equal(createdData.snapshot.department_destino_name, 'Operaciones');
});

test('rechaza una combinación de ubicación y departamento incompatible', async () => {
  let requestCreated = false;
  const tx = {
    $queryRaw: async () => [],
    inventory_items: {
      findUnique: async () => ({ ...baseInventory, id_ubication: 1, id_department: 2 }),
    },
    inventory_transfer_requests: {
      findFirst: async () => null,
      create: async () => { requestCreated = true; },
    },
    ubications: {
      findUnique: async ({ where }) => ({ id: where.id, name: 'Sede' }),
    },
    departments: {
      findUnique: async ({ where }) => ({ id: where.id, name: 'Departamento', id_ubication: 1 }),
    },
    inventory_administrative_areas: { findUnique: async () => null },
  };

  await assert.rejects(
    createPendingTransferRequest({
      db: { $transaction: (callback) => callback(tx) },
      itemId: baseInventory.id,
      requesterId: 3,
      scope: { technologyOnly: false },
      snapshot: { ubication_destino_id: 9, department_destino_id: 10 },
    }),
    {
      statusCode: 400,
      message: 'El departamento destino no pertenece a la ubicación seleccionada',
    }
  );

  assert.equal(requestCreated, false);
});

test('transfiere el área administradora de forma independiente del tenedor', () => {
  const preview = buildPreviewInventory(
    {
      snapshot: {
        administrative_area_destino_id: 2,
        administrative_area_destino_name: 'BIENES PATRIMONIALES',
        userRecibe: 'Pedro Pérez',
      },
    },
    baseInventory
  );

  assert.equal(preview.id_administrative_area, 2);
  assert.equal(preview.user, 'Pedro Pérez');
  assert.equal(preview.administrative_area_name, 'BIENES PATRIMONIALES');
});
