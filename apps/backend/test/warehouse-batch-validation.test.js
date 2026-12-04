import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_BATCH_ITEMS,
  validateCreateWarehouseBatchIn,
  validateCreateWarehouseBatchOut,
} from '../src/modules/warehouse/warehouse.validator.js';

const idempotencyKey = '550e8400-e29b-41d4-a716-446655440000';

function validate(middleware, body) {
  let error;
  middleware({ body }, {}, (nextError) => { error = nextError; });
  return error;
}

test('acepta lotes de almacén dentro del máximo permitido', () => {
  const items = Array.from({ length: MAX_BATCH_ITEMS }, (_, index) => ({
    item_id: index + 1,
    quantity: 1,
  }));
  const common = { idempotency_key: idempotencyKey, items };

  assert.equal(validate(validateCreateWarehouseBatchIn, common), undefined);
  assert.equal(validate(validateCreateWarehouseBatchOut, {
    ...common,
    ubication_id: 1,
    department_id: 1,
    receiver_name: 'Usuario de prueba',
  }), undefined);
});

test('rechaza lotes de entrada y salida por encima del máximo', () => {
  const items = Array.from({ length: MAX_BATCH_ITEMS + 1 }, (_, index) => ({
    item_id: index + 1,
    quantity: 1,
  }));
  const common = { idempotency_key: idempotencyKey, items };

  for (const [middleware, body] of [
    [validateCreateWarehouseBatchIn, common],
    [validateCreateWarehouseBatchOut, {
      ...common,
      ubication_id: 1,
      department_id: 1,
      receiver_name: 'Usuario de prueba',
    }],
  ]) {
    const error = validate(middleware, body);
    assert.equal(error?.statusCode, 400);
    assert.match(error.message, new RegExp(`más de ${MAX_BATCH_ITEMS} insumos`));
  }
});
