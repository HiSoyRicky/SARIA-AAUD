import assert from 'node:assert/strict';
import test from 'node:test';
import { planItemClassification } from '../src/modules/inventory/classification-sync.service.js';

const rulesByDevice = new Map([
  [10, { id: 100, device_id: 10, administrative_area_id: 3 }],
  [11, { id: 101, device_id: 11, administrative_area_id: null }],
]);

test('planItemClassification asigna la regla del device y su área', () => {
  const item = {
    asset_classification_rule_id: null,
    id_administrative_area: 1,
    device_details: { id_device: 10 },
  };
  assert.deepEqual(planItemClassification(item, rulesByDevice), {
    asset_classification_rule_id: 100,
    id_administrative_area: 3,
  });
});

test('planItemClassification conserva el área cuando la regla no define área', () => {
  const item = {
    asset_classification_rule_id: null,
    id_administrative_area: 7,
    device_details: { id_device: 11 },
  };
  assert.deepEqual(planItemClassification(item, rulesByDevice), {
    asset_classification_rule_id: 101,
  });
});

test('planItemClassification quita la regla cuando el device ya no tiene regla activa', () => {
  const item = {
    asset_classification_rule_id: 55,
    id_administrative_area: 3,
    device_details: { id_device: 99 },
  };
  assert.deepEqual(planItemClassification(item, rulesByDevice), {
    asset_classification_rule_id: null,
  });
});

test('planItemClassification no cambia un bien sin device y sin regla', () => {
  const item = { asset_classification_rule_id: null, id_administrative_area: 2, device_details: null };
  assert.equal(planItemClassification(item, rulesByDevice), null);
});

test('planItemClassification no cambia un bien ya sincronizado', () => {
  const item = {
    asset_classification_rule_id: 100,
    id_administrative_area: 3,
    device_details: { id_device: 10 },
  };
  assert.equal(planItemClassification(item, rulesByDevice), null);
});

test('planItemClassification conserva la regla genérica asignada aunque exista otra del mismo alcance', () => {
  const assignedRule = {
    id: 201,
    device_id: null,
    asset_type_id: 5,
    extension_id: 2,
    administrative_area_id: 9,
    is_default: true,
  };
  const item = {
    asset_classification_rule_id: 201,
    asset_type_id: 5,
    extension_id: 2,
    id_administrative_area: 9,
    device_details: null,
  };

  assert.equal(
    planItemClassification(
      item,
      rulesByDevice,
      new Map([[201, assignedRule]]),
      [assignedRule, { ...assignedRule, id: 202 }]
    ),
    null
  );
});

test('planItemClassification asigna una única regla genérica del alcance exacto', () => {
  const item = {
    asset_classification_rule_id: null,
    asset_type_id: 5,
    extension_id: 2,
    id_administrative_area: 9,
    device_details: null,
  };
  const rule = {
    id: 201,
    device_id: null,
    asset_type_id: 5,
    extension_id: 2,
    administrative_area_id: 9,
    is_default: false,
  };

  assert.deepEqual(planItemClassification(item, rulesByDevice, new Map(), [rule]), {
    asset_classification_rule_id: 201,
  });
});

test('planItemClassification quita la regla inactiva y no elige entre reglas exactas ambiguas', () => {
  const item = {
    asset_classification_rule_id: 199,
    asset_type_id: 5,
    extension_id: 2,
    id_administrative_area: 9,
    device_details: null,
  };
  const rules = [
    { id: 201, asset_type_id: 5, extension_id: 2, administrative_area_id: 9, is_default: true },
    { id: 202, asset_type_id: 5, extension_id: 2, administrative_area_id: 9, is_default: true },
  ];

  assert.deepEqual(planItemClassification(item, rulesByDevice, new Map(), rules), {
    asset_classification_rule_id: null,
  });
});

test('planItemClassification usa una única regla predeterminada si no hay coincidencia exacta', () => {
  const item = {
    asset_classification_rule_id: null,
    asset_type_id: 5,
    extension_id: 2,
    id_administrative_area: 9,
    device_details: null,
  };
  const rule = {
    id: 203,
    asset_type_id: 5,
    extension_id: 2,
    administrative_area_id: 10,
    is_default: true,
  };

  assert.deepEqual(planItemClassification(item, rulesByDevice, new Map(), [rule]), {
    asset_classification_rule_id: 203,
    id_administrative_area: 10,
  });
});

test('planItemClassification admite una única predeterminada histórica sin área y conserva el área del bien', () => {
  const item = {
    asset_classification_rule_id: null,
    asset_type_id: 5,
    extension_id: 2,
    id_administrative_area: 9,
    device_details: null,
  };
  const rule = {
    id: 204,
    asset_type_id: 5,
    extension_id: 2,
    administrative_area_id: null,
    is_default: true,
  };

  assert.deepEqual(planItemClassification(item, rulesByDevice, new Map(), [rule]), {
    asset_classification_rule_id: 204,
  });
});

test('planItemClassification conserva por ID una predeterminada activa sin área', () => {
  const rule = {
    id: 205,
    asset_type_id: 5,
    extension_id: 2,
    administrative_area_id: null,
    is_default: true,
  };
  const item = {
    asset_classification_rule_id: rule.id,
    asset_type_id: 5,
    extension_id: 2,
    id_administrative_area: 9,
    device_details: null,
  };

  assert.equal(planItemClassification(item, rulesByDevice, new Map([[rule.id, rule]]), [rule]), null);
});

test('planItemClassification no elige entre predeterminadas de distintas áreas', () => {
  const item = {
    asset_classification_rule_id: null,
    asset_type_id: 5,
    extension_id: 2,
    id_administrative_area: 11,
    device_details: null,
  };
  const rules = [
    { id: 206, asset_type_id: 5, extension_id: 2, administrative_area_id: 9, is_default: true },
    { id: 207, asset_type_id: 5, extension_id: 2, administrative_area_id: 10, is_default: true },
  ];

  assert.equal(planItemClassification(item, rulesByDevice, new Map(), rules), null);
});

test('planItemClassification no elige por ID entre varias reglas exactas', () => {
  const item = {
    asset_classification_rule_id: null,
    asset_type_id: 5,
    extension_id: 2,
    id_administrative_area: 9,
    device_details: null,
  };
  const rules = [
    { id: 208, asset_type_id: 5, extension_id: 2, administrative_area_id: 9, is_default: true },
    { id: 209, asset_type_id: 5, extension_id: 2, administrative_area_id: 9, is_default: false },
  ];

  assert.equal(planItemClassification(item, rulesByDevice, new Map(), rules), null);
});

test('planItemClassification no usa reglas genéricas para bienes con device', () => {
  const item = {
    asset_classification_rule_id: null,
    asset_type_id: 5,
    extension_id: 2,
    id_administrative_area: 9,
    device_details: { id_device: 99 },
  };
  const genericRule = {
    id: 201,
    asset_type_id: 5,
    extension_id: 2,
    administrative_area_id: 9,
    is_default: true,
  };

  assert.equal(planItemClassification(item, rulesByDevice, new Map(), [genericRule]), null);
});
