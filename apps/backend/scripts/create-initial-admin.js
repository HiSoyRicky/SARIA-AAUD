import { StringDecoder } from 'node:string_decoder';
import { stdin, stdout, stderr } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { prisma } from '../src/config/prisma.js';
import {
  createInitialAdmin,
  InitialAdminError,
} from '../src/modules/auth/initial-admin.service.js';

export class InitialAdminCliError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InitialAdminCliError';
  }
}

export function parseLocalDevelopmentDatabaseUrl(env = process.env) {
  if (env.NODE_ENV !== 'development') {
    throw new InitialAdminCliError('create-admin solo funciona con NODE_ENV=development.');
  }
  if (typeof env.DATABASE_URL !== 'string' || !env.DATABASE_URL) {
    throw new InitialAdminCliError('DATABASE_URL no está configurada para el entorno local.');
  }

  let target;
  try {
    const parsed = new URL(env.DATABASE_URL);
    const databaseName = decodeURIComponent(parsed.pathname.slice(1));
    const username = decodeURIComponent(parsed.username);
    const queryKeys = [...parsed.searchParams.keys()];
    const validQuery = queryKeys.length === 0 || (
      queryKeys.length === 1 && queryKeys[0] === 'schema' && parsed.searchParams.get('schema') === 'public'
    );

    if (
      !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
      parsed.hostname.toLowerCase() !== 'postgres' ||
      parsed.port !== '5432' ||
      databaseName !== 'aaud_dev' ||
      !username ||
      !parsed.password ||
      parsed.hash ||
      !validQuery
    ) {
      throw new Error('invalid local target');
    }

    target = { databaseName, username };
  } catch {
    throw new InitialAdminCliError(
      'DATABASE_URL debe apuntar al servicio PostgreSQL local postgres:5432/aaud_dev.'
    );
  }

  return target;
}

export async function assertLocalDevelopmentDatabase({ env = process.env, database = prisma } = {}) {
  const target = parseLocalDevelopmentDatabaseUrl(env);
  let rows;
  try {
    rows = await database.$queryRaw`
      SELECT current_database() AS database_name, current_user AS database_user
    `;
  } catch {
    throw new InitialAdminCliError('No se pudo comprobar la base PostgreSQL local.');
  }

  const connected = rows?.[0];
  if (
    connected?.database_name !== target.databaseName ||
    connected?.database_user !== target.username
  ) {
    throw new InitialAdminCliError(
      'La conexión actual no corresponde a aaud_dev con el usuario indicado por DATABASE_URL.'
    );
  }

  return true;
}

export function readHidden(prompt, { input = stdin, output = stdout } = {}) {
  if (!input.isTTY || !output.isTTY || typeof input.setRawMode !== 'function') {
    return Promise.reject(new InitialAdminCliError('La contraseña debe introducirse en una terminal interactiva.'));
  }

  return new Promise((resolve, reject) => {
    const originalRawMode = Boolean(input.isRaw);
    const decoder = new StringDecoder('utf8');
    let value = '';
    let inEscapeSequence = false;
    let finished = false;

    const restore = () => {
      if (finished) return;
      finished = true;
      input.removeListener('data', onData);
      input.removeListener('error', onError);
      try {
        input.setRawMode(originalRawMode);
      } catch {
        // The original prompt error takes precedence if the terminal has closed.
      }
      input.pause?.();
      output.write('\n');
    };

    const onError = () => {
      restore();
      reject(new InitialAdminCliError('No se pudo leer la contraseña desde la terminal.'));
    };

    const onData = (chunk) => {
      const characters = decoder.write(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      for (const character of characters) {
        if (inEscapeSequence) {
          if (character === '[' || character === 'O') continue;
          if (character >= '@' && character <= '~') inEscapeSequence = false;
          continue;
        }
        if (character === '\u001b') {
          inEscapeSequence = true;
          continue;
        }
        if (character === '\u0003' || character === '\u0004') {
          restore();
          reject(new InitialAdminCliError('Entrada cancelada.'));
          return;
        }
        if (character === '\r' || character === '\n') {
          restore();
          resolve(value);
          return;
        }
        if (character === '\u007f' || character === '\b') {
          value = Array.from(value).slice(0, -1).join('');
          continue;
        }
        if (character >= ' ') value += character;
      }
    };

    try {
      input.setRawMode(true);
      input.resume();
      input.on('data', onData);
      input.once('error', onError);
      output.write(prompt);
    } catch {
      restore();
      reject(new InitialAdminCliError('No se pudo activar la entrada oculta de contraseña.'));
    }
  });
}

async function askVisible(prompt, { input, output }) {
  const rl = createInterface({ input, output });
  try {
    return (await rl.question(prompt)).trim();
  } finally {
    rl.close();
  }
}

function assertInteractive(input, output) {
  if (!input.isTTY || !output.isTTY || typeof input.setRawMode !== 'function') {
    throw new InitialAdminCliError('create-admin requiere una terminal interactiva.');
  }
}

export async function runInitialAdminCli({
  env = process.env,
  database = prisma,
  input = stdin,
  output = stdout,
  createAdmin = createInitialAdmin,
} = {}) {
  parseLocalDevelopmentDatabaseUrl(env);
  assertInteractive(input, output);

  try {
    await database.$connect();
    await assertLocalDevelopmentDatabase({ env, database });

    const username = await askVisible('Usuario: ', { input, output });
    const nombre_completo = await askVisible('Nombre completo: ', { input, output });
    const password = await readHidden('Contraseña: ', { input, output });
    const passwordConfirmation = await readHidden('Confirma la contraseña: ', { input, output });
    if (password !== passwordConfirmation) {
      throw new InitialAdminCliError('Las contraseñas no coinciden. No se creó ninguna cuenta.');
    }

    const result = await createAdmin({ username, nombre_completo, password });
    output.write(
      `Administrador creado: ${result.username} (ID ${result.id}). Autenticación comprobada.\n`
    );
    return result;
  } finally {
    try {
      await database.$disconnect();
    } catch {
      // Do not print connection details or credentials during shutdown.
    }
  }
}

async function main() {
  try {
    await runInitialAdminCli();
  } catch (error) {
    if (error instanceof InitialAdminCliError || error instanceof InitialAdminError) {
      stderr.write(`${error.message}\n`);
    } else {
      stderr.write('No se pudo crear el administrador inicial. Revise el entorno local.\n');
    }
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
