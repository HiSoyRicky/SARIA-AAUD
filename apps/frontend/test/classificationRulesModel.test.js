import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EMPTY_FORM,
  NO_EXTENSION,
  buildRulePayload,
  filterAndSortRules,
  getAvailableAssetTypes,
  getAvailableDevices,
  getAvailableExtensions,
  getAvailableClassifications,
  isClassificationCompatible,
  isCompatibleRule,
  normalizeRule,
  updateRuleFormState,
} from '../src/modules/admin/components/classificationRules/classificationRulesModel.js';

test('normaliza reglas legacy y conserva campos nulos y sin extensión', () => {
  const rule = normalizeRule({
    id: 7,
    device_id: 42,
    asset_type: { id: 2 },
    extension: null,
    administrative_area: null,
    classification: null,
    is_default: 0,
    active: 1,
  });

  assert.equal(rule.scope, 'DEVICE');
  assert.equal(rule.device_id, '42');
  assert.equal(rule.asset_type_id, '2');
  assert.equal(rule.extension_id, NO_EXTENSION);
  assert.equal(rule.administrative_area_id, '');
  assert.equal(rule.classification_id, '');
  assert.equal(rule.is_default, false);
  assert.equal(rule.active, true);
});

test('acepta las extensiones esperadas y limita la regla vehicular al código oficial', () => {
  assert.equal(
    isCompatibleRule({ asset_type: { code: 'TECHNOLOGY' }, extension: { code: 'DEVICES' } }),
    true
  );
  assert.equal(
    isCompatibleRule({ asset_type: { code: 'PROPERTY' }, extension: { code: 'PROPERTIES' } }),
    true
  );
  assert.equal(
    isCompatibleRule({
      asset_type: { code: 'VEHICLE' },
      extension: { code: 'VEHICLES' },
      classification: { code_new: '12040302' },
    }),
    true
  );
  assert.equal(
    isCompatibleRule({
      asset_type: { code: 'VEHICLE' },
      extension: { code: 'VEHICLES' },
      classification: { code_new: '12040320' },
    }),
    false
  );
  assert.equal(
    isCompatibleRule({ asset_type: { code: 'TECHNOLOGY' }, extension: { code: 'PROPERTIES' } }),
    false
  );
});

test('filtra clasificaciones por tipo sin ampliar exclusiones patrimoniales', () => {
  const classifications = [
    { id: 1, code_new: '12040302' },
    { id: 2, code_new: '12040320' },
    { id: 3, code_new: '12040322' },
    { id: 4, code_new: '12040325' },
    { id: 5, code_new: '12050101' },
  ];
  const types = [
    { id: 1, code: 'TECHNOLOGY' },
    { id: 2, code: 'VEHICLE' },
    { id: 3, code: 'PROPERTY' },
  ];

  assert.deepEqual(
    getAvailableClassifications(types, classifications, '1').map((item) => item.id),
    [2, 4]
  );
  assert.deepEqual(
    getAvailableClassifications(types, classifications, '2').map((item) => item.id),
    [1]
  );
  assert.deepEqual(
    getAvailableClassifications(types, classifications, '3').map((item) => item.id),
    [3, 4, 5]
  );
  assert.deepEqual(getAvailableClassifications(types, classifications, ''), []);
  assert.equal(isClassificationCompatible('PROPERTY', '12040323'), false);
});

test('filtra y ordena reglas por equipo sin mutar la colección original', () => {
  const source = [
    { id: 3, scope: 'DEVICE', device_id: 3, device: { id: 3, name: 'Árbol' }, asset_type: { code: 'TECHNOLOGY', id: 1 } },
    { id: 2, scope: 'DEVICE', device_id: 2, device: { id: 2, name: 'Zorro' }, asset_type: { code: 'TECHNOLOGY', id: 1 } },
    { id: 1, scope: 'DEVICE', device_id: 1, device: { id: 1, name: 'Árbol' }, asset_type: { code: 'TECHNOLOGY', id: 1 } },
  ];
  const before = [...source];
  const filters = {
    scope: '',
    device: '',
    assetType: '',
    extension: '',
    area: '',
    classification: '',
    active: '',
    default: '',
  };
  const result = filterAndSortRules(source, filters, 'arbol');

  assert.deepEqual(result.map((rule) => rule.id), [1, 3]);
  assert.deepEqual(source, before);
  assert.deepEqual(
    filterAndSortRules(source, { ...filters, scope: 'GENERIC' }, '').map((rule) => rule.id),
    []
  );
});

test('oculta devices con regla existente excepto el que se está editando', () => {
  const devices = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const rules = [{ id: 10, device_id: 1 }, { id: 11, device_id: 2 }];

  assert.deepEqual(getAvailableDevices(rules, devices, null).map((item) => item.id), [3]);
  assert.deepEqual(getAvailableDevices(rules, devices, 10).map((item) => item.id), [1, 3]);
});

test('limita tipos y extensiones a reglas compatibles y perfiles observados', () => {
  const rules = [
    {
      asset_type: { id: 1, code: 'TECHNOLOGY' },
      extension: { id: 10, code: 'DEVICES' },
      classification: { code_new: '12040325' },
    },
    {
      asset_type: { id: 2, code: 'PROPERTY' },
      extension: { id: 20, code: 'PROPERTIES' },
      classification: { code_new: '12050101' },
    },
  ];

  assert.deepEqual(
    getAvailableAssetTypes([{ id: 1 }, { id: 2 }], rules, ['2'], false).map((item) => item.id),
    [2]
  );
  assert.deepEqual(
    getAvailableExtensions([{ id: 10 }, { id: 20 }], [rules[0]]).map((item) => item.id),
    [10]
  );
});

test('resetea campos dependientes al cambiar scope, device, type y extension', () => {
  const form = {
    ...EMPTY_FORM,
    scope: 'GENERIC',
    is_default: true,
    device_id: '9',
    asset_type_id: '4',
    extension_id: '8',
    administrative_area_id: '6',
    classification_id: '3',
  };
  const profile = { '2': ['5'] };

  assert.equal(updateRuleFormState(form, 'scope', 'DEVICE', profile).is_default, false);
  assert.equal(updateRuleFormState(form, 'scope', 'GENERIC', profile).device_id, '');
  assert.deepEqual(
    updateRuleFormState(form, 'device_id', '2', profile),
    { ...form, device_id: '2', asset_type_id: '5', extension_id: '', administrative_area_id: '', classification_id: '' }
  );
  assert.equal(updateRuleFormState(form, 'asset_type_id', '7', profile).extension_id, '');
  assert.equal(updateRuleFormState(form, 'extension_id', '8', profile).classification_id, '');
  assert.equal(updateRuleFormState(form, 'administrative_area_id', '9', profile).classification_id, '');
});

test('serializa regla genérica y sentinel de extensión con el payload existente', () => {
  const payload = buildRulePayload({
    ...EMPTY_FORM,
    scope: 'GENERIC',
    asset_type_id: '2',
    extension_id: NO_EXTENSION,
    administrative_area_id: '4',
    classification_id: '8',
    is_default: true,
    active: false,
  });

  assert.deepEqual(payload, {
    device_id: null,
    asset_type_id: 2,
    extension_id: null,
    administrative_area_id: 4,
    classification_id: 8,
    is_default: true,
    active: false,
  });
});
