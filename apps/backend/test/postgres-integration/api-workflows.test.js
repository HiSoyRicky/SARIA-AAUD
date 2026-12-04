import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { validateDisposableDatabaseUrl } from '../../scripts/postgres-integration-safety.js';
import { runClassificationWorkflows } from '../../scripts/postgres-integration/classification-workflows.js';
import { runIncidentWorkflow } from '../../scripts/postgres-integration/incident-workflows.js';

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

test('flujos HTTP de autenticación, inventario, clasificación, solicitudes y permisos', integrationTestOptions, async (t) => {
  const databaseUrl = configuredDatabaseUrl;
  const fixture = {
    userIds: [],
    roleIds: [],
    permissionIdsCreated: [],
    locationIds: [],
    departmentIds: [],
    statusIds: [],
    deviceIds: [],
    brandIds: [],
    modelIds: [],
    vehicleCatalogIds: [],
    assetTypeIdsCreated: [],
    extensionIdsCreated: [],
    classificationIds: [],
    categoryIds: [],
    incidentIds: [],
    tonerIds: [],
    administrativeAreaIds: [],
    classificationRuleIds: [],
    inventoryItemIds: [],
    inventoryTags: [],
    creationRequestIds: [],
    creationRequestNames: [],
  };
  const trackCleanupId = (ids, value) => {
    const id = Number(value);
    if (Number.isInteger(id) && id > 0 && !ids.includes(id)) ids.push(id);
  };

  let directDb;
  let appPrisma;
  let server;
  let apiBaseUrl;

  const { PrismaClient } = await import('@prisma/client');
  directDb = new PrismaClient({ datasources: { db: { url: databaseUrl } } });

  t.after(async () => {
    if (server?.listening) {
      server.closeAllConnections();
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }

    if (directDb) {
      const matchingInventoryItems = fixture.inventoryTags.length
        ? await directDb.inventory_items.findMany({
            where: { tag: { in: fixture.inventoryTags } },
            select: { id: true },
          })
        : [];
      const cleanupInventoryItemIds = [
        ...new Set([
          ...fixture.inventoryItemIds,
          ...matchingInventoryItems.map(({ id }) => id),
        ]),
      ];
      const fallbackRules = fixture.deviceIds.length
        ? await directDb.inventory_asset_classification_rules.findMany({
            where: { device_id: { in: fixture.deviceIds } },
            select: { id: true },
          })
        : [];
      const fallbackGenericRules = fixture.classificationIds.length
        ? await directDb.inventory_asset_classification_rules.findMany({
            where: { classification_id: { in: fixture.classificationIds }, device_id: null },
            select: { id: true },
          })
        : [];
      const cleanupRuleIds = [
        ...new Set([
          ...fixture.classificationRuleIds,
          ...fallbackRules.map(({ id }) => id),
          ...fallbackGenericRules.map(({ id }) => id),
        ]),
      ];
      const fallbackIncidents = fixture.categoryIds.length
        ? await directDb.bd_incidents.findMany({
            where: { id_category: { in: fixture.categoryIds } },
            select: { id: true },
          })
        : [];
      const cleanupIncidentIds = [
        ...new Set([
          ...fixture.incidentIds,
          ...fallbackIncidents.map(({ id }) => id),
        ]),
      ];
      await directDb.activity_logs.deleteMany({
        where: {
          OR: [
            ...(fixture.userIds.length ? [{ user_id: { in: fixture.userIds } }] : []),
            ...(cleanupInventoryItemIds.length
              ? [{ entity_type: 'BD_INVENTORY', entity_id: { in: cleanupInventoryItemIds } }]
              : []),
            ...(cleanupRuleIds.length
              ? [
                  {
                    entity_type: 'INVENTORY_ASSET_CLASSIFICATION_RULES',
                    entity_id: { in: cleanupRuleIds },
                  },
                ]
              : []),
            ...(cleanupIncidentIds.length
              ? [{ entity_type: 'BD_INCIDENTS', entity_id: { in: cleanupIncidentIds } }]
              : []),
          ],
        },
      });

      if (cleanupIncidentIds.length) {
        await directDb.bd_incidents.deleteMany({ where: { id: { in: cleanupIncidentIds } } });
      }
      if (fixture.categoryIds.length) {
        await directDb.categories.deleteMany({ where: { id: { in: fixture.categoryIds } } });
      }

      const matchingCreationRequests = fixture.creationRequestNames.length && fixture.userIds.length
        ? await directDb.creation_requests.findMany({
            where: { requester_id: { in: fixture.userIds }, type: 'BRAND' },
            select: { id: true, payload: true },
          })
        : [];
      const cleanupCreationRequestIds = [
        ...new Set([
          ...fixture.creationRequestIds,
          ...matchingCreationRequests
            .filter(({ payload }) => fixture.creationRequestNames.includes(payload?.name))
            .map(({ id }) => id),
        ]),
      ];
      if (cleanupCreationRequestIds.length) {
        await directDb.creation_requests.deleteMany({
          where: { id: { in: cleanupCreationRequestIds } },
        });
      }
      if (cleanupInventoryItemIds.length) {
        await directDb.inventory_items.deleteMany({
          where: { id: { in: cleanupInventoryItemIds } },
        });
      }
      if (fixture.tonerIds.length) {
        await directDb.toners.deleteMany({ where: { id: { in: fixture.tonerIds } } });
      }
      if (fixture.vehicleCatalogIds.length) {
        await directDb.inventory_vehicle_catalog.deleteMany({
          where: { id: { in: fixture.vehicleCatalogIds } },
        });
      }
      if (cleanupRuleIds.length || fixture.deviceIds.length) {
        await directDb.inventory_asset_classification_rules.deleteMany({
          where: {
            OR: [
              ...(cleanupRuleIds.length
                ? [{ id: { in: cleanupRuleIds } }]
                : []),
              ...(fixture.deviceIds.length ? [{ device_id: { in: fixture.deviceIds } }] : []),
            ],
          },
        });
      }
      if (fixture.userIds.length) {
        await directDb.user_permissions.deleteMany({ where: { id_user: { in: fixture.userIds } } });
      }
      if (fixture.roleIds.length) {
        await directDb.role_permissions.deleteMany({ where: { id_role: { in: fixture.roleIds } } });
        await directDb.users.deleteMany({ where: { id: { in: fixture.userIds } } });
        await directDb.roles.deleteMany({ where: { id: { in: fixture.roleIds } } });
      }
      if (fixture.permissionIdsCreated.length) {
        await directDb.permissions.deleteMany({
          where: { id: { in: fixture.permissionIdsCreated } },
        });
      }
      if (fixture.modelIds.length) {
        await directDb.models.deleteMany({ where: { id: { in: fixture.modelIds } } });
      }
      if (fixture.brandIds.length) {
        await directDb.brands.deleteMany({ where: { id: { in: fixture.brandIds } } });
      }
      if (fixture.creationRequestNames.length) {
        await directDb.brands.deleteMany({ where: { name: { in: fixture.creationRequestNames } } });
      }
      if (fixture.deviceIds.length) {
        await directDb.devices.deleteMany({ where: { id: { in: fixture.deviceIds } } });
      }
      if (fixture.classificationIds.length) {
        await directDb.inventory_asset_classifications.deleteMany({
          where: { id: { in: fixture.classificationIds } },
        });
      }
      if (fixture.assetTypeIdsCreated.length) {
        await directDb.inventory_asset_types.deleteMany({
          where: { id: { in: fixture.assetTypeIdsCreated } },
        });
      }
      if (fixture.extensionIdsCreated.length) {
        await directDb.inventory_asset_extensions.deleteMany({
          where: { id: { in: fixture.extensionIdsCreated } },
        });
      }
      if (fixture.administrativeAreaIds.length) {
        await directDb.inventory_administrative_areas.deleteMany({
          where: { id: { in: fixture.administrativeAreaIds } },
        });
      }
      if (fixture.statusIds.length) {
        await directDb.status.deleteMany({ where: { id: { in: fixture.statusIds } } });
      }
      if (fixture.departmentIds.length) {
        await directDb.departments.deleteMany({ where: { id: { in: fixture.departmentIds } } });
      }
      if (fixture.locationIds.length) {
        await directDb.ubications.deleteMany({ where: { id: { in: fixture.locationIds } } });
      }
    }

    await Promise.allSettled([directDb?.$disconnect(), appPrisma?.$disconnect()]);
  });

  await directDb.$connect();
  const databaseRows = await directDb.$queryRaw`SELECT current_database() AS name`;
  assert.equal(databaseRows[0]?.name, 'aaud_test', 'La conexión debe estar en aaud_test.');

  const [{ default: app }, { prisma }, jwtModule, bcryptModule] = await Promise.all([
    import('../../src/app.js'),
    import('../../src/config/prisma.js'),
    import('jsonwebtoken'),
    import('bcrypt'),
  ]);
  appPrisma = prisma;

  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const origin = 'http://127.0.0.1:5173';
  const password = `PGIT-${randomUUID()}-Strong!`;
  const passwordHash = await bcryptModule.default.hash(password, 10);
  const fixtureRole = await directDb.roles.create({ data: { name: `pgit-api-${suffix}` } });
  fixture.roleIds.push(fixtureRole.id);
  const reviewerRole = await directDb.roles.create({ data: { name: `pgit-review-${suffix}` } });
  fixture.roleIds.push(reviewerRole.id);
  const emptyRole = await directDb.roles.create({ data: { name: `pgit-view-${suffix}` } });
  fixture.roleIds.push(emptyRole.id);
  let technicianRole = await directDb.roles.findUnique({ where: { id: 2 } });
  if (!technicianRole) {
    technicianRole = await directDb.roles.create({
      data: { id: 2, name: `pgit-technician-${suffix}` },
    });
    fixture.roleIds.push(technicianRole.id);
  }
  const scopedIncidentRole = await directDb.roles.create({ data: { name: `pgit-inc-read-${suffix}` } });
  fixture.roleIds.push(scopedIncidentRole.id);
  const assetManagerRole = await directDb.roles.create({ data: { name: `pgit-asset-manager-${suffix}` } });
  fixture.roleIds.push(assetManagerRole.id);

  const fixturePermissionCodes = [
    'admin.panel.read',
    'brands.read',
    'creation_requests.create',
    'incidents.create',
    'incidents.read',
    'incidents.update',
    'incidents.assign',
    'inventory.read',
    'inventory.create',
    'inventory.update',
    'inventory_classification_rules.read',
    'inventory_classification_rules.create',
    'inventory_classification_rules.update',
    'inventory_classification_rules.delete',
    'users.read',
  ];
  const reviewerPermissionCodes = ['creation_requests.review'];
  const assetManagerPermissionCodes = [
    'inventory.read',
    'inventory.create',
    'inventory.update',
    'inventory_assets.manage_all',
  ];
  const permissionsByCode = new Map();

  for (const code of [
    ...fixturePermissionCodes,
    ...reviewerPermissionCodes,
    ...assetManagerPermissionCodes,
  ]) {
    const separator = code.lastIndexOf('.');
    const module = code.slice(0, separator);
    const action = code.slice(separator + 1);
    let permission = await directDb.permissions.findUnique({
      where: { module_action: { module, action } },
    });
    if (!permission) {
      permission = await directDb.permissions.create({ data: { module, action } });
      fixture.permissionIdsCreated.push(permission.id);
    }
    permissionsByCode.set(code, permission);
  }

  await directDb.role_permissions.createMany({
    data: fixturePermissionCodes.map((code) => ({
      id_role: fixtureRole.id,
      id_permission: permissionsByCode.get(code).id,
    })),
  });
  await directDb.role_permissions.create({
    data: {
      id_role: reviewerRole.id,
      id_permission: permissionsByCode.get('creation_requests.review').id,
    },
  });
  await directDb.role_permissions.create({
    data: {
      id_role: scopedIncidentRole.id,
      id_permission: permissionsByCode.get('incidents.read').id,
    },
  });
  await directDb.role_permissions.createMany({
    data: assetManagerPermissionCodes.map((code) => ({
      id_role: assetManagerRole.id,
      id_permission: permissionsByCode.get(code).id,
    })),
  });

  const location = await directDb.ubications.create({
    data: { name: `PGIT API ${suffix}` },
  });
  fixture.locationIds.push(location.id);
  const department = await directDb.departments.create({
    data: { name: `PGIT API ${suffix}`, id_ubication: location.id },
  });
  fixture.departmentIds.push(department.id);
  const ensureIncidentStatus = async (id, name) => {
    const existing = await directDb.status.findUnique({ where: { id } });
    if (existing) return existing;
    const created = await directDb.status.create({ data: { id, name } });
    fixture.statusIds.push(created.id);
    return created;
  };
  const status = await ensureIncidentStatus(1, `PGIT Pendiente ${suffix}`);
  const assignedStatus = await ensureIncidentStatus(2, `PGIT Asignado ${suffix}`);
  const resolvedStatus = await ensureIncidentStatus(3, `PGIT Resuelto ${suffix}`);
  await directDb.$executeRaw`
    SELECT setval(
      pg_get_serial_sequence('status', 'id'),
      GREATEST((SELECT COALESCE(MAX(id), 1) FROM status), 1),
      true
    )
  `;

  const user = await directDb.users.create({
    data: {
      nombre_completo: `PG Integration ${suffix}`,
      username: `pgit_api_${suffix}`,
      password: passwordHash,
      id_rol: fixtureRole.id,
      active: true,
      must_change_password: false,
      id_department: department.id,
      id_ubication: location.id,
    },
  });
  fixture.userIds.push(user.id);
  const assetManager = await directDb.users.create({
    data: {
      nombre_completo: `PG Asset Manager ${suffix}`,
      username: `pgit_asset_manager_${suffix}`,
      password: passwordHash,
      id_rol: assetManagerRole.id,
      active: true,
      must_change_password: false,
      id_department: department.id,
      id_ubication: location.id,
    },
  });
  fixture.userIds.push(assetManager.id);
  const reviewer = await directDb.users.create({
    data: {
      nombre_completo: `PG Reviewer ${suffix}`,
      username: `pgit_review_${suffix}`,
      password: passwordHash,
      id_rol: reviewerRole.id,
      active: true,
      must_change_password: false,
    },
  });
  fixture.userIds.push(reviewer.id);
  const viewer = await directDb.users.create({
    data: {
      nombre_completo: `PG Viewer ${suffix}`,
      username: `pgit_view_${suffix}`,
      id_rol: emptyRole.id,
      active: true,
      must_change_password: false,
    },
  });
  fixture.userIds.push(viewer.id);
  const scopedIncidentReader = await directDb.users.create({
    data: {
      nombre_completo: `PG Incident Reader ${suffix}`,
      username: `pgit_inc_read_${suffix}`,
      password: passwordHash,
      id_rol: scopedIncidentRole.id,
      active: true,
      must_change_password: false,
    },
  });
  fixture.userIds.push(scopedIncidentReader.id);
  const technician = await directDb.users.create({
    data: {
      nombre_completo: `PG Technician ${suffix}`,
      username: `pgit_tech_${suffix}`,
      password: passwordHash,
      id_rol: technicianRole.id,
      active: true,
      must_change_password: false,
    },
  });
  fixture.userIds.push(technician.id);
  let publicIncidentActor = await directDb.users.findUnique({
    where: { id: 2 },
    select: { id: true, active: true },
  });
  if (!publicIncidentActor) {
    publicIncidentActor = await directDb.users.create({
      data: {
        id: 2,
        nombre_completo: `PG Public Incident Actor ${suffix}`,
        username: `pgit_public_incident_${suffix}`,
        password: passwordHash,
        id_rol: fixtureRole.id,
        active: true,
        must_change_password: false,
      },
    });
    fixture.userIds.push(publicIncidentActor.id);
  }
  assert.equal(publicIncidentActor.active, true, 'El actor sintético ID 2 de incidencias debe estar activo.');
  await directDb.$executeRaw`
    SELECT setval(
      pg_get_serial_sequence('users', 'id'),
      GREATEST((SELECT COALESCE(MAX(id), 1) FROM users), 1),
      true
    )
  `;

  let technology = await directDb.inventory_asset_types.findUnique({ where: { code: 'TECHNOLOGY' } });
  if (!technology) {
    technology = await directDb.inventory_asset_types.create({
      data: { code: 'TECHNOLOGY', name: 'Tecnología', active: true },
    });
    fixture.assetTypeIdsCreated.push(technology.id);
  }

  let deviceExtension = await directDb.inventory_asset_extensions.findUnique({ where: { code: 'DEVICES' } });
  if (!deviceExtension) {
    deviceExtension = await directDb.inventory_asset_extensions.create({
      data: { code: 'DEVICES', name: 'Equipos tecnológicos', active: true },
    });
    fixture.extensionIdsCreated.push(deviceExtension.id);
  }
  const administrativeArea = await directDb.inventory_administrative_areas.create({
    data: { name: `PGIT Área ${suffix}` },
  });
  fixture.administrativeAreaIds.push(administrativeArea.id);
  const classification = await directDb.inventory_asset_classifications.create({
    data: {
      code_new: '12040399',
      description: `Clasificación sintética ${suffix}`,
      level: 5,
      is_assignable: true,
      active: true,
      source: `pgit-${suffix}`,
      source_version: '1.0',
    },
  });
  fixture.classificationIds.push(classification.id);
  const device = await directDb.devices.create({ data: { name: `PGIT Device ${suffix}` } });
  fixture.deviceIds.push(device.id);
  const brand = await directDb.brands.create({
    data: { name: `PGIT Brand ${suffix}`, catalog_type: 'TECHNOLOGY' },
  });
  fixture.brandIds.push(brand.id);
  const model = await directDb.models.create({
    data: { name: `PGIT Model ${suffix}`, id_brand: brand.id, id_device: device.id },
  });
  fixture.modelIds.push(model.id);

  server = createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  apiBaseUrl = `http://127.0.0.1:${server.address().port}`;

  const readResponse = async (response) => {
    const rawBody = await response.text();
    return rawBody ? JSON.parse(rawBody) : null;
  };

  const request = async ({ path, method = 'GET', body, cookie, csrfToken, headers = {} }) => {
    const requestHeaders = { Origin: origin, ...headers };
    if (cookie) requestHeaders.Cookie = cookie;
    if (csrfToken) requestHeaders['X-CSRF-Token'] = csrfToken;
    if (body !== undefined) requestHeaders['Content-Type'] = 'application/json';
    const response = await fetch(`${apiBaseUrl}${path}`, {
      method,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { response, status: response.status, body: await readResponse(response) };
  };

  const login = async (username, suppliedPassword = password) => {
    const result = await request({
      path: '/api/auth/login',
      method: 'POST',
      body: { username, password: suppliedPassword },
    });
    const setCookie = result.response.headers.get('set-cookie') || '';
    const cookie = setCookie.match(/(?:^|,\s*)(aaud-session=[^;,]+)/)?.[1];
    return { ...result, cookie };
  };

  const tokenFor = (userId, { expired = false } = {}) => {
    const csrfToken = randomUUID();
    const token = jwtModule.default.sign(
      { id: userId, type: 'user', csrf: csrfToken },
      process.env.JWT_SECRET,
      {
        algorithm: 'HS256',
        expiresIn: expired ? '-1s' : '10m',
        issuer: 'aaud-api',
        audience: 'aaud-web',
      }
    );
    return { cookie: `aaud-session=${encodeURIComponent(token)}`, csrfToken };
  };

  await t.test('login, sesión, credenciales inválidas, expiración, cierre y rutas protegidas', async () => {
    const invalid = await login(user.username, `${password}-incorrecta`);
    assert.equal(invalid.status, 401);

    const loggedIn = await login(user.username);
    assert.equal(loggedIn.status, 200);
    assert.ok(loggedIn.cookie, 'Login debe emitir la cookie de sesión.');
    assert.equal(loggedIn.body.usuario.username, user.username);
    assert.ok(loggedIn.body.usuario.permissions.includes('inventory.read'));

    const currentSession = await request({ path: '/api/auth/session', cookie: loggedIn.cookie });
    assert.equal(currentSession.status, 200);
    assert.equal(currentSession.body.usuario.id, user.id);
    assert.equal(currentSession.body.csrfToken, loggedIn.body.csrfToken);

    const unauthenticated = await request({ path: '/api/auth/session' });
    assert.equal(unauthenticated.status, 401);
    const invalidSession = tokenFor(user.id, { expired: true });
    const expired = await request({ path: '/api/auth/session', cookie: invalidSession.cookie });
    assert.equal(expired.status, 401);
    assert.equal(expired.body.message, 'Sesión expirada');

    const logout = await request({
      path: '/api/auth/logout',
      method: 'POST',
      cookie: loggedIn.cookie,
      csrfToken: loggedIn.body.csrfToken,
    });
    assert.equal(logout.status, 204);
    assert.match(logout.response.headers.get('set-cookie') || '', /aaud-session=.*(Max-Age=0|Expires=)/i);
    assert.equal((await request({ path: '/api/auth/session' })).status, 401);

    assert.equal((await request({ path: '/api/inventory' })).status, 401);
    const viewerSession = tokenFor(viewer.id);
    const forbidden = await request({ path: '/api/inventory', cookie: viewerSession.cookie });
    assert.equal(forbidden.status, 403);
    assert.equal(forbidden.body.code, 'MISSING_PERMISSION');

    const publicRegistration = await request({
      path: '/api/auth/register',
      method: 'POST',
      body: { username: `pgit_public_${suffix}`, password },
    });
    assert.equal(publicRegistration.status, 403);
  });

  const loggedIn = await login(user.username);
  assert.equal(loggedIn.status, 200, 'El usuario sintético debe poder autenticarse para los flujos API.');

  await t.test('clasificación: reglas, precedencia, ambigüedad, sincronización y rollback de auditoría', () =>
    runClassificationWorkflows({
      request,
      directDb,
      loggedIn,
      user,
      fixture,
      suffix,
      status,
      technology,
      deviceExtension,
      device,
      classification,
      location,
      department,
      administrativeArea,
    })
  );

  await t.test('alta, lectura, actualización, filtros e historial HTTP de inventario persisten y auditan', async () => {
    const inventoryTag = `PGIT-${suffix}`;
    fixture.inventoryTags.push(inventoryTag);
    const createResponse = await request({
      path: '/api/inventory',
      method: 'POST',
      cookie: loggedIn.cookie,
      csrfToken: loggedIn.body.csrfToken,
      body: {
        tag: inventoryTag,
        description: 'Activo sintético para prueba API',
        id_ubication: location.id,
        id_department: department.id,
        id_device: device.id,
        id_brand: brand.id,
        id_model: model.id,
        serie: `SERIE-${suffix}`,
        id_status: status.id,
        asset_type_id: technology.id,
        extension_id: deviceExtension.id,
        classification_rule_id: fixture.classificationRuleIds[0],
      },
    });
    assert.equal(createResponse.status, 201, JSON.stringify(createResponse.body));
    const responseItemId = Number(createResponse.body?.inventory?.id);
    assert.ok(Number.isInteger(responseItemId) && responseItemId > 0, 'La respuesta debe exponer inventory.id.');
    trackCleanupId(fixture.inventoryItemIds, responseItemId);
    const createdItem = await directDb.inventory_items.findUnique({
      where: { id: responseItemId },
      include: { device_details: true },
    });
    assert.ok(createdItem, 'El alta HTTP debe persistir el activo.');
    assert.equal(createdItem.id, responseItemId);
    assert.equal(createdItem.asset_classification_rule_id, fixture.classificationRuleIds[0]);
    assert.equal(createdItem.device_details?.id_device, device.id);
    assert.equal(createdItem.device_details?.serie, `SERIE-${suffix}`);

    const listResponse = await request({
      path: `/api/inventory?search=PGIT-${suffix}&page=1&limit=10`,
      cookie: loggedIn.cookie,
    });
    assert.equal(listResponse.status, 200);
    assert.match(JSON.stringify(listResponse.body), new RegExp(`PGIT-${suffix}`));

    const updateResponse = await request({
      path: `/api/inventory/${createdItem.id}`,
      method: 'PUT',
      cookie: loggedIn.cookie,
      csrfToken: loggedIn.body.csrfToken,
      body: { description: 'Activo sintético actualizado' },
    });
    assert.equal(updateResponse.status, 200, JSON.stringify(updateResponse.body));
    const storedAfterUpdate = await directDb.inventory_items.findUnique({
      where: { id: createdItem.id },
    });
    assert.equal(storedAfterUpdate.description, 'Activo sintético actualizado');

    const auditCount = await directDb.activity_logs.count({
      where: { entity_type: 'BD_INVENTORY', entity_id: createdItem.id, user_id: user.id },
    });
    assert.equal(auditCount, 2, 'Alta y actualización deben generar sus eventos de auditoría.');

    const historyResponse = await request({
      path: `/api/inventory/history?inventoryId=${createdItem.id}`,
      cookie: loggedIn.cookie,
    });
    assert.equal(historyResponse.status, 200);
    assert.ok(historyResponse.body.total >= 2);

    const activityResponse = await request({
      path: `/api/activity?entityType=BD_INVENTORY&entityId=${createdItem.id}&page=1&limit=10`,
      cookie: loggedIn.cookie,
    });
    assert.equal(activityResponse.status, 200);
    assert.ok(activityResponse.body.total >= 2);

    const viewerSession = tokenFor(viewer.id);
    const deniedWithoutPermissions = await request({
      path: '/api/activity?entityType=BD_INVENTORY&entityId=' + createdItem.id,
      cookie: viewerSession.cookie,
    });
    assert.equal(deniedWithoutPermissions.status, 403);
    assert.equal(deniedWithoutPermissions.body.code, 'MISSING_PERMISSION');

    for (const grantedCode of ['admin.panel.read', 'users.read']) {
      await directDb.user_permissions.create({
        data: {
          id_user: viewer.id,
          id_permission: permissionsByCode.get(grantedCode).id,
          allow: true,
        },
      });
      const partialPermissions = await request({
        path: '/api/activity?entityType=BD_INVENTORY&entityId=' + createdItem.id,
        cookie: viewerSession.cookie,
      });
      assert.equal(partialPermissions.status, 403, 'La auditoría requiere ambos permisos incluso con uno concedido.');
      assert.equal(partialPermissions.body.code, 'MISSING_PERMISSION');
      await directDb.user_permissions.deleteMany({ where: { id_user: viewer.id } });
    }
  });

  await t.test('persistencia dual transaccional de vehículo, terreno y propiedad', async () => {
    const { createWithTechnology, updateWithTechnology } = await import('../../src/modules/inventory/inventory.repository.persistence.js');
    const cases = [
      { label: 'vehicle', argument: 'vehicleData', relation: 'vehicle_details', field: 'plate', before: 'PGIT-OLD', after: 'PGIT-NEW', tooLong: 'X'.repeat(21) },
      { label: 'land', argument: 'realEstateData', relation: 'real_estate_details', field: 'cadastral_number', before: 'PGIT-OLD', after: 'PGIT-NEW', tooLong: 'X'.repeat(81) },
      { label: 'property', argument: 'propertyData', relation: 'property_details', field: 'material', before: 'PGIT-OLD', after: 'PGIT-NEW', tooLong: 'X'.repeat(101) },
    ];
    for (const entry of cases) {
      const tag = `PGIT-${suffix}-${entry.label}`;
      const failedTag = `${tag}-failed`;
      fixture.inventoryTags.push(tag, failedTag);
      const inventoryData = { tag, id_status: status.id, created_by: user.id, observation: 'Inicial' };
      const created = await createWithTechnology({
        inventoryData, [entry.argument]: { [entry.field]: entry.before }, userId: user.id,
      });
      fixture.inventoryItemIds.push(created.id);
      assert.equal(created[entry.relation]?.[entry.field], entry.before);
      const updated = await updateWithTechnology({
        id: created.id, inventoryData: { observation: 'Actualizado' },
        [entry.argument]: { [entry.field]: entry.after }, updateTechnology: false, userId: user.id,
      });
      assert.equal(updated.observation, 'Actualizado');
      assert.equal(updated[entry.relation]?.[entry.field], entry.after);
      const eventsBeforeFailure = await directDb.activity_logs.findMany({
        where: { entity_type: 'BD_INVENTORY', entity_id: created.id }, orderBy: { id: 'asc' },
      });
      assert.deepEqual(eventsBeforeFailure.map(({ action }) => action), ['CREATE', 'UPDATE']);
      assert.equal(eventsBeforeFailure[1].old_values[entry.relation][entry.field], entry.before);
      assert.equal(eventsBeforeFailure[1].new_values[entry.relation][entry.field], entry.after);
      await assert.rejects(updateWithTechnology({
        id: created.id, inventoryData: { observation: 'No debe persistir' },
        [entry.argument]: { [entry.field]: entry.tooLong }, updateTechnology: false, userId: user.id,
      }));
      const afterRollback = await directDb.inventory_items.findUnique({
        where: { id: created.id }, include: { [entry.relation]: true },
      });
      assert.equal(afterRollback.observation, 'Actualizado');
      assert.equal(afterRollback[entry.relation][entry.field], entry.after);
      assert.equal(await directDb.activity_logs.count({ where: { entity_type: 'BD_INVENTORY', entity_id: created.id } }), 2);
      await assert.rejects(createWithTechnology({
        inventoryData: { ...inventoryData, tag: failedTag },
        [entry.argument]: { [entry.field]: entry.tooLong }, userId: user.id,
      }));
      assert.equal(await directDb.inventory_items.count({ where: { tag: failedTag } }), 0);
    }
  });

  await t.test('escritura HTTP de extensiones patrimoniales exige alcance y persiste clasificación, extensión y auditoría', async () => {
    const [vehicleType, propertyType, vehicleExtension, propertyExtension] = await Promise.all([
      directDb.inventory_asset_types.findUnique({ where: { code: 'VEHICLE' } }),
      directDb.inventory_asset_types.findUnique({ where: { code: 'PROPERTY' } }),
      directDb.inventory_asset_extensions.findUnique({ where: { code: 'VEHICLES' } }),
      directDb.inventory_asset_extensions.findUnique({ where: { code: 'PROPERTIES' } }),
    ]);
    assert.ok(vehicleType && propertyType && vehicleExtension && propertyExtension, 'Los catálogos deben existir por las migraciones del entorno de prueba.');

    const vehicleCatalog = await directDb.inventory_vehicle_catalog.create({
      data: {
        brand: { connect: { id: brand.id } },
        model: { connect: { id: model.id } },
        model_year: 2020 + (parseInt(suffix.slice(0, 2), 16) % 10),
        vehicle_type: 'PGIT-' + suffix.slice(0, 8),
        fuel_type: 'PGIT-' + suffix.slice(0, 8),
      },
    });
    fixture.vehicleCatalogIds.push(vehicleCatalog.id);

    const scenarios = [
      {
        key: 'vehicle',
        type: vehicleType,
        extension: vehicleExtension,
        classificationCode: '12040302',
        relation: 'vehicle_details',
        field: 'plate',
        initialValue: 'OLD-' + suffix,
        updatedValue: 'NEW-' + suffix,
        createFields: { vehicle_catalog_id: vehicleCatalog.id, vehicle_plate: 'OLD-' + suffix, vehicle_mileage: 25 },
        updateFields: { vehicle_plate: 'NEW-' + suffix, vehicle_mileage: 30 },
      },
      {
        key: 'land',
        type: propertyType,
        extension: propertyExtension,
        classificationCode: '120401',
        relation: 'real_estate_details',
        field: 'cadastral_number',
        initialValue: 'OLD-' + suffix,
        updatedValue: 'NEW-' + suffix,
        createFields: { cadastral_number: 'OLD-' + suffix, real_estate_address: 'Dirección sintética inicial', real_estate_area_m2: '120.50' },
        updateFields: { cadastral_number: 'NEW-' + suffix, real_estate_address: 'Dirección sintética actualizada', real_estate_area_m2: '121.50' },
      },
      {
        key: 'property',
        type: propertyType,
        extension: propertyExtension,
        classificationCode: '12040399',
        relation: 'property_details',
        field: 'material',
        initialValue: 'Madera',
        updatedValue: 'Metal',
        createFields: { property_material: 'Madera', property_dimensions: '10x20' },
        updateFields: { property_material: 'Metal', property_dimensions: '12x24' },
      },
    ];

    for (const scenario of scenarios) {
      const classificationRow = await directDb.inventory_asset_classifications.create({
        data: {
          code_new: scenario.classificationCode + suffix,
          description: 'Clasificación sintética ' + scenario.key + ' ' + suffix,
          level: 5,
          is_assignable: true,
          active: true,
          source: 'pgit-' + suffix,
          source_version: '1.0',
        },
      });
      fixture.classificationIds.push(classificationRow.id);
      scenario.classificationId = classificationRow.id;
      const rule = await directDb.inventory_asset_classification_rules.create({
        data: {
          classification_id: classificationRow.id,
          asset_type_id: scenario.type.id,
          extension_id: scenario.extension.id,
          administrative_area_id: administrativeArea.id,
          active: true,
          is_default: false,
        },
      });
      fixture.classificationRuleIds.push(rule.id);
      scenario.ruleId = rule.id;
    }

    const limitedTag = 'PGIT-' + suffix + '-limited-vehicle';
    fixture.inventoryTags.push(limitedTag);
    const limitedCreate = await request({
      path: '/api/inventory',
      method: 'POST',
      cookie: loggedIn.cookie,
      csrfToken: loggedIn.body.csrfToken,
      body: {
        tag: limitedTag,
        id_ubication: location.id,
        id_department: department.id,
        id_status: status.id,
        classification_rule_id: scenarios[0].ruleId,
        ...scenarios[0].createFields,
      },
    });
    assert.equal(limitedCreate.status, 403);
    assert.equal(limitedCreate.body.code, 'INVENTORY_OUT_OF_SCOPE');
    assert.equal(await directDb.inventory_items.count({ where: { tag: limitedTag } }), 0, 'La denegación no debe crear el bien.');

    const assetManagerSession = tokenFor(assetManager.id);
    for (const scenario of scenarios) {
      const tag = 'PGIT-' + suffix + '-' + scenario.key;
      fixture.inventoryTags.push(tag);
      const created = await request({
        path: '/api/inventory',
        method: 'POST',
        cookie: assetManagerSession.cookie,
        csrfToken: assetManagerSession.csrfToken,
        body: {
          tag,
          description: 'Activo patrimonial sintético',
          id_ubication: location.id,
          id_department: department.id,
          id_status: status.id,
          classification_rule_id: scenario.ruleId,
          ...scenario.createFields,
        },
      });
      assert.equal(created.status, 201, JSON.stringify(created.body));
      const itemId = Number(created.body.inventory?.id);
      assert.ok(Number.isInteger(itemId) && itemId > 0, scenario.key + ' debe devolver inventory.id.');
      trackCleanupId(fixture.inventoryItemIds, itemId);
      const include = {
        asset_classification_rule: { include: { classification: true } },
        [scenario.relation]: true,
      };
      const stored = await directDb.inventory_items.findUnique({ where: { id: itemId }, include });
      assert.ok(stored, scenario.key + ' debe persistir el registro principal.');
      assert.equal(stored.asset_classification_rule_id, scenario.ruleId);
      assert.equal(stored.asset_type_id, scenario.type.id);
      assert.equal(stored.extension_id, scenario.extension.id);
      assert.equal(stored.asset_classification_rule?.classification?.id, scenario.classificationId);
      assert.equal(stored[scenario.relation]?.[scenario.field], scenario.initialValue);

      if (scenario.key === 'vehicle') {
        const beforeDeniedUpdate = await directDb.activity_logs.count({
          where: { entity_type: 'BD_INVENTORY', entity_id: itemId },
        });
        const deniedUpdate = await request({
          path: '/api/inventory/' + itemId,
          method: 'PUT',
          cookie: loggedIn.cookie,
          csrfToken: loggedIn.body.csrfToken,
          body: scenario.updateFields,
        });
        assert.equal(deniedUpdate.status, 403);
        assert.equal(deniedUpdate.body.code, 'INVENTORY_OUT_OF_SCOPE');
        const afterDeniedUpdate = await directDb.inventory_items.findUnique({ where: { id: itemId }, include });
        assert.equal(afterDeniedUpdate[scenario.relation]?.[scenario.field], scenario.initialValue);
        assert.equal(
          await directDb.activity_logs.count({ where: { entity_type: 'BD_INVENTORY', entity_id: itemId } }),
          beforeDeniedUpdate,
          'La actualización fuera de alcance no debe escribir auditoría.'
        );
      }

      const updated = await request({
        path: '/api/inventory/' + itemId,
        method: 'PUT',
        cookie: assetManagerSession.cookie,
        csrfToken: assetManagerSession.csrfToken,
        body: scenario.updateFields,
      });
      assert.equal(updated.status, 200, JSON.stringify(updated.body));
      const storedAfterUpdate = await directDb.inventory_items.findUnique({ where: { id: itemId }, include });
      assert.equal(storedAfterUpdate[scenario.relation]?.[scenario.field], scenario.updatedValue);
      const auditRows = await directDb.activity_logs.findMany({
        where: { entity_type: 'BD_INVENTORY', entity_id: itemId, user_id: assetManager.id },
        orderBy: { id: 'asc' },
      });
      assert.deepEqual(auditRows.map(({ action }) => action), ['CREATE', 'UPDATE']);
      assert.equal(auditRows[0].new_values[scenario.relation]?.[scenario.field], scenario.initialValue);
      assert.equal(auditRows[1].old_values[scenario.relation]?.[scenario.field], scenario.initialValue);
      assert.equal(auditRows[1].new_values[scenario.relation]?.[scenario.field], scenario.updatedValue);
    }
  });

  await t.test('solicitud de creación, permisos efectivos y rechazo administrativo', async () => {
    const requesterLogin = await login(user.username);
    assert.equal(requesterLogin.status, 200);
    const requesterCookie = requesterLogin.cookie;
    const requestedBrandName = `PGIT Requested Brand ${suffix}`;
    fixture.creationRequestNames.push(requestedBrandName);
    const createRequest = await request({
      path: '/api/creation-requests',
      method: 'POST',
      cookie: requesterCookie,
      csrfToken: requesterLogin.body.csrfToken,
      body: {
        type: 'BRAND',
        payload: { name: requestedBrandName },
      },
    });
    trackCleanupId(fixture.creationRequestIds, createRequest.body?.id);
    const persistedRequest = await directDb.creation_requests.findMany({
      where: { requester_id: user.id, type: 'BRAND' },
      select: { id: true, payload: true },
      orderBy: { id: 'desc' },
      take: 20,
    }).then((rows) => rows.find(({ payload }) => payload?.name === requestedBrandName) ?? null);
    if (persistedRequest) trackCleanupId(fixture.creationRequestIds, persistedRequest.id);
    const requestId = persistedRequest?.id ?? Number(createRequest.body?.id);
    assert.equal(createRequest.status, 201, JSON.stringify(createRequest.body));
    assert.ok(Number.isInteger(requestId) && requestId > 0, 'La solicitud debe exponer o persistir su ID.');
    assert.equal(
      await directDb.creation_requests.count({ where: { id: requestId, requester_id: user.id } }),
      1
    );

    const ownRequests = await request({ path: '/api/creation-requests/mine', cookie: requesterCookie });
    assert.equal(ownRequests.status, 200);
    assert.ok(ownRequests.body.some((entry) => entry.id === requestId));

    const overridePermission = permissionsByCode.get('brands.read');
    await directDb.user_permissions.create({
      data: { id_user: user.id, id_permission: overridePermission.id, allow: false },
    });
    const sessionWithDeny = await request({ path: '/api/auth/session', cookie: requesterCookie });
    assert.equal(sessionWithDeny.status, 200);
    assert.equal(sessionWithDeny.body.usuario.permissions.includes('brands.read'), false);
    const deniedBrandName = `PGIT Denied Brand ${suffix}`;
    fixture.creationRequestNames.push(deniedBrandName);
    const deniedSecondRequest = await request({
      path: '/api/creation-requests',
      method: 'POST',
      cookie: requesterCookie,
      csrfToken: requesterLogin.body.csrfToken,
      body: {
        type: 'BRAND',
        payload: { name: deniedBrandName },
      },
    });
    trackCleanupId(fixture.creationRequestIds, deniedSecondRequest.body?.id);
    const persistedDeniedRequest = await directDb.creation_requests.findMany({
      where: { requester_id: user.id, type: 'BRAND' },
      select: { id: true, payload: true },
      orderBy: { id: 'desc' },
      take: 20,
    }).then((rows) => rows.find(({ payload }) => payload?.name === deniedBrandName) ?? null);
    if (persistedDeniedRequest) trackCleanupId(fixture.creationRequestIds, persistedDeniedRequest.id);
    assert.equal(deniedSecondRequest.status, 403);
    await directDb.user_permissions.delete({
      where: { id_user_id_permission: { id_user: user.id, id_permission: overridePermission.id } },
    });

    const reviewerLogin = await login(reviewer.username);
    assert.equal(reviewerLogin.status, 200);
    const reviewerList = await request({
      path: '/api/creation-requests?status=PENDING',
      cookie: reviewerLogin.cookie,
    });
    assert.equal(reviewerList.status, 200);
    assert.ok(reviewerList.body.some((entry) => entry.id === requestId));

    const rejected = await request({
      path: `/api/creation-requests/${requestId}/reject`,
      method: 'POST',
      cookie: reviewerLogin.cookie,
      csrfToken: reviewerLogin.body.csrfToken,
      body: { review_notes: 'Rechazo sintético de integración.' },
    });
    assert.equal(rejected.status, 200);
    assert.equal(rejected.body.status, 'REJECTED');
    assert.equal(
      (await directDb.creation_requests.findUnique({ where: { id: requestId } })).status,
      'REJECTED'
    );

    const approvedName = `PGIT Approved Brand ${suffix}`;
    fixture.creationRequestNames.push(approvedName);
    const approvalRequest = await request({
      path: '/api/creation-requests', method: 'POST', cookie: requesterCookie,
      csrfToken: requesterLogin.body.csrfToken,
      body: { type: 'BRAND', payload: { name: approvedName } },
    });
    trackCleanupId(fixture.creationRequestIds, approvalRequest.body?.id);
    assert.equal(approvalRequest.status, 201);
    const approvalId = approvalRequest.body.id;
    const noPermission = await request({
      path: `/api/creation-requests/${approvalId}/approve`, method: 'POST',
      cookie: requesterCookie, csrfToken: requesterLogin.body.csrfToken,
    });
    assert.equal(noPermission.status, 403);
    const approved = await request({
      path: `/api/creation-requests/${approvalId}/approve`, method: 'POST',
      cookie: reviewerLogin.cookie, csrfToken: reviewerLogin.body.csrfToken,
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.status, 'APPROVED');
    assert.equal((await directDb.creation_requests.findUnique({ where: { id: approvalId } })).reviewer_id, reviewer.id);
    assert.equal(await directDb.brands.count({ where: { name: approvedName } }), 1);
    const repeated = await request({
      path: `/api/creation-requests/${approvalId}/approve`, method: 'POST',
      cookie: reviewerLogin.cookie, csrfToken: reviewerLogin.body.csrfToken,
    });
    assert.equal(repeated.status, 409);
    assert.equal(await directDb.brands.count({ where: { name: approvedName } }), 1);
  });

  await t.test('incidencias rechazan payloads inválidos y exigen autenticación y permisos', async () => {
    const missingAuth = await request({ path: '/api/incidents' });
    assert.equal(missingAuth.status, 401);
    const viewerSession = tokenFor(viewer.id);
    const forbidden = await request({ path: '/api/incidents', cookie: viewerSession.cookie });
    assert.equal(forbidden.status, 403);

    const publicInvalid = await request({
      path: '/api/incidents/public',
      method: 'POST',
      body: {},
    });
    assert.equal(publicInvalid.status, 400);

    const authenticatedInvalid = await request({
      path: '/api/incidents',
      method: 'POST',
      cookie: loggedIn.cookie,
      csrfToken: loggedIn.body.csrfToken,
      body: {},
    });
    assert.equal(authenticatedInvalid.status, 400);
  });

  await t.test('ciclo API de incidencia: creación, asignación, alcance, consulta y resolución', () =>
    runIncidentWorkflow({
      request,
      directDb,
      tokenFor,
      loggedIn,
      user,
      scopedIncidentReader,
      technician,
      fixture,
      suffix,
      location,
      department,
      status,
      assignedStatus,
      resolvedStatus,
    })
  );

  await t.test('flujo HTTP de tóner usa ID central y evita SNMP cuando la impresora no tiene IP', async () => {
    let printerDevice = await directDb.devices.findUnique({ where: { name: 'Impresora' } });
    if (!printerDevice) {
      printerDevice = await directDb.devices.create({ data: { name: 'Impresora' } });
      fixture.deviceIds.push(printerDevice.id);
    }

    const printerBrand = await directDb.brands.create({
      data: { name: `PGIT Printer Brand ${suffix}`, catalog_type: 'TECHNOLOGY' },
    });
    fixture.brandIds.push(printerBrand.id);
    const printerModel = await directDb.models.create({
      data: {
        name: `PGIT Printer Model ${suffix}`,
        id_brand: printerBrand.id,
        id_device: printerDevice.id,
      },
    });
    fixture.modelIds.push(printerModel.id);
    const toner = await directDb.toners.create({
      data: { id_printer_model: printerModel.id, color: 'CYAN', toner_model: `PGIT-${suffix}` },
    });
    fixture.tonerIds.push(toner.id);
    const category = await directDb.categories.create({
      data: { name: `Solicitud de toner PGIT ${suffix}` },
    });
    fixture.categoryIds.push(category.id);

    const printerTag = `PGIT-PRINTER-${suffix}`;
    fixture.inventoryTags.push(printerTag);
    const inventoryItem = await directDb.inventory_items.create({
      data: {
        tag: printerTag,
        description: 'Impresora central sintética sin IP',
        id_ubication: location.id,
        id_department: department.id,
        id_status: status.id,
        asset_type_id: technology.id,
        extension_id: deviceExtension.id,
      },
    });
    fixture.inventoryItemIds.push(inventoryItem.id);
    const itemDevice = await directDb.inventory_item_devices.create({
      data: {
        item_id: inventoryItem.id,
        id_device: printerDevice.id,
        id_brand: printerBrand.id,
        id_model: printerModel.id,
        ip: null,
      },
    });

    const options = await request({
      path: `/api/incidents/toner-options?id_ubication=${location.id}&id_department=${department.id}`,
    });
    assert.equal(options.status, 200, JSON.stringify(options.body));
    assert.ok(options.body.printers.some((printer) => printer.id_printer_model === printerModel.id));

    const listed = await request({
      path: `/api/incidents/toner-printers?id_ubication=${location.id}&id_department=${department.id}&id_printer_model=${printerModel.id}`,
    });
    assert.equal(listed.status, 200, JSON.stringify(listed.body));
    const listedPrinter = listed.body.find((printer) => printer.id_item_device === itemDevice.id);
    assert.ok(listedPrinter, 'El lector HTTP debe listar la extensión central.');
    assert.equal(Object.hasOwn(listedPrinter, 'id'), false);
    assert.equal(listedPrinter.tag, printerTag);
    assert.equal(listedPrinter.available, false);

    const levels = await request({
      path: `/api/incidents/toner-printers/item:${itemDevice.id}/levels?id_ubication=${location.id}&id_department=${department.id}&id_printer_model=${printerModel.id}`,
    });
    assert.equal(levels.status, 200, JSON.stringify(levels.body));
    assert.equal(levels.body.status, 'unavailable');
    assert.deepEqual(levels.body.supplies, []);
    assert.equal(Object.hasOwn(levels.body, 'ip'), false);

    const created = await request({
      path: '/api/incidents/public',
      method: 'POST',
      body: {
        reporter_name: `PG Toner Reporter ${suffix}`,
        email: null,
        id_ubication: location.id,
        id_department: department.id,
        id_category: category.id,
        id_printer_model: printerModel.id,
        id_item_device: itemDevice.id,
        id_toner: toner.id,
        toner_color: 'CYAN',
        description: `Solicitud de tóner para ${printerTag}`,
      },
    });
    assert.equal(created.status, 200, JSON.stringify(created.body));
    const incidentId = Number(created.body.id_incident);
    assert.ok(Number.isInteger(incidentId) && incidentId > 0);
    fixture.incidentIds.push(incidentId);
    const stored = await directDb.bd_incidents.findUnique({ where: { id: incidentId } });
    assert.match(stored.description, new RegExp(`Marbete: ${printerTag}`));
    assert.doesNotMatch(stored.description, /\[IP impresora \(soporte\):/);
  });
});
