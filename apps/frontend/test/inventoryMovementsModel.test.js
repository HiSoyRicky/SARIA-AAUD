import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ACTION_OPTIONS,
  buildTransferPreviewDevice,
  changedFieldValue,
  formatDurationFromMs,
  normalizeText,
  valueOrDash,
} from '../src/modules/inventory/devices/pages/inventoryMovementsModel.js';

test('conserva las opciones del historial de inventario', () => {
  assert.deepEqual(ACTION_OPTIONS, [
    { value: '', label: 'Todas las acciones' },
    { value: 'CREATE', label: 'Creación' },
    { value: 'UPDATE', label: 'Actualización' },
    { value: 'DELETE', label: 'Eliminación' },
  ]);
});

test('formatea duración, valores compuestos y nombres sin acentos', () => {
  assert.equal(formatDurationFromMs(null), '-');
  assert.equal(formatDurationFromMs(0), '-');
  assert.equal(formatDurationFromMs(-10), '-');
  assert.equal(formatDurationFromMs(86400000), '1 día');
  assert.equal(formatDurationFromMs(172800000), '2 días');
  assert.equal(valueOrDash({ name: 'Sede' }), 'Sede');
  assert.equal(valueOrDash({ nombre_completo: 'Ana' }), 'Ana');
  assert.equal(valueOrDash('  '), '-');
  assert.equal(normalizeText('  Disposición '), 'DISPOSICION');
});

test('encuentra un campo modificado sin distinguir acentos y usa su valor anterior como respaldo', () => {
  const changes = [
    { field: 'Ubicación', from: 'Sede A', to: 'Sede B' },
    { field: 'Serie', from: 'SN-1', to: null },
  ];

  assert.equal(changedFieldValue('UBICACION', changes), 'Sede B');
  assert.equal(changedFieldValue('Serie', changes), 'SN-1');
  assert.equal(changedFieldValue('Marca', changes), null);
  assert.equal(changedFieldValue('Marca', 'no es una lista'), null);
});

test('construye el comprobante desde snapshot y completa datos faltantes del movimiento', () => {
  const preview = buildTransferPreviewDevice({
    transfer_snapshot: {
      device_name: 'Snapshot laptop',
      ubication_name: '',
      department_name: '',
      ubication_destino_name: '',
      department_destino_name: '',
      userTransfiere: '',
      userRecibe: '',
      serie: '',
      tag: '',
      status_name: '',
      observation: '',
    },
    moved_by: { name: 'Técnico' },
    previous_user: 'Rosa',
    new_user: 'Luis',
    previous_ubication: 'Sede A',
    previous_department: 'Finanzas',
    new_ubication: 'Sede B',
    new_department: 'Legal',
    brand_name: 'Marca actual',
    model_name: 'Modelo actual',
    serie: 'SER-01',
    tag: 'AA-10',
    new_status: 'ACTIVO',
    new_observation: 'Revisado',
  });

  assert.equal(preview.device_name, 'Snapshot laptop');
  assert.equal(preview.technicianName, 'Técnico');
  assert.equal(preview.role, 'transfiere');
  assert.equal(preview.userName, 'Técnico');
  assert.equal(preview.userTransfiere, 'Técnico');
  assert.equal(preview.userRecibe, 'Luis');
  assert.equal(preview.ubication_name, 'Sede A');
  assert.equal(preview.department_name, 'Finanzas');
  assert.equal(preview.ubication_destino_name, 'Sede B');
  assert.equal(preview.department_destino_name, 'Legal');
  assert.equal(preview.brand_name, 'Marca actual');
  assert.equal(preview.model_name, 'Modelo actual');
  assert.equal(preview.serie, 'SER-01');
  assert.equal(preview.tag, 'AA-10');
  assert.equal(preview.status_name, 'ACTIVO');
  assert.equal(preview.observation, 'Revisado');
});

test('construye el comprobante desde el historial cuando no hay snapshot', () => {
  const preview = buildTransferPreviewDevice({
    moved_by: { name: 'Técnico' },
    previous_user: 'Rosa',
    new_user: 'Luis',
    previous_ubication: { name: 'Sede A' },
    previous_department: { name: 'Finanzas' },
    new_ubication: { name: 'Sede B' },
    new_department: { name: 'Legal' },
    changed_fields: [
      { field: 'Equipo', to: 'Laptop nueva' },
      { field: 'Marca', to: 'Marca nueva' },
      { field: 'Serie', to: 'SN-2' },
      { field: 'Marbete', to: 'AA-12' },
      { field: 'Estado', to: 'ACTIVO' },
      { field: 'Observación', to: 'Inspeccionado' },
    ],
    device_name: 'Laptop anterior',
    brand_name: 'Marca guardada',
    model_name: 'Modelo guardado',
    serie: 'SN-1',
    tag: 'AA-11',
    new_status: 'PENDIENTE',
    new_observation: 'Nota guardada',
  });

  assert.equal(preview.role, 'transfiere');
  assert.equal(preview.technicianName, 'Técnico');
  assert.equal(preview.userTransfiere, 'Rosa');
  assert.equal(preview.userRecibe, 'Luis');
  assert.equal(preview.ubication_name, 'Sede A');
  assert.equal(preview.department_destino_name, 'Legal');
  assert.equal(preview.device_name, 'Laptop nueva');
  assert.equal(preview.brand_name, 'Marca guardada');
  assert.equal(preview.model_name, 'Modelo guardado');
  assert.equal(preview.serie, 'SN-2');
  assert.equal(preview.tag, 'AA-12');
  assert.equal(preview.status_name, 'ACTIVO');
  assert.equal(preview.observation, 'Inspeccionado');
});
