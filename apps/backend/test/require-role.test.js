import assert from 'node:assert/strict';
import test from 'node:test';
import requireRole from '../src/common/middleware/requireRole.js';

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('requireRole allows only normalized matching roles', () => {
  const middleware = requireRole('ADMINISTRADOR');
  const response = createResponse();
  let continued = false;

  middleware({ user: { role: 'Administrádor' } }, response, () => {
    continued = true;
  });

  assert.equal(continued, true);
  assert.equal(response.statusCode, null);
  assert.equal(response.body, null);
});

test('requireRole rejects a different authenticated role', () => {
  const middleware = requireRole('ADMINISTRADOR');
  const response = createResponse();
  let continued = false;

  middleware({ user: { role: 'Usuario' } }, response, () => {
    continued = true;
  });

  assert.equal(continued, false);
  assert.equal(response.statusCode, 403);
  assert.equal(response.body.success, false);
});

test('requireRole denies an authenticated user whose role is missing', () => {
  const middleware = requireRole('ADMINISTRADOR');
  const response = createResponse();
  let continued = false;

  middleware({ user: {} }, response, () => {
    continued = true;
  });

  assert.equal(continued, false);
  assert.equal(response.statusCode, 403);
  assert.equal(response.body.success, false);
});

test('requireRole rejects an empty or invalid allowed role configuration', () => {
  assert.throws(() => requireRole(), /requireRole necesita al menos un rol permitido/);
  assert.throws(() => requireRole(''), /requireRole necesita al menos un rol permitido/);
  assert.throws(() => requireRole(null), /requireRole necesita al menos un rol permitido/);
});
