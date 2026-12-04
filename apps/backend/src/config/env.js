// env.js

import dotenv from 'dotenv';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '../../../../.env') });

export const env = {
  PORT: process.env.PORT || 3000,
  FRONTEND_URL: process.env.FRONTEND_BASE_URL || 'http://localhost:5173',
  API_PUBLIC_URL: process.env.API_PUBLIC_URL || process.env.FRONTEND_BASE_URL || 'http://localhost:5173',
  JWT_SECRET: process.env.JWT_SECRET,
  DATABASE_URL: process.env.DATABASE_URL,
  NODE_ENV: process.env.NODE_ENV || 'development',
  TRUST_PROXY_HOPS: Number.parseInt(process.env.TRUST_PROXY_HOPS || '1', 10),
  HOST: process.env.HOST || '127.0.0.1',
};

export function validateEnvironment() {
  if (!env.JWT_SECRET || Buffer.byteLength(env.JWT_SECRET) < 32) {
    throw new Error('JWT_SECRET debe configurarse con al menos 32 bytes aleatorios');
  }

  let frontendUrl;
  let apiUrl;
  try {
    frontendUrl = new URL(env.FRONTEND_URL);
    apiUrl = new URL(env.API_PUBLIC_URL);
  } catch {
    throw new Error('FRONTEND_BASE_URL y API_PUBLIC_URL deben ser URLs válidas');
  }

  if (!['http:', 'https:'].includes(frontendUrl.protocol) || !['http:', 'https:'].includes(apiUrl.protocol)) {
    throw new Error('Las URLs públicas deben usar HTTP o HTTPS');
  }

  if (env.NODE_ENV === 'production') {
    if (frontendUrl.protocol !== 'https:' || apiUrl.protocol !== 'https:') {
      throw new Error('FRONTEND_BASE_URL y API_PUBLIC_URL deben usar HTTPS en producción');
    }
    if (!env.DATABASE_URL) throw new Error('DATABASE_URL debe configurarse en producción');
    if (!Number.isInteger(env.TRUST_PROXY_HOPS) || env.TRUST_PROXY_HOPS < 1) {
      throw new Error('TRUST_PROXY_HOPS debe coincidir con la topología del proxy de producción');
    }
  }
}
