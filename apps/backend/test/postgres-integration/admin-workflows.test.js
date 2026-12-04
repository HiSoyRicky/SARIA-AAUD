import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { validateDisposableDatabaseUrl } from '../../scripts/postgres-integration-safety.js';

const databaseUrl = process.env.AAUD_TEST_DATABASE_URL;
if (databaseUrl) {
  validateDisposableDatabaseUrl(databaseUrl);
  if (
    process.env.DATABASE_URL !== databaseUrl ||
    process.env.NODE_ENV !== 'test' ||
    Buffer.byteLength(process.env.JWT_SECRET || '') < 32
  ) {
    throw new Error('Ejecuta estas pruebas con el runner test:postgres y su secreto efímero.');
  }
}

const options = {
  skip: databaseUrl ? false : 'Define AAUD_TEST_DATABASE_URL para usar PostgreSQL desechable.',
  timeout: 120_000,
};

test('flujos HTTP de administración: roles, usuarios, permisos, marcas y tóners', options, async (t) => {
  const fixture = {
    roleIds: [],
    roleNames: [],
    userIds: [],
    usernames: [],
    permissionIdsCreated: [],
    brandIds: [],
    brandNames: [],
    deviceIds: [],
    deviceNames: [],
    modelIds: [],
    modelNames: [],
    tonerIds: [],
    tonerModels: [],
  };
  let directDb;
  let appPrisma;
  let server;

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
      const [users, roles, brands, devices, models, toners] = await Promise.all([
        fixture.usernames.length
          ? directDb.users.findMany({ where: { username: { in: fixture.usernames } }, select: { id: true } })
          : [],
        fixture.roleNames.length
          ? directDb.roles.findMany({ where: { name: { in: fixture.roleNames } }, select: { id: true } })
          : [],
        fixture.brandNames.length
          ? directDb.brands.findMany({ where: { name: { in: fixture.brandNames } }, select: { id: true } })
          : [],
        fixture.deviceNames.length
          ? directDb.devices.findMany({ where: { name: { in: fixture.deviceNames } }, select: { id: true } })
          : [],
        fixture.modelNames.length
          ? directDb.models.findMany({ where: { name: { in: fixture.modelNames } }, select: { id: true } })
          : [],
        fixture.tonerModels.length
          ? directDb.toners.findMany({ where: { toner_model: { in: fixture.tonerModels } }, select: { id: true } })
          : [],
      ]);
      const userIds = [...new Set([...fixture.userIds, ...users.map(({ id }) => id)])];
      const roleIds = [...new Set([...fixture.roleIds, ...roles.map(({ id }) => id)])];
      const brandIds = [...new Set([...fixture.brandIds, ...brands.map(({ id }) => id)])];
      const deviceIds = [...new Set([...fixture.deviceIds, ...devices.map(({ id }) => id)])];
      const modelIds = [...new Set([...fixture.modelIds, ...models.map(({ id }) => id)])];
      const tonerIds = [...new Set([...fixture.tonerIds, ...toners.map(({ id }) => id)])];

      if (userIds.length) {
        await directDb.activity_logs.deleteMany({ where: { user_id: { in: userIds } } });
        await directDb.user_permissions.deleteMany({ where: { id_user: { in: userIds } } });
      }
      if (roleIds.length) await directDb.role_permissions.deleteMany({ where: { id_role: { in: roleIds } } });
      if (tonerIds.length) {
        await directDb.toner_movements.deleteMany({ where: { id_toner: { in: tonerIds } } });
        await directDb.toner_stock.deleteMany({ where: { id_toner: { in: tonerIds } } });
        await directDb.toners.deleteMany({ where: { id: { in: tonerIds } } });
      }
      if (userIds.length) await directDb.users.deleteMany({ where: { id: { in: userIds } } });
      if (roleIds.length) await directDb.roles.deleteMany({ where: { id: { in: roleIds } } });
      if (modelIds.length) await directDb.models.deleteMany({ where: { id: { in: modelIds } } });
      if (deviceIds.length) await directDb.devices.deleteMany({ where: { id: { in: deviceIds } } });
      if (brandIds.length) await directDb.brands.deleteMany({ where: { id: { in: brandIds } } });
      if (fixture.permissionIdsCreated.length) {
        await directDb.permissions.deleteMany({ where: { id: { in: fixture.permissionIdsCreated } } });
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
  const password = `PGIT-${randomUUID()}-Strong!`;
  const passwordHash = await bcryptModule.default.hash(password, 10);
  const adminRoleName = `pgit-admin-${suffix}`;
  const limitedRoleName = `pgit-limited-${suffix}`;
  const targetRoleName = `pgit-target-${suffix}`;
  fixture.roleNames.push(adminRoleName, limitedRoleName, targetRoleName);

  const [adminRole, limitedRole, targetRole] = await Promise.all([
    directDb.roles.create({ data: { name: adminRoleName } }),
    directDb.roles.create({ data: { name: limitedRoleName } }),
    directDb.roles.create({ data: { name: targetRoleName } }),
  ]);
  fixture.roleIds.push(adminRole.id, limitedRole.id, targetRole.id);

  const adminCodes = [
    'roles.read', 'roles.create', 'roles.update', 'roles.delete',
    'users.read', 'users.create', 'users.update', 'users.update_password', 'users.delete',
    'permissions.read', 'permissions.assign',
    'brands.read', 'brands.create', 'brands.update', 'brands.delete',
    'toners.read', 'toners.create', 'toners.update', 'toners.delete',
  ];
  const limitedCodes = ['roles.read', 'permissions.read', 'permissions.assign'];
  const permissionByCode = new Map();
  for (const code of new Set([...adminCodes, ...limitedCodes, 'users.delete'])) {
    const separator = code.lastIndexOf('.');
    const module = code.slice(0, separator);
    const action = code.slice(separator + 1);
    let permission = await directDb.permissions.findUnique({ where: { module_action: { module, action } } });
    if (!permission) {
      permission = await directDb.permissions.create({ data: { module, action } });
      fixture.permissionIdsCreated.push(permission.id);
    }
    permissionByCode.set(code, permission);
  }

  for (const [roleId, codes] of [[adminRole.id, adminCodes], [limitedRole.id, limitedCodes]]) {
    await directDb.role_permissions.createMany({
      data: codes.map((code) => ({ id_role: roleId, id_permission: permissionByCode.get(code).id })),
    });
  }

  const adminUsername = `pgit-admin-${suffix}`;
  const limitedUsername = `pgit-limited-${suffix}`;
  fixture.usernames.push(adminUsername, limitedUsername);
  const [adminUser, limitedUser] = await Promise.all([
    directDb.users.create({
      data: {
        username: adminUsername,
        nombre_completo: `PG Integration Admin ${suffix}`,
        password: passwordHash,
        active: true,
        must_change_password: false,
        id_rol: adminRole.id,
      },
    }),
    directDb.users.create({
      data: {
        username: limitedUsername,
        nombre_completo: `PG Integration Limited ${suffix}`,
        password: passwordHash,
        active: true,
        must_change_password: false,
        id_rol: limitedRole.id,
      },
    }),
  ]);
  fixture.userIds.push(adminUser.id, limitedUser.id);

  server = createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const apiBaseUrl = `http://127.0.0.1:${server.address().port}`;
  const origin = new URL(process.env.FRONTEND_URL || 'http://127.0.0.1:5173').origin;
  const readBody = async (response) => {
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  };
  const request = async ({ path, method = 'GET', body, cookie, csrfToken }) => {
    const headers = { Origin: origin };
    if (cookie) headers.Cookie = cookie;
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${apiBaseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { response, status: response.status, body: await readBody(response) };
  };
  const login = async (username) => {
    const result = await request({
      path: '/api/auth/login',
      method: 'POST',
      body: { username, password },
    });
    const setCookie = result.response.headers.get('set-cookie') || '';
    const cookie = setCookie.match(/(?:^|,\s*)(aaud-session=[^;,]+)/)?.[1];
    return { ...result, cookie };
  };
  const tokenFor = (userId) => {
    const csrfToken = randomUUID();
    const token = jwtModule.default.sign(
      { id: userId, type: 'user', csrf: csrfToken },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: '10m', issuer: 'aaud-api', audience: 'aaud-web' }
    );
    return { cookie: `aaud-session=${encodeURIComponent(token)}`, csrfToken };
  };

  const adminLogin = await login(adminUsername);
  assert.equal(adminLogin.status, 200);
  assert.ok(adminLogin.cookie);
  const limitedSession = tokenFor(limitedUser.id);

  await t.test('roles: listado, alta, edición, validación y eliminación', async () => {
    const unauthenticated = await request({ path: '/api/roles' });
    assert.equal(unauthenticated.status, 401);

    const created = await request({
      path: '/api/roles', method: 'POST', cookie: adminLogin.cookie, csrfToken: adminLogin.body.csrfToken,
      body: { name: `PGIT Role ${suffix}` },
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const roleId = Number(created.body.id);
    assert.ok(Number.isInteger(roleId) && roleId > 0);
    fixture.roleIds.push(roleId);
    fixture.roleNames.push(created.body.name);

    const list = await request({ path: '/api/roles', cookie: adminLogin.cookie });
    assert.equal(list.status, 200);
    assert.ok(list.body.some(({ id }) => id === roleId));

    const updatedName = `PGIT Renamed ${suffix}`;
    const updated = await request({
      path: `/api/roles/${roleId}`, method: 'PUT', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken, body: { name: updatedName },
    });
    assert.equal(updated.status, 200);
    fixture.roleNames.push(updatedName);
    assert.equal((await directDb.roles.findUnique({ where: { id: roleId } })).name, updatedName);

    const invalid = await request({
      path: `/api/roles/${roleId}`, method: 'PUT', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken, body: { name: '   ' },
    });
    assert.equal(invalid.status, 400);
    const removed = await request({
      path: `/api/roles/${roleId}`, method: 'DELETE', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken,
    });
    assert.equal(removed.status, 200);
    fixture.roleIds = fixture.roleIds.filter((id) => id !== roleId);
  });

  await t.test('permisos: consulta efectiva, asignación por rol/usuario y bloqueo de escalamiento', async () => {
    const overview = await request({ path: '/api/permissions', cookie: adminLogin.cookie });
    assert.equal(overview.status, 200);
    assert.ok(overview.body.permissions.some(({ code }) => code === 'users.read'));

    const assignedRolePermissions = await request({
      path: `/api/permissions/roles/${targetRole.id}`, cookie: adminLogin.cookie,
    });
    assert.equal(assignedRolePermissions.status, 200);
    assert.equal(assignedRolePermissions.body.name, targetRoleName);

    const roleUpdate = await request({
      path: `/api/permissions/roles/${targetRole.id}`, method: 'PUT', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken,
      body: { permissions: ['users.read', 'users.create'] },
    });
    assert.equal(roleUpdate.status, 200, JSON.stringify(roleUpdate.body));
    assert.deepEqual(new Set(roleUpdate.body.permissions), new Set(['users.read', 'users.create']));
    const persistedRolePermissions = await directDb.role_permissions.findMany({
      where: { id_role: targetRole.id }, include: { permission: true },
    });
    assert.deepEqual(
      new Set(persistedRolePermissions.map(({ permission }) => `${permission.module}.${permission.action}`)),
      new Set(['users.read', 'users.create'])
    );

    const forbiddenList = await request({ path: '/api/users', cookie: limitedSession.cookie });
    assert.equal(forbiddenList.status, 403);
    const escalation = await request({
      path: `/api/permissions/roles/${targetRole.id}`, method: 'PUT', cookie: limitedSession.cookie,
      csrfToken: limitedSession.csrfToken, body: { permissions: ['users.delete'] },
    });
    assert.equal(escalation.status, 403);
    assert.equal(escalation.body.code, 'PERMISSION_PRIVILEGE_ESCALATION');
  });

  let createdUser;
  let createdUsername;
  await t.test('usuarios: validación, alta, búsqueda, edición y cambio de contraseña', async () => {
    const weakPassword = await request({
      path: '/api/users', method: 'POST', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken,
      body: {
        username: `pgit_bad_${suffix}`, password: 'weak', nombre_completo: 'Invalid',
        email: `bad-${suffix}@example.test`, id_rol: targetRole.id,
      },
    });
    assert.equal(weakPassword.status, 400);

    createdUsername = `pgit_user_${suffix}`;
    fixture.usernames.push(createdUsername);
    const created = await request({
      path: '/api/users', method: 'POST', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken,
      body: {
        username: createdUsername, password, nombre_completo: `PGIT User ${suffix}`,
        email: `pgit-${suffix}@example.test`, id_rol: targetRole.id,
      },
    });
    assert.equal(created.status, 200, JSON.stringify(created.body));
    createdUser = await directDb.users.findFirst({ where: { username: createdUsername } });
    assert.ok(createdUser);
    fixture.userIds.push(createdUser.id);
    assert.equal(createdUser.must_change_password, true);

    const search = await request({
      path: `/api/users/search?q=${encodeURIComponent(createdUsername)}`, cookie: adminLogin.cookie,
    });
    assert.equal(search.status, 200);
    assert.ok(search.body.some(({ id }) => id === createdUser.id));
    const edit = await request({
      path: `/api/users/${createdUser.id}`, method: 'PUT', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken, body: { nombre_completo: `PGIT Updated ${suffix}` },
    });
    assert.equal(edit.status, 200);
    assert.equal((await directDb.users.findUnique({ where: { id: createdUser.id } })).nombre_completo, `PGIT Updated ${suffix}`);

    const passwordUpdate = await request({
      path: `/api/users/${createdUser.id}/password`, method: 'PUT', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken, body: { newPassword: password, requirePasswordChange: false },
    });
    assert.equal(passwordUpdate.status, 200);
    const userAfterPasswordUpdate = await directDb.users.findUnique({ where: { id: createdUser.id } });
    assert.equal(userAfterPasswordUpdate.must_change_password, false);
    assert.equal(await bcryptModule.default.compare(password, userAfterPasswordUpdate.password), true);
  });

  await t.test('overrides por usuario prevalecen sobre el rol y protegen el historial', async () => {
    const userPermissions = await request({
      path: `/api/permissions/users/${createdUser.id}`, cookie: adminLogin.cookie,
    });
    assert.equal(userPermissions.status, 200);
    assert.deepEqual(new Set(userPermissions.body.rolePermissions), new Set(['users.create', 'users.read']));

    const updated = await request({
      path: `/api/permissions/users/${createdUser.id}`, method: 'PUT', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken,
      body: { grants: ['users.update'], denies: ['users.read'] },
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.ok(updated.body.effectivePermissions.includes('users.update'));
    assert.ok(!updated.body.effectivePermissions.includes('users.read'));
    const persistedOverrides = await directDb.user_permissions.findMany({
      where: { id_user: createdUser.id }, include: { permission: true },
    });
    assert.deepEqual(
      new Map(persistedOverrides.map(({ permission, allow }) => [`${permission.module}.${permission.action}`, allow])),
      new Map([['users.update', true], ['users.read', false]])
    );

    const targetLogin = await login(createdUsername);
    assert.equal(targetLogin.status, 200);
    const currentPermissions = await request({ path: '/api/permissions/me', cookie: targetLogin.cookie });
    assert.equal(currentPermissions.status, 200);
    assert.ok(currentPermissions.body.permissions.includes('users.update'));
    assert.ok(!currentPermissions.body.permissions.includes('users.read'));
    assert.equal((await request({ path: '/api/users', cookie: targetLogin.cookie })).status, 403);

    const protectedDelete = await request({
      path: `/api/users/${createdUser.id}`, method: 'DELETE', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken,
    });
    assert.equal(protectedDelete.status, 409, 'Los overrides existentes deben proteger el historial del usuario.');
  });

  await t.test('marcas y tóners: altas, edición, listado, validación y eliminación', async () => {
    const brandName = `PGIT Catalog ${suffix}`;
    fixture.brandNames.push(brandName);
    const invalidBrand = await request({
      path: '/api/brands', method: 'POST', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken, body: { name: '   ' },
    });
    assert.equal(invalidBrand.status, 400);

    const brand = await request({
      path: '/api/brands', method: 'POST', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken, body: { name: brandName },
    });
    assert.equal(brand.status, 201, JSON.stringify(brand.body));
    const brandRow = await directDb.brands.findFirst({ where: { name: brandName } });
    assert.ok(brandRow);
    fixture.brandIds.push(brandRow.id);
    const brandEditName = `${brandName} Edit`;
    fixture.brandNames.push(brandEditName);
    const brandEdit = await request({
      path: `/api/brands/${brandRow.id}`, method: 'PUT', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken, body: { name: brandEditName },
    });
    assert.equal(brandEdit.status, 200);
    assert.equal((await directDb.brands.findUnique({ where: { id: brandRow.id } })).name, brandEditName);
    const listedBrands = await request({ path: '/api/brands', cookie: adminLogin.cookie });
    assert.equal(listedBrands.status, 200);
    assert.ok(listedBrands.body.some(({ id }) => id === brandRow.id));
    const brandDelete = await request({
      path: `/api/brands/${brandRow.id}`, method: 'DELETE', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken,
    });
    assert.equal(brandDelete.status, 200);
    fixture.brandIds = fixture.brandIds.filter((id) => id !== brandRow.id);

    const deviceName = `PGIT Printer ${suffix}`;
    const modelName = `PGIT Printer Model ${suffix}`;
    const printerBrandName = `PGIT Printer Brand ${suffix}`;
    fixture.deviceNames.push(deviceName);
    fixture.modelNames.push(modelName);
    fixture.brandNames.push(printerBrandName);
    const printerDevice = await directDb.devices.create({ data: { name: deviceName } });
    fixture.deviceIds.push(printerDevice.id);
    const printerBrand = await directDb.brands.create({ data: { name: printerBrandName } });
    fixture.brandIds.push(printerBrand.id);
    const printerModel = await directDb.models.create({
      data: { name: modelName, id_brand: printerBrand.id, id_device: printerDevice.id },
    });
    fixture.modelIds.push(printerModel.id);

    const invalidToner = await request({
      path: '/api/toners', method: 'POST', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken,
      body: { id_printer_model: printerModel.id, toner_model: `PGIT-${suffix}`, color: 'INVALID' },
    });
    assert.equal(invalidToner.status, 400);

    const tonerModel = `PGIT-${suffix}`;
    fixture.tonerModels.push(tonerModel);
    const toner = await request({
      path: '/api/toners', method: 'POST', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken,
      body: { id_printer_model: printerModel.id, toner_model: tonerModel, color: 'BLACK', min_stock: 2 },
    });
    assert.equal(toner.status, 201, JSON.stringify(toner.body));
    const tonerRow = await directDb.toners.findFirst({ where: { toner_model: tonerModel } });
    assert.ok(tonerRow);
    fixture.tonerIds.push(tonerRow.id);

    const listedToners = await request({ path: '/api/toners', cookie: adminLogin.cookie });
    assert.equal(listedToners.status, 200);
    assert.ok(listedToners.body.some(({ id }) => id === tonerRow.id));
    const tonerEdit = await request({
      path: `/api/toners/${tonerRow.id}`, method: 'PUT', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken, body: { min_stock: 4 },
    });
    assert.equal(tonerEdit.status, 200);
    assert.equal((await directDb.toners.findUnique({ where: { id: tonerRow.id } })).min_stock, 4);
    const tonerDelete = await request({
      path: `/api/toners/${tonerRow.id}`, method: 'DELETE', cookie: adminLogin.cookie,
      csrfToken: adminLogin.body.csrfToken,
    });
    assert.equal(tonerDelete.status, 200);
    fixture.tonerIds = fixture.tonerIds.filter((id) => id !== tonerRow.id);
  });
});
