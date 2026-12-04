import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_DISCARD_REASON_LENGTH,
  MIN_DISCARD_REASON_LENGTH,
  PRINT_DOCUMENT_CONFIG,
  canGoNext,
  canPrintDiscardReason,
  canSetDiscardReason,
  createPrintRequest,
  getDiscardReasonLength,
  getDiscardReasonRemaining,
  getNextStep,
  normalizeText,
} from '../src/modules/inventory/devices/components/modals/printWizardModel.js';

test('conserva la secuencia y las condiciones de avance por documento', () => {
  assert.deepEqual(PRINT_DOCUMENT_CONFIG.transfer.steps, ['Tipo', 'Rol', 'Destino', 'Resumen']);
  assert.deepEqual(PRINT_DOCUMENT_CONFIG.delete.steps, ['Tipo', 'Resumen']);
  assert.equal(getNextStep({ docType: 'delete', step: 1 }), 2);
  assert.equal(getNextStep({ docType: 'transfer', step: 2 }), 3);
  assert.equal(getNextStep({ docType: 'transfer', step: 4 }), 4);

  assert.equal(canGoNext({ docType: 'delete', step: 1, localDevice: {} }), true);
  assert.equal(canGoNext({ docType: 'transfer', step: 2, localDevice: {} }), false);
  assert.equal(canGoNext({ docType: 'transfer', step: 2, localDevice: { role: 'recibe' } }), true);
  assert.equal(
    canGoNext({ docType: 'transfer', step: 3, localDevice: { ubication_destino_id: 2 } }),
    false
  );
  assert.equal(
    canGoNext({
      docType: 'transfer',
      step: 3,
      localDevice: { ubication_destino_id: 2, department_destino_id: 7 },
    }),
    true
  );
});

test('mantiene los límites del motivo de descarte basados en el texto recortado', () => {
  const minimumReason = 'x'.repeat(MIN_DISCARD_REASON_LENGTH);
  const maximumReason = 'x'.repeat(MAX_DISCARD_REASON_LENGTH);

  assert.equal(getDiscardReasonLength(`  ${minimumReason}  `), MIN_DISCARD_REASON_LENGTH);
  assert.equal(getDiscardReasonRemaining('x'.repeat(12)), 18);
  assert.equal(getDiscardReasonRemaining(minimumReason), 0);
  assert.equal(canPrintDiscardReason(minimumReason), true);
  assert.equal(canPrintDiscardReason('x'.repeat(MIN_DISCARD_REASON_LENGTH - 1)), false);
  assert.equal(canSetDiscardReason(maximumReason), true);
  assert.equal(canSetDiscardReason('x'.repeat(MAX_DISCARD_REASON_LENGTH + 1)), false);
  assert.equal(canSetDiscardReason(`${maximumReason}   `), true);
});

test('prepara el payload de descarte recortando la observación y conserva el de traslado', () => {
  const device = { id: 14, tag: 'AA-14', observation: 'anterior' };
  assert.deepEqual(createPrintRequest('delete', device, '  Motivo del descarte  '), {
    docType: 'delete',
    payload: { ...device, observation: 'Motivo del descarte' },
  });

  const transfer = createPrintRequest('transfer', device, 'no se usa');
  assert.equal(transfer.docType, 'transfer');
  assert.strictEqual(transfer.payload, device);
  assert.equal(transfer.payload.observation, 'anterior');
});

test('normaliza el nombre de destino igual que el asistente existente', () => {
  assert.equal(normalizeText('  Informática '), 'INFORMATICA');
});
