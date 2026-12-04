import assert from 'node:assert/strict';
import test from 'node:test';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env.js';
import authMiddleware, { createAuthMiddleware } from '../src/common/middleware/authMiddleware.js';
import { csrfCookieGuard, requireCsrf, requireSameOrigin } from '../src/common/middleware/csrfProtection.js';
import { readSessionCookie, setSessionCookie, sessionCookieName } from '../src/common/utils/sessionCookie.js';
import { safeRequestUrl } from '../src/common/utils/safeRequestUrl.js';
import { getIncidentByToken } from '../src/common/utils/token.js';
import { validateChangePasswordPayload } from '../src/modules/auth/auth.validator.js';
import { mapLoginResponse } from '../src/modules/auth/auth.dto.js';
import * as notificationRecipientsService from '../src/modules/notificationRecipients/notificationRecipients.service.js';
import { redactSensitiveValues } from '../src/common/services/activityLogger.js';
import { buildReporterIncidentEmail } from '../src/templates/incidents/incidentEmailTemplate.js';
import { appendPrinterIpsToIncidentDescription, splitPrinterIpDescription } from '../src/modules/incidents/incidentDescription.js';

function createResponse() {
  return {
    statusCode: null,
    body: null,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    append(name, value) {
      this.headers[name] = value;
      return this;
    },
  };
}

function signedUserToken(extraClaims = {}) {
  return jwt.sign(
    { type: 'user', id: 17, csrf: 'test-csrf-token', ...extraClaims },
    env.JWT_SECRET,
    { algorithm: 'HS256', issuer: 'aaud-api', audience: 'aaud-web', expiresIn: '5m' }
  );
}

test('session cookie is HttpOnly, SameSite=Lax, root scoped, and readable by server only', () => {
  const response = createResponse();
  const token = signedUserToken();
  setSessionCookie(response, token);

  const setCookie = response.headers['Set-Cookie'];
  assert.match(setCookie, new RegExp(`^${sessionCookieName}=`));
  assert.match(setCookie, /; Path=\//);
  assert.match(setCookie, /; HttpOnly/);
  assert.match(setCookie, /; SameSite=Lax/);
  assert.doesNotMatch(setCookie, /; Domain=/i);
  assert.equal(readSessionCookie({ headers: { cookie: setCookie.split(';')[0] } }), token);
});

test('unsafe requests require the configured origin and matching CSRF token', () => {
  const response = createResponse();
  const request = {
    method: 'POST',
    headers: { origin: new URL(env.FRONTEND_URL).origin },
    user: { csrfToken: 'expected-token' },
    get(name) {
      return name === 'X-CSRF-Token' ? 'expected-token' : undefined;
    },
  };
  let continued = false;

  requireCsrf(request, response, () => { continued = true; });
  assert.equal(continued, true);

  const rejectedResponse = createResponse();
  requireCsrf({ ...request, get: () => 'wrong-token' }, rejectedResponse, () => {});
  assert.equal(rejectedResponse.statusCode, 403);
  assert.equal(rejectedResponse.body.code, 'CSRF_VALIDATION_FAILED');
});

test('login origin check rejects untrusted origins', () => {
  const response = createResponse();
  let continued = false;
  requireSameOrigin(
    { headers: { origin: 'https://attacker.invalid' } },
    response,
    () => { continued = true; }
  );
  assert.equal(continued, false);
  assert.equal(response.statusCode, 403);
});

test('cookie CSRF guard blocks a valid session from a different origin', () => {
  const token = signedUserToken();
  const response = createResponse();
  let continued = false;
  csrfCookieGuard(
    {
      method: 'POST',
      path: '/api/warehouse/movements',
      headers: { cookie: `${sessionCookieName}=${encodeURIComponent(token)}`, origin: 'https://attacker.invalid' },
      get: () => undefined,
    },
    response,
    () => { continued = true; }
  );
  assert.equal(continued, false);
  assert.equal(response.statusCode, 403);
});

test('an account JWT cannot be used as a public incident link', async () => {
  const token = signedUserToken();
  assert.equal(await getIncidentByToken(token), null);
});

test('login response DTO includes CSRF but never exposes the signed session token', () => {
  const response = mapLoginResponse(
    { id: 17, username: 'test', nombre_completo: 'Test User', id_rol: 2, roles: { name: 'Operador' } },
    ['users.read'],
    'csrf-token'
  );
  assert.equal(response.csrfToken, 'csrf-token');
  assert.equal(Object.hasOwn(response, 'token'), false);
});

test('forced password changes still require a strong server-validated password', () => {
  assert.throws(
    () => validateChangePasswordPayload({ newPassword: 'weak' }),
    { message: /mayúscula|8 caracteres|número/i }
  );
  assert.equal(
    validateChangePasswordPayload({ newPassword: 'StrongPass1' }).newPassword,
    'StrongPass1'
  );
});

test('notification recipient state rejects string booleans', async () => {
  await assert.rejects(
    notificationRecipientsService.setActive('1', 'false'),
    { message: 'El estado activo debe ser verdadero o falso' }
  );
});

test('activity logs redact passwords and tokens before persistence', () => {
  const result = redactSensitiveValues({
    user: { password: 'stored-hash', username: 'operator' },
    incident: { accessToken: 'bearer-secret' },
    api_key: 'private-key',
  });
  assert.equal(result.user.password, '[REDACTED]');
  assert.equal(result.user.username, 'operator');
  assert.equal(result.incident.accessToken, '[REDACTED]');
  assert.equal(result.api_key, '[REDACTED]');
});

test('incident email content is escaped and unsafe link schemes are rejected', () => {
  const html = buildReporterIncidentEmail({
    incident: {
      reporter_name: '<img src=x onerror=alert(1)>',
      description: '<script>alert(1)</script>',
      creation_date: new Date('2026-01-01T12:00:00Z'),
      ubications: { name: 'Oficina' },
      departments: { name: 'Soporte' },
      categories: { name: 'Equipo' },
    },
    formattedTicket: '<script>ticket</script>',
    publicViewUrl: 'javascript:alert(1)',
  });

  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.doesNotMatch(html, /href="javascript:/i);
});

test('incident printer links only expose private IPv4 addresses', () => {
  assert.equal(appendPrinterIpsToIncidentDescription('Falla de impresión', ['8.8.8.8']), 'Falla de impresión');
  const stored = appendPrinterIpsToIncidentDescription('Falla de impresión', ['192.168.1.20']);
  assert.deepEqual(splitPrinterIpDescription(stored), {
    description: 'Falla de impresión',
    printerIps: ['192.168.1.20'],
  });
  const forgedPublicIp = 'Falla\n\n[IP impresora (soporte): 8.8.8.8]';
  assert.deepEqual(splitPrinterIpDescription(forgedPublicIp), {
    description: 'Falla',
    printerIps: [],
  });
});

test('incident token paths and query strings are redacted from request logs', () => {
  assert.equal(
    safeRequestUrl({ path: '/api/incidents/public/sensitive-token?email=user@example.com' }),
    '/api/incidents/public/[redacted]'
  );
});

test('authentication middleware rejects incident tokens before querying user data', async () => {
  const token = jwt.sign(
    { type: 'incident', id: 17, csrf: 'test-csrf-token' },
    env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '5m' }
  );
  const response = createResponse();
  let continued = false;

  await authMiddleware(
    { headers: { cookie: `${sessionCookieName}=${encodeURIComponent(token)}` } },
    response,
    () => { continued = true; }
  );
  assert.equal(continued, false);
  assert.equal(response.statusCode, 401);
});

test('authentication middleware rejects deactivated accounts immediately', async () => {
  const middleware = createAuthMiddleware({
    users: {
      findUnique: async () => ({
        id: 17,
        active: false,
        id_rol: 2,
        must_change_password: false,
        roles: { name: 'Operador' },
      }),
    },
  });
  const token = signedUserToken();
  const response = createResponse();

  await middleware(
    { headers: { cookie: `${sessionCookieName}=${encodeURIComponent(token)}` } },
    response,
    () => assert.fail('Una cuenta inactiva no debe autenticarse')
  );
  assert.equal(response.statusCode, 401);
});
