import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMovementMetrics,
  EMPTY_METRICS,
  MOVEMENT_OPTIONS,
  stockDelta,
  stockDeltaClass,
  valueOrDash,
} from '../src/modules/inventory/toners/pages/tonerMovementsModel.js';

test('conserva las opciones de entradas, salidas y ajustes', () => {
  assert.deepEqual(MOVEMENT_OPTIONS, [
    { value: '', label: 'Todos los tipos' },
    { value: 'IN', label: 'Entradas' },
    { value: 'OUT', label: 'Salidas' },
    { value: 'ADJUSTMENT', label: 'Ajustes' },
  ]);
});

test('formatea valores y variaciones de stock con los mismos límites', () => {
  assert.equal(valueOrDash(null), '-');
  assert.equal(valueOrDash('  '), '-');
  assert.equal(valueOrDash(0), '0');
  assert.equal(stockDelta(10, 15), '+5');
  assert.equal(stockDelta(15, 9), '-6');
  assert.equal(stockDelta('bad', 9), '-');
  assert.equal(stockDelta(9, 9), '0');
  assert.equal(stockDeltaClass(10, 15), 'text-emerald-700');
  assert.equal(stockDeltaClass(15, 10), 'text-rose-700');
  assert.equal(stockDeltaClass('bad', 10), 'text-slate-500');
});

test('combina métricas de API y conserva el fallback de resumen vacío', () => {
  assert.deepEqual(buildMovementMetrics({ IN: 4, OUT: 2, total: 6 }, 99), {
    ...EMPTY_METRICS,
    IN: 4,
    OUT: 2,
    total: 6,
  });
  assert.deepEqual(buildMovementMetrics(null, 3), {
    ...EMPTY_METRICS,
    EMPTY: true,
    total: 3,
  });
});
