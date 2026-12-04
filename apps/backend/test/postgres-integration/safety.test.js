import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateDisposableDatabaseUrl } from '../../scripts/postgres-integration-safety.js';

test('acepta solo la base local aaud_test', () => {
  const databaseUrl = 'postgresql://qa:temporary@127.0.0.1:5432/aaud_test?schema=public';

  assert.equal(validateDisposableDatabaseUrl(databaseUrl), databaseUrl);
  assert.equal(
    validateDisposableDatabaseUrl('postgres://qa:temporary@[::1]/aaud_test'),
    'postgres://qa:temporary@[::1]/aaud_test'
  );
});

test('rechaza la prueba de incidencias sin preload o con SMTP externo', () => {
  const databaseUrl = 'postgresql://qa:temporary@127.0.0.1:5432/aaud_test';
  const baseEnv = {
    ...process.env,
    AAUD_TEST_DATABASE_URL: databaseUrl,
    DATABASE_URL: databaseUrl,
    NODE_ENV: 'test',
    JWT_SECRET: 'x'.repeat(32),
    AAUD_POSTGRES_INTEGRATION_PRELOAD: '1',
    MAIL_HOST: '127.0.0.1',
    MAIL_PORT: '1',
  };
  for (const unsafe of [
    { AAUD_POSTGRES_INTEGRATION_PRELOAD: '' },
    { MAIL_HOST: 'smtp.example.com' },
    { MAIL_PORT: '25' },
  ]) {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL('./concurrency.test.js', import.meta.url))], {
      env: { ...baseEnv, ...unsafe },
      encoding: 'utf8',
      timeout: 5000,
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /requiere preload y SMTP local aislado/);
  }
});

test('rechaza bases remotas, otros nombres y parámetros de conexión alternos sin revelar la URL', () => {
  const rejectedUrls = [
    'postgresql://qa:secret@db.example.com:5432/aaud_test',
    'postgresql://qa:secret@127.0.0.1:5432/aaud_system',
    'postgresql://qa:secret@localhost:5432/aaud_test?host=db.example.com',
    'postgresql://qa:secret@localhost:5432/aaud_test?schema=private',
    'https://qa:secret@localhost/aaud_test',
  ];

  for (const databaseUrl of rejectedUrls) {
    assert.throws(
      () => validateDisposableDatabaseUrl(databaseUrl),
      (error) => {
        assert.equal(error.message.includes(databaseUrl), false);
        assert.equal(error.message.includes('secret'), false);
        return /aaud_test/.test(error.message);
      }
    );
  }
});
