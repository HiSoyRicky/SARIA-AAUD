import { randomBytes } from 'node:crypto';
import dotenv from 'dotenv';
import { validateDisposableDatabaseUrl } from './postgres-integration-safety.js';

if (process.env.NODE_ENV === 'production') {
  throw new Error('El harness PostgreSQL está deshabilitado cuando NODE_ENV=production.');
}

const databaseUrl = validateDisposableDatabaseUrl(process.env.AAUD_TEST_DATABASE_URL);
if (process.env.DATABASE_URL !== databaseUrl) {
  throw new Error('DATABASE_URL debe coincidir exactamente con AAUD_TEST_DATABASE_URL.');
}

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(48).toString('base64url');
process.env.FRONTEND_BASE_URL = 'http://127.0.0.1:5173';
process.env.API_PUBLIC_URL = 'http://127.0.0.1:3000';
process.env.HOST = '127.0.0.1';
process.env.PORT = '0';
process.env.MAIL_HOST = '127.0.0.1';
process.env.MAIL_PORT = '1';
process.env.AAUD_POSTGRES_INTEGRATION_PRELOAD = '1';
dotenv.config = () => ({ parsed: {} });
