import assert from 'node:assert/strict';
import test from 'node:test';
import { serializeResponseForLog } from '../src/common/logger.js';

test('serializa solo el código HTTP y excluye headers de respuesta sensibles', () => {
  const serialized = serializeResponseForLog({
    statusCode: 200,
    headers: {
      'set-cookie': 'aaud-session=synthetic-jwt-token',
      authorization: 'Bearer synthetic-token',
    },
  });

  assert.deepEqual(serialized, { statusCode: 200 });
  assert.equal(JSON.stringify(serialized).includes('synthetic'), false);
});
