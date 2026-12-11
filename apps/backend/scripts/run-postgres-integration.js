import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateDisposableDatabaseUrl } from './postgres-integration-safety.js';

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const backendDirectory = dirname(scriptDirectory);
const databaseUrl = process.env.AAUD_TEST_DATABASE_URL;

if (process.env.NODE_ENV === 'production') {
  console.error('No se ejecuta el harness PostgreSQL con NODE_ENV=production.');
  process.exit(1);
}

try {
  validateDisposableDatabaseUrl(databaseUrl);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const inheritedEnvironment = Object.fromEntries(
  ['PATH', 'HOME', 'TMPDIR', 'TMP', 'TEMP', 'LANG', 'LC_ALL', 'SystemRoot', 'WINDIR']
    .filter((key) => process.env[key])
    .map((key) => [key, process.env[key]])
);

const result = spawnSync(
  process.execPath,
  [
    '--import',
    join(backendDirectory, 'scripts/postgres-integration-preload.js'),
    '--test',
    '--test-concurrency=1',
    join(backendDirectory, 'test/postgres-integration/safety.test.js'),
    join(backendDirectory, 'test/postgres-integration/concurrency.test.js'),
    join(backendDirectory, 'test/postgres-integration/admin-workflows.test.js'),
    join(backendDirectory, 'test/postgres-integration/api-workflows.test.js'),
    join(backendDirectory, 'test/postgres-integration/toner-workflows.test.js'),
    join(backendDirectory, 'test/postgres-integration/initial-admin.test.js'),
  ],
  {
    cwd: backendDirectory,
    env: {
      ...inheritedEnvironment,
      AAUD_TEST_DATABASE_URL: databaseUrl,
      DATABASE_URL: databaseUrl,
      NODE_ENV: 'test',
      FRONTEND_BASE_URL: 'http://127.0.0.1:5173',
      API_PUBLIC_URL: 'http://127.0.0.1:3000',
      MAIL_HOST: '127.0.0.1',
      MAIL_PORT: '1',
      HOST: '127.0.0.1',
      PORT: '0',
    },
    stdio: 'inherit',
  }
);

if (result.error) {
  console.error(`No se pudo iniciar Node para el harness: ${result.error.message}`);
  process.exit(1);
}

process.exitCode = result.status ?? 1;
