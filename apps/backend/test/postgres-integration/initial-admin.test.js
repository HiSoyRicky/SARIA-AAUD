import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import bcrypt from 'bcrypt';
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

test(
  'administrador inicial: crea cuenta sintética, autentica y rechaza duplicados sin sobrescribir',
  {
    skip: databaseUrl ? false : 'Define AAUD_TEST_DATABASE_URL para usar PostgreSQL desechable.',
    timeout: 120_000,
  },
  async (t) => {
    const { PrismaClient } = await import('@prisma/client');
    const { prisma } = await import('../../src/config/prisma.js');
    const { createInitialAdmin } = await import('../../src/modules/auth/initial-admin.service.js');
    const authService = await import('../../src/modules/auth/auth.service.js');
    const { PERMISSION_CODES } = await import('../../src/common/rbac/permissions.catalog.js');
    const directDb = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    await directDb.$connect();

    const suffix = randomUUID().replaceAll('-', '').slice(0, 12);
    const username = `initial-admin-${suffix}`;
    const fullName = `Synthetic Initial Admin ${suffix}`;
    const password = `Aa9-${randomUUID()}!`;
    const duplicateRoleName = `initial-admin-test-${suffix}`;
    const duplicateUsername = `initial-duplicate-${suffix}`;
    const duplicateFullName = `Synthetic Duplicate ${suffix}`;
    let duplicateRoleId;
    let duplicateUserId;
    let createdUserId;

    t.after(async () => {
      try {
        const createdUser = createdUserId
          ? await directDb.users.findUnique({ where: { id: createdUserId } })
          : await directDb.users.findFirst({
              where: { username, nombre_completo: fullName },
              orderBy: { id: 'desc' },
            });
        const duplicateUser = duplicateUserId
          ? await directDb.users.findUnique({ where: { id: duplicateUserId } })
          : null;
        const usersToDelete = [createdUser, duplicateUser].filter(Boolean);

        for (const user of usersToDelete) {
          await directDb.activity_logs.deleteMany({ where: { user_id: user.id } });
          await directDb.user_permissions.deleteMany({ where: { id_user: user.id } });
          await directDb.users.deleteMany({
            where: { id: user.id, username: user.id === createdUser?.id ? username : duplicateUsername },
          });
        }
        if (duplicateRoleId) {
          await directDb.role_permissions.deleteMany({ where: { id_role: duplicateRoleId } });
          await directDb.roles.deleteMany({ where: { id: duplicateRoleId, name: duplicateRoleName } });
        }
      } finally {
        await Promise.allSettled([directDb.$disconnect(), prisma.$disconnect()]);
      }
    });

    const target = await directDb.$queryRaw`
      SELECT current_database() AS database_name
    `;
    assert.equal(target[0]?.database_name, 'aaud_test', 'La prueba solo puede usar aaud_test.');

    const preexisting = await directDb.users.findFirst({ where: { username }, select: { id: true } });
    assert.equal(preexisting, null, 'El username sintético no debe existir antes de la prueba.');

    const duplicateRole = await directDb.roles.create({ data: { name: duplicateRoleName } });
    duplicateRoleId = duplicateRole.id;
    const duplicatePassword = `Dd8-${randomUUID()}!`;
    const duplicateUser = await directDb.users.create({
      data: {
        username: duplicateUsername,
        nombre_completo: duplicateFullName,
        password: await bcrypt.hash(duplicatePassword, 10),
        active: true,
        must_change_password: false,
        id_rol: duplicateRole.id,
      },
      select: { id: true, password: true },
    });
    duplicateUserId = duplicateUser.id;

    await assert.rejects(
      createInitialAdmin({ username: duplicateUsername, nombre_completo: duplicateFullName, password }),
      /ya existe/i
    );
    const duplicateAfter = await directDb.users.findUnique({
      where: { id: duplicateUser.id },
      select: { username: true, password: true, id_rol: true },
    });
    assert.deepEqual(duplicateAfter, {
      username: duplicateUsername,
      password: duplicateUser.password,
      id_rol: duplicateRole.id,
    });

    const created = await createInitialAdmin({ username, nombre_completo: fullName, password });
    createdUserId = created.id;
    assert.equal(created.authenticationVerified, true);
    assert.equal(created.username, username);
    assert.equal(created.roleName, 'Administrador');

    const stored = await directDb.users.findUnique({
      where: { id: created.id },
      select: { id: true, username: true, nombre_completo: true, password: true, active: true, must_change_password: true, id_rol: true },
    });
    assert.equal(stored.username, username);
    assert.equal(stored.nombre_completo, fullName);
    assert.equal(stored.active, true);
    assert.equal(stored.must_change_password, true);
    assert.notEqual(stored.password, password);
    assert.equal(await bcrypt.compare(password, stored.password), true);

    const assignedPermissions = await directDb.role_permissions.findMany({
      where: { id_role: stored.id_rol },
      select: { permission: { select: { module: true, action: true } } },
    });
    const assignedCodes = assignedPermissions
      .map(({ permission }) => `${permission.module}.${permission.action}`)
      .sort();
    assert.deepEqual(assignedCodes, [...PERMISSION_CODES].sort());

    const authenticated = await authService.login({ username, password });
    assert.equal(authenticated.usuario.id, created.id);
    assert.equal(authenticated.usuario.role_name, 'Administrador');
    assert.equal(authenticated.usuario.must_change_password, true);

    await assert.rejects(
      createInitialAdmin({
        username: `another-admin-${suffix}`,
        nombre_completo: `Second Synthetic Admin ${suffix}`,
        password,
      }),
      /ya existe una cuenta con rol de administrador/i
    );
    const unchanged = await directDb.users.findUnique({
      where: { id: created.id },
      select: { username: true, password: true, id_rol: true },
    });
    assert.deepEqual(unchanged, {
      username,
      password: stored.password,
      id_rol: stored.id_rol,
    });
  }
);
