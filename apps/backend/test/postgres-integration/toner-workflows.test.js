import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import test from 'node:test';
import { validateDisposableDatabaseUrl } from '../../scripts/postgres-integration-safety.js';

const databaseUrl = process.env.AAUD_TEST_DATABASE_URL;
if (databaseUrl) {
  validateDisposableDatabaseUrl(databaseUrl);
  if (process.env.DATABASE_URL !== databaseUrl || process.env.NODE_ENV !== 'test' ||
      process.env.AAUD_POSTGRES_INTEGRATION_PRELOAD !== '1' ||
      process.env.MAIL_HOST !== '127.0.0.1' || process.env.MAIL_PORT !== '1' ||
      Buffer.byteLength(process.env.JWT_SECRET || '') < 32) {
    throw new Error('El flujo de tóner requiere el preload de prueba y SMTP aislado.');
  }
}

test('movimientos de tóner: permisos, saldo, validación y listado HTTP', {
  skip: databaseUrl ? false : 'Requiere PostgreSQL desechable aaud_test.',
  timeout: 120_000,
}, async (t) => {
  const { PrismaClient } = await import('@prisma/client');
  const db = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
  let appPrisma;
  let server;
  const fixture = { roleIds: [], userIds: [], permissionIds: [], tonerIds: [], locationIds: [], departmentIds: [] };
  t.after(async () => {
    if (server?.listening) {
      server.closeAllConnections();
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
    if (fixture.userIds.length) await db.activity_logs.deleteMany({ where: { user_id: { in: fixture.userIds } } });
    if (fixture.tonerIds.length) {
      const movements = await db.toner_movements.findMany({ where: { id_toner: { in: fixture.tonerIds } }, select: { id: true } });
      const stock = await db.toner_stock.findMany({ where: { id_toner: { in: fixture.tonerIds } }, select: { id: true } });
      await db.activity_logs.deleteMany({ where: { OR: [
        { entity_type: 'TONER_MOVEMENTS', entity_id: { in: movements.map(({ id }) => id) } },
        { entity_type: 'TONER_STOCK', entity_id: { in: stock.map(({ id }) => id) } },
      ] } });
      await db.toner_movements.deleteMany({ where: { id_toner: { in: fixture.tonerIds } } });
      await db.toner_stock.deleteMany({ where: { id_toner: { in: fixture.tonerIds } } });
      await db.toners.deleteMany({ where: { id: { in: fixture.tonerIds } } });
    }
    if (fixture.userIds.length) await db.users.deleteMany({ where: { id: { in: fixture.userIds } } });
    if (fixture.roleIds.length) {
      await db.role_permissions.deleteMany({ where: { id_role: { in: fixture.roleIds } } });
      await db.roles.deleteMany({ where: { id: { in: fixture.roleIds } } });
    }
    if (fixture.permissionIds.length) await db.permissions.deleteMany({ where: { id: { in: fixture.permissionIds } } });
    if (fixture.departmentIds.length) await db.departments.deleteMany({ where: { id: { in: fixture.departmentIds } } });
    if (fixture.locationIds.length) await db.ubications.deleteMany({ where: { id: { in: fixture.locationIds } } });
    await Promise.allSettled([db.$disconnect(), appPrisma?.$disconnect()]);
  });

  await db.$connect();
  assert.equal((await db.$queryRaw`SELECT current_database() AS name`)[0].name, 'aaud_test');
  const [{ default: app }, { prisma }, { default: jwt }] = await Promise.all([
    import('../../src/app.js'), import('../../src/config/prisma.js'), import('jsonwebtoken'),
  ]);
  appPrisma = prisma;
  const suffix = randomUUID().replaceAll('-', '').slice(0, 10);
  const operatorRole = await db.roles.create({ data: { name: `pgit-toner-op-${suffix}` } });
  fixture.roleIds.push(operatorRole.id);
  const limitedRole = await db.roles.create({ data: { name: `pgit-toner-no-${suffix}` } });
  fixture.roleIds.push(limitedRole.id);
  for (const action of ['read', 'create']) {
    let permission = await db.permissions.findUnique({ where: { module_action: { module: 'toner_movements', action } } });
    if (!permission) {
      permission = await db.permissions.create({ data: { module: 'toner_movements', action } });
      fixture.permissionIds.push(permission.id);
    }
    await db.role_permissions.create({ data: { id_role: operatorRole.id, id_permission: permission.id } });
  }
  const operator = await db.users.create({ data: { username: `pgit-top-${suffix}`, nombre_completo: `PG Toner ${suffix}`, id_rol: operatorRole.id, active: true } });
  fixture.userIds.push(operator.id);
  const limited = await db.users.create({ data: { username: `pgit-tno-${suffix}`, nombre_completo: `PG Limited ${suffix}`, id_rol: limitedRole.id, active: true } });
  fixture.userIds.push(limited.id);
  const location = await db.ubications.create({ data: { name: `PG Toner ${suffix}` } });
  fixture.locationIds.push(location.id);
  const department = await db.departments.create({ data: { name: `PG Toner ${suffix}`, id_ubication: location.id } });
  fixture.departmentIds.push(department.id);
  const toner = await db.toners.create({ data: { toner_model: `PGT-${suffix}`, color: 'BLACK' } });
  fixture.tonerIds.push(toner.id);
  server = createServer(app);
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const api = `http://127.0.0.1:${server.address().port}/api/toner-movements`;
  const token = (id) => {
    const csrf = randomUUID();
    const signed = jwt.sign({ id, type: 'user', csrf }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '10m', issuer: 'aaud-api', audience: 'aaud-web' });
    return { csrf, cookie: `aaud-session=${encodeURIComponent(signed)}` };
  };
  const operatorSession = token(operator.id);
  const limitedSession = token(limited.id);
  const request = async (session, body, query = '') => {
    const response = await fetch(`${api}${query}`, {
      method: body ? 'POST' : 'GET',
      headers: { Origin: 'http://127.0.0.1:5173', ...(session ? { Cookie: session.cookie, 'X-CSRF-Token': session.csrf } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, body: await response.json() };
  };
  const body = { id_toner: toner.id, movement_type: 'IN', quantity: 4 };
  assert.equal((await request(null, body)).status, 401);
  assert.equal((await request(limitedSession, body)).status, 403);
  assert.equal((await request(limitedSession, null)).status, 403);
  assert.equal((await db.toner_movements.count({ where: { id_toner: toner.id } })), 0);
  const inbound = await request(operatorSession, body);
  assert.equal(inbound.status, 200);
  assert.equal(inbound.body.movement.new_stock, 4);
  const outgoing = { id_toner: toner.id, movement_type: 'OUT', quantity: 2, id_ubication: location.id, id_department: department.id, receiver_name: 'Receptor Prueba' };
  assert.equal((await request(operatorSession, { ...outgoing, quantity: 5 })).status, 400);
  assert.equal((await db.toner_stock.findUnique({ where: { id_toner: toner.id } })).quantity, 4);
  const outbound = await request(operatorSession, outgoing);
  assert.equal(outbound.status, 200);
  assert.equal(outbound.body.movement.new_stock, 2);
  const adjustment = await request(operatorSession, { id_toner: toner.id, movement_type: 'ADJUSTMENT', quantity: 3, reference: 'Ajuste de prueba sintético' });
  assert.equal(adjustment.status, 200);
  assert.equal((await db.toner_stock.findUnique({ where: { id_toner: toner.id } })).quantity, 3);
  const stored = await db.toner_movements.findMany({ where: { id_toner: toner.id }, orderBy: { id: 'asc' } });
  assert.deepEqual(stored.map(({ movement_type, previous_stock, new_stock }) => [movement_type, previous_stock, new_stock]), [['IN', 0, 4], ['OUT', 4, 2], ['ADJUSTMENT', 2, 3]]);
  const listed = await request(operatorSession, null, `?id_toner=${toner.id}&movement_type=OUT&page=1&limit=1`);
  assert.equal(listed.status, 200);
  assert.equal(listed.body.total, 1);
  assert.equal(listed.body.data[0].id, outbound.body.movement.id);
});
