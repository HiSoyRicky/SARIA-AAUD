import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterAndSortModels,
  findDuplicateModel,
  findSimilarEditingModels,
  findSimilarModels,
} from '../src/modules/admin/components/models/modelsManagerModel.js';

const models = [
  { id: 1, name: 'MÁX 100', id_brand: 2, id_device: 5 },
  { id: 2, name: 'Max 200', id_brand: 3, id_device: 5 },
  { id: 3, name: 'Max 150', id_brand: 2, id_device: null },
];
const brands = [
  { id: 2, name: 'Kyocéra' },
  { id: 3, name: 'Canon' },
];
const devices = [{ id: 5, name: 'Impresora' }];

test('filtra por catálogo, busca marca o dispositivo normalizados y ordena por nombre', () => {
  assert.deepEqual(
    filterAndSortModels(models, brands, devices, 'kyocera', 'TECHNOLOGY').map(({ id }) => id),
    [1]
  );
  assert.deepEqual(
    filterAndSortModels(models, brands, devices, 'max', 'VEHICLE').map(({ id }) => id),
    [3]
  );
  assert.deepEqual(
    filterAndSortModels(models, brands, devices, 'impresora', 'TECHNOLOGY').map(({ id }) => id),
    [1, 2]
  );
});

test('detecta duplicados exactos por marca, tipo y modelo, incluyendo vehículos sin dispositivo', () => {
  assert.equal(findDuplicateModel(models, 'max 100', '2', '5', 'TECHNOLOGY')?.id, 1);
  assert.equal(findDuplicateModel(models, 'MAX 150', 2, '', 'VEHICLE')?.id, 3);
  assert.equal(findDuplicateModel(models, 'max 100', 3, 5, 'TECHNOLOGY'), null);
});

test('las coincidencias nuevas priorizan la combinación seleccionada y mantienen orden alfabético', () => {
  assert.deepEqual(
    findSimilarModels(models, 'max', 2, 5, 'TECHNOLOGY').map(({ id }) => id),
    [1, 3, 2]
  );
});

test('las sugerencias de edición excluyen el propio registro y conservan la combinación', () => {
  assert.deepEqual(
    findSimilarEditingModels(models, 'max', 1, 2, 5, 'TECHNOLOGY').map(({ id }) => id),
    []
  );
  assert.deepEqual(
    findSimilarEditingModels(models, 'max', 2, 2, 5, 'TECHNOLOGY').map(({ id }) => id),
    [1]
  );
});
