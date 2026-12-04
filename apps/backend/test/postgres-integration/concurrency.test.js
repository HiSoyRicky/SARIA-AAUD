import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { validateDisposableDatabaseUrl } from '../../scripts/postgres-integration-safety.js';

const configuredDatabaseUrl = process.env.AAUD_TEST_DATABASE_URL;
if (configuredDatabaseUrl) {
  validateDisposableDatabaseUrl(configuredDatabaseUrl);
  if (
    process.env.DATABASE_URL !== configuredDatabaseUrl ||
    process.env.NODE_ENV !== 'test' ||
    process.env.AAUD_POSTGRES_INTEGRATION_PRELOAD !== '1' ||
    process.env.MAIL_HOST !== '127.0.0.1' ||
    process.env.MAIL_PORT !== '1' ||
    Buffer.byteLength(process.env.JWT_SECRET || '') < 32
  ) {
    throw new Error('Ejecuta estas pruebas con test:postgres; requiere preload y SMTP local aislado.');
  }
}

const integrationTestOptions = {
  skip: configuredDatabaseUrl ? false : 'Define AAUD_TEST_DATABASE_URL para usar PostgreSQL desechable.',
  timeout: 120_000,
};

test('concurrencia real de API, transferencias, almacén y auditoría en PostgreSQL desechable', integrationTestOptions, async (t) => {
  const databaseUrl = configuredDatabaseUrl;
  const fixture = {
    roleIds: [],
    userIds: [],
    permissionIdsCreated: [],
    locationIds: [],
    departmentIds: [],
    statusIds: [],
    inventoryItemIds: [],
    deviceIds: [],
    brandIds: [],
    modelIds: [],
    categoryIds: [],
    transferRequestIds: [],
    warehouseItemIds: [],
    warehouseLocationId: null,
    warehouseDepartmentId: null,
  };
  let directDb;
  let gateDb;
  let appPrisma;
  let server;
  let apiBaseUrl;

  const { PrismaClient } = await import('@prisma/client');
  directDb = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  gateDb = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

  t.after(async () => {
    if (server?.listening) {
      server.closeAllConnections();
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }

    if (directDb && fixture.userIds.length) {
      const incidentIds = await directDb.bd_incidents.findMany({
        where: { id_category: { in: fixture.categoryIds } },
        select: { id: true },
      });
      await directDb.activity_logs.deleteMany({
        where: {
          OR: [
            { user_id: { in: fixture.userIds } },
            { entity_type: 'BD_INVENTORY', entity_id: { in: fixture.inventoryItemIds } },
            { entity_type: 'BD_INCIDENTS', entity_id: { in: incidentIds.map(({ id }) => id) } },
            {
              entity_type: 'INVENTORY_TRANSFER_REQUESTS',
              entity_id: { in: fixture.transferRequestIds },
            },
          ],
        },
      });
      await directDb.bd_incidents.deleteMany({ where: { id_category: { in: fixture.categoryIds } } });
      await directDb.categories.deleteMany({ where: { id: { in: fixture.categoryIds } } });
    }

    if (directDb && fixture.inventoryItemIds.length) {
      await directDb.inventory_transfer_requests.deleteMany({
        where: { item_id: { in: fixture.inventoryItemIds } },
      });
    }
    if (directDb && fixture.warehouseItemIds.length) {
      await directDb.warehouseMovement.deleteMany({
        where: { item_id: { in: fixture.warehouseItemIds } },
      });
      await directDb.warehouseStock.deleteMany({
        where: { item_id: { in: fixture.warehouseItemIds } },
      });
      await directDb.warehouseItem.deleteMany({
        where: { id: { in: fixture.warehouseItemIds } },
      });
    }
    if (directDb && fixture.inventoryItemIds.length) {
      await directDb.inventory_items.deleteMany({
        where: { id: { in: fixture.inventoryItemIds } },
      });
    }
    if (directDb && fixture.modelIds.length) {
      await directDb.models.deleteMany({ where: { id: { in: fixture.modelIds } } });
    }
    if (directDb && fixture.brandIds.length) {
      await directDb.brands.deleteMany({ where: { id: { in: fixture.brandIds } } });
    }
    if (directDb && fixture.deviceIds.length) {
      await directDb.devices.deleteMany({ where: { id: { in: fixture.deviceIds } } });
    }
    if (directDb && fixture.userIds.length) {
      await directDb.user_permissions.deleteMany({
        where: { id_user: { in: fixture.userIds } },
      });
    }
    if (directDb && fixture.roleIds.length) {
      await directDb.role_permissions.deleteMany({
        where: { id_role: { in: fixture.roleIds } },
      });
      await directDb.users.deleteMany({ where: { id: { in: fixture.userIds } } });
      await directDb.roles.deleteMany({ where: { id: { in: fixture.roleIds } } });
    }
    if (directDb && fixture.permissionIdsCreated.length) {
      await directDb.permissions.deleteMany({
        where: { id: { in: fixture.permissionIdsCreated } },
      });
    }
    if (directDb && fixture.departmentIds.length) {
      await directDb.departments.deleteMany({ where: { id: { in: fixture.departmentIds } } });
    }
    if (directDb && fixture.locationIds.length) {
      await directDb.ubications.deleteMany({ where: { id: { in: fixture.locationIds } } });
    }
    if (directDb && fixture.statusIds.length) {
      await directDb.status.deleteMany({ where: { id: { in: fixture.statusIds } } });
    }

    await Promise.allSettled([gateDb?.$disconnect(), directDb?.$disconnect(), appPrisma?.$disconnect()]);
  });

  await directDb.$connect();
  const databaseRows = await directDb.$queryRaw`SELECT current_database() AS name`;
  assert.equal(databaseRows[0]?.name, 'aaud_test', 'La conexión debe estar en aaud_test.');

  const [{ default: app }, { prisma }, jwtModule] = await Promise.all([
    import('../../src/app.js'),
    import('../../src/config/prisma.js'),
    import('jsonwebtoken'),
  ]);
  appPrisma = prisma;

  const suffix = randomUUID().slice(0, 12);
  const operatorRole = await directDb.roles.create({ data: { name: `pgit-op-${suffix}` } });
  fixture.roleIds.push(operatorRole.id);
  const viewerRole = await directDb.roles.create({ data: { name: `pgit-view-${suffix}` } });
  fixture.roleIds.push(viewerRole.id);

  const permissionPairs = [
    ['inventory_assets', 'manage_all'],
    ['inventory', 'update'],
    ['inventory_transfers', 'create'],
    ['inventory_transfers', 'review'],
    ['warehouse_movements', 'create'],
  ];
  const permissionIds = [];
  for (const [module, action] of permissionPairs) {
    let permission = await directDb.permissions.findUnique({
      where: { module_action: { module, action } },
    });
    if (!permission) {
      permission = await directDb.permissions.create({ data: { module, action } });
      fixture.permissionIdsCreated.push(permission.id);
    }
    permissionIds.push(permission.id);
  }
  await directDb.role_permissions.createMany({
    data: permissionIds.map((id_permission) => ({ id_permission, id_role: operatorRole.id })),
  });

  const location = await directDb.ubications.create({
    data: { name: `pgit-sede-${suffix}` },
  });
  fixture.locationIds.push(location.id);
  const department = await directDb.departments.create({
    data: { name: `pgit-dept-${suffix}`, id_ubication: location.id },
  });
  fixture.departmentIds.push(department.id);
  const destinationLocation = await directDb.ubications.create({
    data: { name: `pgit-dest-${suffix}` },
  });
  fixture.locationIds.push(destinationLocation.id);
  const destinationDepartment = await directDb.departments.create({
    data: { name: `pgit-dest-dept-${suffix}`, id_ubication: destinationLocation.id },
  });
  fixture.departmentIds.push(destinationDepartment.id);
  const status = await directDb.status.create({ data: { name: `pgit-status-${suffix}` } });
  fixture.statusIds.push(status.id);
  let incidentStatus = await directDb.status.findUnique({ where: { id: 1 } });
  if (!incidentStatus) {
    incidentStatus = await directDb.status.create({ data: { id: 1, name: `PGIT pendiente ${suffix}` } });
    fixture.statusIds.push(incidentStatus.id);
  }

  const warehouseLocation = await directDb.ubications.findFirst({
    where: { name: { equals: 'Carrasquilla', mode: 'insensitive' } },
  });
  let inboundLocation = warehouseLocation;
  if (!inboundLocation) {
    inboundLocation = await directDb.ubications.create({ data: { name: 'Carrasquilla' } });
    fixture.locationIds.push(inboundLocation.id);
  }
  let warehouseDepartment = await directDb.departments.findFirst({
    where: {
      name: { equals: 'Almacén', mode: 'insensitive' },
      ubications: { name: { equals: 'Carrasquilla', mode: 'insensitive' } },
    },
    orderBy: { id: 'asc' },
  });
  if (!warehouseDepartment) {
    warehouseDepartment = await directDb.departments.create({
      data: { name: 'Almacén', id_ubication: inboundLocation.id },
    });
    fixture.departmentIds.push(warehouseDepartment.id);
  }
  fixture.warehouseLocationId = inboundLocation.id;
  fixture.warehouseDepartmentId = warehouseDepartment.id;

  const operator = await directDb.users.create({
    data: {
      nombre_completo: `PG Integration ${suffix}`,
      username: `pgit-op-${suffix}`,
      id_rol: operatorRole.id,
      active: true,
      must_change_password: false,
      id_department: department.id,
      id_ubication: location.id,
    },
  });
  fixture.userIds.push(operator.id);
  const viewer = await directDb.users.create({
    data: {
      nombre_completo: `PG Viewer ${suffix}`,
      username: `pgit-view-${suffix}`,
      id_rol: viewerRole.id,
      active: true,
      must_change_password: false,
    },
  });
  fixture.userIds.push(viewer.id);
  let incidentActor = await directDb.users.findUnique({ where: { id: 2 } });
  if (!incidentActor) {
    incidentActor = await directDb.users.create({ data: {
      id: 2,
      nombre_completo: `PGIT actor ${suffix}`,
      username: `pgit-actor-${suffix}`,
      id_rol: operatorRole.id,
      active: true,
      must_change_password: false,
    } });
    fixture.userIds.push(incidentActor.id);
  }
  assert.equal(incidentActor.active, true, 'El actor sintético de incidencias debe estar activo.');

  const createInventoryItem = async (label) => {
    const item = await directDb.inventory_items.create({
      data: {
        tag: `PGIT-${suffix}-${label}`,
        id_status: status.id,
        id_ubication: location.id,
        id_department: department.id,
        created_by: operator.id,
      },
    });
    fixture.inventoryItemIds.push(item.id);
    return item;
  };

  const createWarehouseStock = async ({ label, quantity, ubicationId = location.id }) => {
    const item = await directDb.warehouseItem.create({
      data: {
        code: `PGIT-${suffix}-${label}`,
        name: `PG Integration ${suffix} ${label}`,
        unit: 'unidad',
      },
    });
    fixture.warehouseItemIds.push(item.id);
    const stock = await directDb.warehouseStock.create({
      data: { item_id: item.id, ubication_id: ubicationId, quantity },
    });
    return { item, stock };
  };

  const tokenFor = (userId) => {
    const csrf = randomUUID();
    const token = jwtModule.default.sign(
      { id: userId, type: 'user', csrf },
      process.env.JWT_SECRET,
      { expiresIn: '10m', issuer: 'aaud-api', audience: 'aaud-web' }
    );
    return { cookie: `aaud-session=${encodeURIComponent(token)}`, csrf };
  };

  const apiRequest = async ({ userId, method = 'GET', path, body, includeCsrf = true }) => {
    const session = tokenFor(userId);
    const headers = {
      Origin: 'http://127.0.0.1:5173',
      Cookie: session.cookie,
    };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (includeCsrf) headers['X-CSRF-Token'] = session.csrf;

    const response = await fetch(`${apiBaseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const responseBody = await response.json();
    return { status: response.status, body: responseBody };
  };

  server = createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  apiBaseUrl = `http://127.0.0.1:${server.address().port}`;

  const waitForBlockedRequests = async ({ tableName, expected, timeoutMs = 12_000 }) => {
    const deadline = Date.now() + timeoutMs;
    let lastCount = 0;
    while (Date.now() < deadline) {
      const rows = await directDb.$queryRaw`
        SELECT COUNT(*)::int AS count
        FROM pg_stat_activity
        WHERE datname = current_database()
          AND pid <> pg_backend_pid()
          AND state = 'active'
          AND wait_event_type = 'Lock'
          AND query ILIKE ${`%${tableName}%`}
      `;
      lastCount = Number(rows[0]?.count ?? 0);
      if (lastCount >= expected) return lastCount;
      await new Promise((resolve) => setTimeout(resolve, 25));
    }
    throw new Error(
      `PostgreSQL no mostró ${expected} sesiones esperando un bloqueo en ${tableName}; observadas: ${lastCount}.`
    );
  };

  const runBehindLock = async ({ tableName, lockSql, launchRequests, expectedWaiters = 2 }) => {
    let unlockGate;
    let notifyLocked;
    const gateLocked = new Promise((resolve) => {
      notifyLocked = resolve;
    });
    const gateReleased = new Promise((resolve) => {
      unlockGate = resolve;
    });
    let gateError;
    const gateTransaction = gateDb
      .$transaction(
        async (tx) => {
          const lockedRows = await lockSql(tx);
          if (!lockedRows?.length) {
            throw new Error(`No existe la fila que se iba a bloquear en ${tableName}.`);
          }
          notifyLocked();
          await gateReleased;
        },
        { maxWait: 10_000, timeout: 30_000 }
      )
      .catch((error) => {
        gateError = error;
        notifyLocked();
        throw error;
      });

    await gateLocked;
    if (gateError) {
      await gateTransaction.catch(() => {});
      throw gateError;
    }
    const requests = launchRequests();
    try {
      const waitingConnections = await waitForBlockedRequests({
        tableName,
        expected: expectedWaiters,
      });
      unlockGate();
      const responses = await Promise.all(requests);
      await gateTransaction;
      return { responses, waitingConnections };
    } catch (error) {
      unlockGate();
      await Promise.allSettled(requests);
      await gateTransaction.catch(() => {});
      throw error;
    }
  };

  const snapshot = () => ({
    ubication_destino_id: destinationLocation.id,
    ubication_destino_name: 'Ubicación manipulada por el cliente',
    department_destino_id: destinationDepartment.id,
    department_destino_name: 'Departamento manipulado por el cliente',
    userRecibe: `PG Receiver ${suffix}`,
    observation: 'Prueba de concurrencia PostgreSQL',
  });

  await t.test('dos cambios simultáneos del mismo activo devuelven conflicto y solo guardan/auditan uno', async () => {
    const device = await directDb.devices.create({ data: { name: `PGIT Update Device ${suffix}` } });
    fixture.deviceIds.push(device.id);
    const brand = await directDb.brands.create({ data: { name: `PGIT Update Brand ${suffix}` } });
    fixture.brandIds.push(brand.id);
    const model = await directDb.models.create({
      data: {
        name: `PGIT Update Model ${suffix}`,
        id_brand: brand.id,
        id_device: device.id,
      },
    });
    fixture.modelIds.push(model.id);
    const item = await createInventoryItem('update-race');
    await directDb.inventory_item_devices.create({
      data: {
        item_id: item.id,
        id_device: device.id,
        id_brand: brand.id,
        id_model: model.id,
        serie: `Serie inicial ${suffix}`,
      },
    });
    const edits = [
      { observation: `Actualización concurrente A ${suffix}`, serie: `Serie A ${suffix}` },
      { observation: `Actualización concurrente B ${suffix}`, serie: `Serie B ${suffix}` },
    ];
    const { responses, waitingConnections } = await runBehindLock({
      tableName: 'inventory_items',
      lockSql: (tx) => tx.$queryRaw`SELECT id FROM inventory_items WHERE id = ${item.id} FOR UPDATE`,
      launchRequests: () =>
        edits.map((edit) =>
          apiRequest({
            userId: operator.id,
            method: 'PUT',
            path: `/api/inventory/${item.id}`,
            body: edit,
          })
        ),
    });

    assert.equal(waitingConnections, 2, 'Las dos solicitudes HTTP esperaron el lock real en PostgreSQL.');
    assert.deepEqual(
      responses.map(({ status: responseStatus }) => responseStatus).sort((a, b) => a - b),
      [200, 409]
    );
    const conflict = responses.find(({ status: responseStatus }) => responseStatus === 409);
    assert.equal(conflict.body.code, 'INVENTORY_CONCURRENT_UPDATE');

    const [storedItem, storedTechnology, updateAudits] = await Promise.all([
      directDb.inventory_items.findUnique({ where: { id: item.id } }),
      directDb.inventory_item_devices.findUnique({ where: { item_id: item.id } }),
      directDb.activity_logs.findMany({
        where: {
          entity_type: 'BD_INVENTORY',
          entity_id: item.id,
          action: 'UPDATE',
          user_id: operator.id,
        },
      }),
    ]);
    const winningEdit = edits.find((edit) => edit.observation === storedItem.observation);
    assert.ok(winningEdit, 'El registro principal debe conservar una de las dos ediciones.');
    assert.equal(storedTechnology.serie, winningEdit.serie, 'El registro técnico debe pertenecer a la misma edición confirmada.');
    assert.equal(updateAudits.length, 1, 'La solicitud en conflicto no debe dejar una segunda auditoría.');
  });

  await t.test('dos incidencias simultáneas generan tickets únicos y persistentes', async () => {
    const category = await directDb.categories.create({ data: { name: `PGIT tickets ${suffix}` } });
    fixture.categoryIds.push(category.id);
    const payload = {
      reporter_name: `PGIT ${suffix}`,
      id_ubication: location.id,
      id_department: department.id,
      id_category: category.id,
      description: `Incidencia concurrente sintética ${suffix}`,
    };
    const { responses, waitingConnections } = await runBehindLock({
      tableName: 'bd_incidents',
      lockSql: async (tx) => {
        await tx.$executeRaw`LOCK TABLE bd_incidents IN SHARE ROW EXCLUSIVE MODE`;
        return [{ id: 1 }];
      },
      launchRequests: () => [1, 2].map(() => apiRequest({
        userId: operator.id,
        method: 'POST',
        path: '/api/incidents/public',
        body: payload,
      })),
    });
    assert.equal(waitingConnections, 2, 'Ambas inserciones esperaron el bloqueo en conexiones independientes.');
    assert.deepEqual(responses.map(({ status: value }) => value), [200, 200]);
    const rows = await directDb.bd_incidents.findMany({
      where: { id_category: category.id },
      select: { id: true, ticket_number: true, reporter_name: true },
    });
    assert.equal(rows.length, 2);
    assert.equal(new Set(rows.map(({ ticket_number }) => ticket_number)).size, 2);
    assert.ok(rows.every(({ ticket_number, reporter_name }) => ticket_number > 0 && reporter_name === payload.reporter_name));
    const sequence = await directDb.$queryRaw`
      SELECT pg_sequence_last_value(pg_get_serial_sequence('"bd_incidents"', 'ticket_number')::regclass) AS last_value
    `;
    assert.ok(Number(sequence[0].last_value) >= Math.max(...rows.map(({ ticket_number }) => ticket_number)));
    const invalid = await apiRequest({ userId: operator.id, method: 'POST', path: '/api/incidents/public', body: { ...payload, id_category: 2147483647 } });
    assert.equal(invalid.status, 400);
    assert.equal(await directDb.bd_incidents.count({ where: { id_category: category.id } }), 2);
  });

  await t.test('actualizaciones concurrentes de extensiones rechazan snapshots obsoletos', async () => {
    const { createWithTechnology, updateWithTechnology } = await import('../../src/modules/inventory/inventory.repository.persistence.js');
    for (const entry of [
      { name: 'vehicle', argument: 'vehicleData', relation: 'vehicle_details', field: 'plate' },
      { name: 'land', argument: 'realEstateData', relation: 'real_estate_details', field: 'cadastral_number' },
      { name: 'property', argument: 'propertyData', relation: 'property_details', field: 'material' },
    ]) {
      const item = await createWithTechnology({
        inventoryData: { tag: `PGIT-${suffix}-race-${entry.name}`, id_status: status.id, created_by: operator.id },
        [entry.argument]: { [entry.field]: 'Inicial' }, userId: operator.id,
      });
      fixture.inventoryItemIds.push(item.id);
      const { responses, waitingConnections } = await runBehindLock({
        tableName: 'inventory_items',
        lockSql: (tx) => tx.$queryRaw`SELECT id FROM inventory_items WHERE id = ${item.id} FOR UPDATE`,
        launchRequests: () => ['A', 'B'].map((value) => updateWithTechnology({
          id: item.id, inventoryData: { observation: value },
          [entry.argument]: { [entry.field]: value }, updateTechnology: false,
          expectedInventory: item, userId: operator.id,
        }).then((value) => ({ status: 200, value }), (error) => ({ status: error.statusCode, error }))),
      });
      assert.equal(waitingConnections, 2);
      assert.deepEqual(responses.map(({ status: value }) => value).sort(), [200, 409]);
      const success = responses.find(({ status: value }) => value === 200).value;
      const stored = await directDb.inventory_items.findUnique({
        where: { id: item.id }, include: { [entry.relation]: true },
      });
      assert.equal(stored.observation, success.observation);
      assert.equal(stored[entry.relation][entry.field], success.observation);
      assert.equal(await directDb.activity_logs.count({
        where: { entity_type: 'BD_INVENTORY', entity_id: item.id },
      }), 2, 'Solo se auditan el alta y la actualización ganadora.');
    }
  });

  await t.test('dos solicitudes de traslado para el mismo bien se serializan en PostgreSQL', async () => {
    const item = await createInventoryItem('transfer-create');
    const { responses, waitingConnections } = await runBehindLock({
      tableName: 'inventory_items',
      lockSql: (tx) => tx.$queryRaw`SELECT id FROM inventory_items WHERE id = ${item.id} FOR UPDATE`,
      launchRequests: () =>
        [1, 2].map(() =>
          apiRequest({
            userId: operator.id,
            method: 'POST',
            path: '/api/inventory-transfer-requests',
            body: { item_id: item.id, snapshot: snapshot() },
          })
        ),
    });

    assert.equal(waitingConnections, 2);
    assert.deepEqual(
      responses.map(({ status: responseStatus }) => responseStatus).sort((a, b) => a - b),
      [201, 409]
    );
    const created = responses.find(({ status: responseStatus }) => responseStatus === 201);
    fixture.transferRequestIds.push(created.body.request.id);
    assert.equal(created.body.request.snapshot.ubication_destino_name, destinationLocation.name);
    assert.equal(created.body.request.snapshot.department_destino_name, destinationDepartment.name);
    assert.equal(
      await directDb.inventory_transfer_requests.count({ where: { item_id: item.id, status: 'PENDING' } }),
      1
    );
  });

  await t.test('rechazo y solicitud de corrección requieren permiso y no modifican el activo', async () => {
    for (const [action, expectedStatus] of [['reject', 'REJECTED'], ['request-correction', 'CORRECTION_REQUESTED']]) {
      const item = await createInventoryItem(action);
      const request = await directDb.inventory_transfer_requests.create({
        data: { item_id: item.id, requester_id: operator.id, snapshot: snapshot() },
      });
      fixture.transferRequestIds.push(request.id);
      const path = `/api/inventory-transfer-requests/${request.id}/${action}`;
      const forbidden = await apiRequest({ userId: viewer.id, method: 'POST', path, body: { review_notes: 'No autorizado' } });
      assert.equal(forbidden.status, 403);
      assert.equal((await directDb.inventory_transfer_requests.findUnique({ where: { id: request.id } })).status, 'PENDING');
      const reviewed = await apiRequest({ userId: operator.id, method: 'POST', path, body: { review_notes: 'Revisión sintética' } });
      assert.equal(reviewed.status, 200);
      assert.equal(reviewed.body.request.status, expectedStatus);
      const stored = await directDb.inventory_transfer_requests.findUnique({ where: { id: request.id } });
      assert.equal(stored.status, expectedStatus);
      assert.equal(stored.review_notes, 'Revisión sintética');
      assert.equal(stored.approver_id, operator.id);
      const storedItem = await directDb.inventory_items.findUnique({ where: { id: item.id } });
      assert.equal(storedItem.id_ubication, location.id);
      assert.equal(storedItem.id_department, department.id);
      const repeated = await apiRequest({ userId: operator.id, method: 'POST', path, body: {} });
      assert.equal(repeated.status, 409);
    }
  });

  await t.test('dos aprobaciones simultáneas producen una sola aprobación y una sola auditoría patrimonial', async () => {
    const item = await createInventoryItem('transfer-approve');
    const request = await directDb.inventory_transfer_requests.create({
      data: {
        item_id: item.id,
        requester_id: operator.id,
        snapshot: snapshot(),
      },
    });
    fixture.transferRequestIds.push(request.id);

    const { responses, waitingConnections } = await runBehindLock({
      tableName: 'inventory_items',
      lockSql: (tx) => tx.$queryRaw`SELECT id FROM inventory_items WHERE id = ${item.id} FOR UPDATE`,
      launchRequests: () =>
        [1, 2].map(() =>
          apiRequest({
            userId: operator.id,
            method: 'POST',
            path: `/api/inventory-transfer-requests/${request.id}/approve`,
            body: {},
          })
        ),
    });

    assert.equal(waitingConnections, 2);
    assert.deepEqual(
      responses.map(({ status: responseStatus }) => responseStatus).sort((a, b) => a - b),
      [200, 409]
    );
    const [storedRequest, storedItem, auditCount] = await Promise.all([
      directDb.inventory_transfer_requests.findUnique({ where: { id: request.id } }),
      directDb.inventory_items.findUnique({ where: { id: item.id } }),
      directDb.activity_logs.count({
        where: {
          entity_type: 'BD_INVENTORY',
          entity_id: item.id,
          source: 'inventory_transfer_requests.approve',
        },
      }),
    ]);
    assert.equal(storedRequest.status, 'APPROVED');
    assert.equal(storedItem.id_ubication, destinationLocation.id);
    assert.equal(storedItem.id_department, destinationDepartment.id);
    assert.equal(auditCount, 1);
  });

  await t.test('RBAC y CSRF se validan en las rutas API', async () => {
    const unauthorized = await apiRequest({ userId: viewer.id, path: '/api/warehouse/stock' });
    assert.equal(unauthorized.status, 403);
    assert.equal(unauthorized.body.code, 'MISSING_PERMISSION');

    const missingCsrf = await apiRequest({
      userId: operator.id,
      method: 'POST',
      path: '/api/warehouse/movements/batch',
      body: {
        idempotency_key: randomUUID(),
        ubication_id: location.id,
        department_id: department.id,
        receiver_name: 'PG Integration',
        items: [{ item_id: 1, quantity: 1 }],
      },
      includeCsrf: false,
    });
    assert.equal(missingCsrf.status, 403);
    assert.equal(missingCsrf.body.code, 'CSRF_VALIDATION_FAILED');
  });

  await t.test('dos despachos compiten por existencias sin saldo negativo ni movimiento duplicado', async () => {
    const { item, stock } = await createWarehouseStock({
      label: 'out-race',
      quantity: 5,
    });
    const keys = [randomUUID(), randomUUID()];
    const { responses, waitingConnections } = await runBehindLock({
      tableName: 'warehouse_stock',
      lockSql: (tx) => tx.$queryRaw`SELECT id FROM warehouse_stock WHERE id = ${stock.id} FOR UPDATE`,
      launchRequests: () =>
        keys.map((idempotency_key) =>
          apiRequest({
            userId: operator.id,
            method: 'POST',
            path: '/api/warehouse/movements/batch',
            body: {
              idempotency_key,
              ubication_id: location.id,
              department_id: department.id,
              receiver_name: `PG Receiver ${suffix}`,
              items: [{ item_id: item.id, quantity: 4 }],
            },
          })
        ),
    });

    assert.equal(waitingConnections, 2);
    assert.deepEqual(
      responses.map(({ status: responseStatus }) => responseStatus).sort((a, b) => a - b),
      [201, 400]
    );
    const [storedStock, movements] = await Promise.all([
      directDb.warehouseStock.findUnique({ where: { id: stock.id } }),
      directDb.warehouseMovement.findMany({ where: { item_id: item.id } }),
    ]);
    assert.equal(storedStock.quantity, 1);
    assert.equal(movements.length, 1);
    assert.equal(
      await directDb.activity_logs.count({
        where: {
          entity_type: 'WarehouseMovement',
          entity_id: movements[0].id,
          action: 'CREATE',
          user_id: operator.id,
        },
      }),
      1
    );
  });

  await t.test('dos entradas con la misma clave idempotente incrementan y auditan una vez', async () => {
    const { item, stock } = await createWarehouseStock({
      label: 'in-idempotency',
      quantity: 0,
      ubicationId: fixture.warehouseLocationId,
    });
    const idempotencyKey = randomUUID();
    const body = {
      idempotency_key: idempotencyKey,
      reference: `PGIT-${suffix}`,
      observation: 'Entrada concurrente idempotente',
      items: [{ item_id: item.id, quantity: 3 }],
    };
    const { responses, waitingConnections } = await runBehindLock({
      tableName: 'warehouse_stock',
      lockSql: (tx) => tx.$queryRaw`SELECT id FROM warehouse_stock WHERE id = ${stock.id} FOR UPDATE`,
      launchRequests: () =>
        [1, 2].map(() =>
          apiRequest({
            userId: operator.id,
            method: 'POST',
            path: '/api/warehouse/movements/batch-in',
            body,
          })
        ),
    });

    assert.equal(waitingConnections, 2);
    assert.deepEqual(responses.map(({ status: responseStatus }) => responseStatus), [201, 201]);
    assert.equal(responses[0].body[0].id, responses[1].body[0].id);
    const [storedStock, movements] = await Promise.all([
      directDb.warehouseStock.findUnique({ where: { id: stock.id } }),
      directDb.warehouseMovement.findMany({
        where: { idempotency_key: `${idempotencyKey}:${item.id}` },
      }),
    ]);
    assert.equal(storedStock.quantity, 3);
    assert.equal(movements.length, 1);
    assert.equal(
      await directDb.activity_logs.count({
        where: {
          entity_type: 'WarehouseMovement',
          entity_id: movements[0].id,
          action: 'CREATE',
          user_id: operator.id,
        },
      }),
      1
    );
  });

  await t.test('el fallo de una línea revierte existencias, movimientos y auditoría de todo el lote', async () => {
    const first = await createWarehouseStock({ label: 'rollback-first', quantity: 3 });
    const second = await createWarehouseStock({ label: 'rollback-second', quantity: 1 });
    const idempotencyKey = randomUUID();
    const auditCountBefore = await directDb.activity_logs.count({
      where: {
        user_id: operator.id,
        entity_type: { in: ['WarehouseMovement', 'WarehouseStock'] },
      },
    });

    const response = await apiRequest({
      userId: operator.id,
      method: 'POST',
      path: '/api/warehouse/movements/batch',
      body: {
        idempotency_key: idempotencyKey,
        ubication_id: location.id,
        department_id: department.id,
        receiver_name: `PG Receiver ${suffix}`,
        items: [
          { item_id: first.item.id, quantity: 1 },
          { item_id: second.item.id, quantity: 2 },
        ],
      },
    });

    assert.equal(response.status, 400);
    const [firstStock, secondStock, movementCount, auditCountAfter] = await Promise.all([
      directDb.warehouseStock.findUnique({ where: { id: first.stock.id } }),
      directDb.warehouseStock.findUnique({ where: { id: second.stock.id } }),
      directDb.warehouseMovement.count({
        where: { idempotency_key: { startsWith: idempotencyKey } },
      }),
      directDb.activity_logs.count({
        where: {
          user_id: operator.id,
          entity_type: { in: ['WarehouseMovement', 'WarehouseStock'] },
        },
      }),
    ]);
    assert.equal(firstStock.quantity, 3);
    assert.equal(secondStock.quantity, 1);
    assert.equal(movementCount, 0);
    assert.equal(auditCountAfter, auditCountBefore);
  });
});
