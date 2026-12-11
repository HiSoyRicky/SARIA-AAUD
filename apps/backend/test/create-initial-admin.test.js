import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import {
  assertLocalDevelopmentDatabase,
  InitialAdminCliError,
  parseLocalDevelopmentDatabaseUrl,
  readHidden,
  runInitialAdminCli,
} from '../scripts/create-initial-admin.js';
import {
  createInitialAdmin,
  InitialAdminError,
} from '../src/modules/auth/initial-admin.service.js';
import { PERMISSION_CODES } from '../src/common/rbac/permissions.catalog.js';

const validInput = {
  username: '  AAUD-Admin  ',
  nombre_completo: 'Administrador Local',
  password: 'LocalAdmin9!',
};

function makeDependencies({ roles = [], register = null, login = null } = {}) {
  let currentRoles = roles.map((role) => ({ ...role }));
  const calls = { roleCreate: 0, register: 0, login: 0, permissionAssignments: [] };
  return {
    calls,
    auth: {
      async register(payload) {
        calls.register += 1;
        if (register) return register(payload);
        return { usuario: { id: 41, username: payload.username } };
      },
      async login(payload) {
        calls.login += 1;
        if (login) return login(payload);
        return {
          usuario: { id: 41, role_name: 'Administrador' },
          token: 'discarded-test-token',
          csrfToken: 'discarded-test-csrf',
        };
      },
    },
    roles: {
      async getAll() {
        return currentRoles.map((role) => ({ ...role }));
      },
      async create({ name }) {
        calls.roleCreate += 1;
        const role = { id: 9, name, users_count: 0, permissions_count: 0 };
        currentRoles = [...currentRoles, role];
        return { ...role };
      },
    },
    users: {
      async getRoles() {
        return currentRoles.map(({ id, name }) => ({ id, name }));
      },
    },
    permissions: {
      async setRolePermissionsByCodes(input) {
        calls.permissionAssignments.push(input);
      },
    },
  };
}

test('crea el rol canónico solo si falta y verifica login sin devolver token', async () => {
  const dependencies = makeDependencies();
  let registration;
  let login;
  dependencies.auth.register = async (payload) => {
    registration = payload;
    return { usuario: { id: 41, username: payload.username } };
  };
  dependencies.auth.login = async (payload) => {
    login = payload;
    return {
      usuario: { id: 41, role_name: 'Administrador' },
      token: 'discarded-test-token',
      csrfToken: 'discarded-test-csrf',
    };
  };

  const result = await createInitialAdmin(validInput, dependencies);

  assert.equal(dependencies.calls.roleCreate, 1);
  assert.equal(registration.username, 'aaud-admin');
  assert.equal(registration.password, validInput.password);
  assert.equal(registration.id_rol, 9);
  assert.equal(dependencies.calls.permissionAssignments.length, 1);
  assert.deepEqual(dependencies.calls.permissionAssignments[0], {
    roleId: 9,
    codes: PERMISSION_CODES,
  });
  assert.deepEqual(login, { username: 'aaud-admin', password: validInput.password });
  assert.deepEqual(result, {
    id: 41,
    username: 'aaud-admin',
    roleName: 'Administrador',
    authenticationVerified: true,
  });
  assert.equal('token' in result, false);
  assert.equal('csrfToken' in result, false);
});

test('reutiliza Administrador existente si no tiene cuentas asignadas', async () => {
  const dependencies = makeDependencies({
    roles: [{ id: 5, name: 'Administrador', users_count: 0, permissions_count: 0 }],
  });

  await createInitialAdmin(validInput, dependencies);

  assert.equal(dependencies.calls.roleCreate, 0);
  assert.equal(dependencies.calls.register, 1);
  assert.equal(dependencies.calls.login, 1);
  assert.equal(dependencies.calls.permissionAssignments.length, 1);
});

test('rechaza un administrador previo antes de crear otro usuario', async () => {
  const dependencies = makeDependencies({
    roles: [{ id: 5, name: 'Admin', users_count: 1, permissions_count: 0 }],
  });

  await assert.rejects(
    createInitialAdmin(validInput, dependencies),
    (error) => error instanceof InitialAdminError && error.statusCode === 409
  );

  assert.equal(dependencies.calls.roleCreate, 0);
  assert.equal(dependencies.calls.register, 0);
  assert.equal(dependencies.calls.login, 0);
});

test('rechaza username duplicado y no intenta autenticar ni sobrescribir', async () => {
  const dependencies = makeDependencies({
    roles: [{ id: 5, name: 'Administrador', users_count: 0, permissions_count: 0 }],
    register: async () => {
      throw Object.assign(new Error('duplicate'), { statusCode: 409 });
    },
  });

  await assert.rejects(
    createInitialAdmin(validInput, dependencies),
    (error) => error instanceof InitialAdminError && error.statusCode === 409
  );
  assert.equal(dependencies.calls.register, 1);
  assert.equal(dependencies.calls.login, 0);
});

test('valida la contraseña y el límite de nombre antes de consultar roles', async () => {
  const dependencies = makeDependencies();
  await assert.rejects(createInitialAdmin({ ...validInput, password: 'weak' }), /al menos 8/);
  await assert.rejects(
    createInitialAdmin({ ...validInput, nombre_completo: 'A'.repeat(51) }),
    /3 y 50 caracteres/
  );
  assert.equal(dependencies.calls.roleCreate, 0);
  assert.equal(dependencies.calls.register, 0);
});

const localEnv = {
  NODE_ENV: 'development',
  DATABASE_URL: 'postgresql://aaud_dev:synthetic-only@postgres:5432/aaud_dev?schema=public',
};

test('el guard acepta solo development y el target postgres:5432/aaud_dev', () => {
  assert.deepEqual(parseLocalDevelopmentDatabaseUrl(localEnv), {
    databaseName: 'aaud_dev',
    username: 'aaud_dev',
  });

  const rejected = [
    { ...localEnv, NODE_ENV: 'production' },
    { ...localEnv, DATABASE_URL: 'postgresql://aaud_dev:secret@db.example.com:5432/aaud_dev' },
    { ...localEnv, DATABASE_URL: 'postgresql://aaud_dev:secret@postgres:5433/aaud_dev' },
    { ...localEnv, DATABASE_URL: 'postgresql://aaud_dev:secret@postgres:5432/aaud_test' },
    { ...localEnv, DATABASE_URL: 'postgresql://aaud_dev:secret@postgres/aaud_dev' },
    { ...localEnv, DATABASE_URL: 'postgresql://aaud_dev:secret@postgres:5432/aaud_dev?host=db.example.com' },
  ];

  for (const env of rejected) {
    assert.throws(() => parseLocalDevelopmentDatabaseUrl(env), (error) => {
      assert.equal(error instanceof InitialAdminCliError, true);
      assert.equal(error.message.includes('synthetic-only'), false);
      assert.equal(error.message.includes('secret'), false);
      assert.equal(error.message.includes(env.DATABASE_URL), false);
      return true;
    });
  }
});

test('el guard confirma base y usuario reales sin exponer la URL', async () => {
  let queryText = '';
  const database = {
    async $queryRaw(strings) {
      queryText = strings.join('');
      return [{ database_name: 'aaud_dev', database_user: 'aaud_dev' }];
    },
  };

  assert.equal(await assertLocalDevelopmentDatabase({ env: localEnv, database }), true);
  assert.match(queryText, /current_database\(\)/);
  assert.match(queryText, /current_user/);

  await assert.rejects(
    assertLocalDevelopmentDatabase({
      env: localEnv,
      database: { async $queryRaw() { return [{ database_name: 'aaud_test', database_user: 'aaud_dev' }]; } },
    }),
    /no corresponde a aaud_dev/
  );
  await assert.rejects(
    assertLocalDevelopmentDatabase({
      env: localEnv,
      database: { async $queryRaw() { return [{ database_name: 'aaud_dev', database_user: 'other_user' }]; } },
    }),
    /no corresponde a aaud_dev/
  );
});

test('rechaza NODE_ENV inseguro antes de conectar a cualquier base', async () => {
  let connectCalls = 0;
  await assert.rejects(
    runInitialAdminCli({
      env: { ...localEnv, NODE_ENV: 'production' },
      database: {
        async $connect() { connectCalls += 1; },
        async $disconnect() {},
      },
      input: { isTTY: false },
      output: { isTTY: false, write() {} },
    }),
    /solo funciona con NODE_ENV=development/
  );
  assert.equal(connectCalls, 0);
});

test('readHidden desactiva eco, restaura modo terminal y no imprime la contraseña', async () => {
  class FakeInput extends EventEmitter {
    isTTY = true;
    isRaw = false;
    rawModes = [];
    setRawMode(value) {
      this.rawModes.push(value);
      this.isRaw = value;
    }
    resume() {}
    pause() {}
  }

  const input = new FakeInput();
  const output = {
    isTTY: true,
    text: '',
    write(value) {
      this.text += String(value);
      return true;
    },
  };
  const secret = 'SyntheticPass9!';
  const result = readHidden('Contraseña: ', { input, output });
  input.emit('data', Buffer.from(`\u001b[A${secret}\r`));

  assert.equal(await result, secret);
  assert.deepEqual(input.rawModes, [true, false]);
  assert.equal(output.text, 'Contraseña: \n');
  assert.equal(output.text.includes(secret), false);
});

test('readHidden rechaza entrada que no sea TTY', async () => {
  await assert.rejects(
    readHidden('Contraseña: ', {
      input: Object.assign(new EventEmitter(), { isTTY: false }),
      output: { isTTY: true, write() {} },
    }),
    /terminal interactiva/
  );
});
