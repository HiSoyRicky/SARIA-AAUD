import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { readSessionCookie } from '../utils/sessionCookie.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function hasAllowedOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return false;

  try {
    return new URL(origin).origin === new URL(env.FRONTEND_URL).origin;
  } catch {
    return false;
  }
}

function matchesCsrfToken(expected, received) {
  if (typeof expected !== 'string' || typeof received !== 'string') return false;
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  return (
    expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
  );
}

export function requireSameOrigin(request, response, next) {
  if (!hasAllowedOrigin(request)) {
    return response.status(403).json({ message: 'Origen de la solicitud no permitido' });
  }
  return next();
}

export function requireCsrf(request, response, next) {
  if (SAFE_METHODS.has(request.method)) return next();

  const validOrigin = hasAllowedOrigin(request);
  const validToken = matchesCsrfToken(
    request.user?.csrfToken,
    request.get('X-CSRF-Token')
  );

  if (!validOrigin || !validToken) {
    return response.status(403).json({
      success: false,
      message: 'La verificación de seguridad de la solicitud falló',
      code: 'CSRF_VALIDATION_FAILED',
    });
  }

  return next();
}

// Protect all state-changing cookie-authenticated routes, including modules
// that have their own route-level authentication middleware.
export function csrfCookieGuard(request, response, next) {
  if (SAFE_METHODS.has(request.method)) return next();
  if (request.path === '/api/auth/login') return next();

  const token = readSessionCookie(request);
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'aaud-api',
      audience: 'aaud-web',
    });

    if (decoded.type !== 'user') return next();
    request.user = request.user || { id: Number(decoded.id), csrfToken: decoded.csrf };
    return requireCsrf(request, response, next);
  } catch {
    // Authentication middleware returns the appropriate error for protected
    // routes. Public endpoints remain usable after a stale session expires.
    return next();
  }
}
