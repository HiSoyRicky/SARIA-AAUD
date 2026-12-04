import assert from 'node:assert/strict';
import * as classificationRulesRepository from '../../src/modules/inventory/classification-rules.repository.js';
import { syncInventoryClassification } from '../../src/modules/inventory/classification-sync.service.js';

export async function runClassificationWorkflows({
  request,
  directDb,
  loggedIn,
  user,
  fixture,
  suffix,
  status,
  technology,
  deviceExtension,
  device,
  classification,
  location,
  department,
  administrativeArea,
}) {
  const auth = { cookie: loggedIn.cookie };
  const csrf = loggedIn.body.csrfToken;
  const rulePath = '/api/inventory/classification-rules';
  const baseRule = {
    device_id: null,
    classification_id: classification.id,
    asset_type_id: technology.id,
    extension_id: deviceExtension.id,
    administrative_area_id: administrativeArea.id,
    active: true,
    is_default: false,
  };
  const createRule = (body) => request({
    path: rulePath,
    method: 'POST',
    ...auth,
    csrfToken: csrf,
    body,
  });
  const updateRule = (id, body) => request({
    path: `${rulePath}/${id}`,
    method: 'PUT',
    ...auth,
    csrfToken: csrf,
    body,
  });
  const setRuleActive = (id, active) => request({
    path: `${rulePath}/${id}/status`,
    method: 'PATCH',
    ...auth,
    csrfToken: csrf,
    body: { active },
  });
  const resolve = (body) => request({
    path: `${rulePath}/resolve`,
    method: 'POST',
    ...auth,
    csrfToken: csrf,
    body,
  });
  const trackRule = (id) => {
    const parsed = Number(id);
    if (Number.isInteger(parsed) && parsed > 0 && !fixture.classificationRuleIds.includes(parsed)) {
      fixture.classificationRuleIds.push(parsed);
    }
  };
  const createClassification = async (code, description) => {
    const row = await directDb.inventory_asset_classifications.create({
      data: {
        code_new: `${code}${suffix}`,
        description: `${description} ${suffix}`,
        level: 5,
        is_assignable: true,
        active: true,
        source: `pgit-${suffix}`,
        source_version: '1.0',
      },
    });
    fixture.classificationIds.push(row.id);
    return row;
  };
  const createArea = async (name) => {
    const row = await directDb.inventory_administrative_areas.create({
      data: { name: `PGIT ${name} ${suffix}` },
    });
    fixture.administrativeAreaIds.push(row.id);
    return row;
  };

  const deviceRuleResponse = await createRule({
    ...baseRule,
    device_id: device.id,
    is_default: false,
  });
  assert.equal(deviceRuleResponse.status, 201, JSON.stringify(deviceRuleResponse.body));
  const deviceRuleId = deviceRuleResponse.body.id;
  trackRule(deviceRuleId);
  assert.ok(deviceRuleId);
  const createdRuleAudit = await directDb.activity_logs.count({
    where: {
      entity_type: 'INVENTORY_ASSET_CLASSIFICATION_RULES',
      entity_id: deviceRuleId,
      action: 'CREATE',
      user_id: user.id,
    },
  });
  assert.equal(createdRuleAudit, 1, 'El alta de una regla debe registrar su auditoría con el usuario autenticado.');

  const listedRules = await request({ path: `${rulePath}/manage?device_id=${device.id}`, ...auth });
  assert.equal(listedRules.status, 200);
  assert.ok(listedRules.body.data.some((rule) => rule.id === deviceRuleId));

  const readRule = await request({ path: `${rulePath}/${deviceRuleId}`, ...auth });
  assert.equal(readRule.status, 200);
  assert.equal(readRule.body.id, deviceRuleId);

  const resolvedDeviceRule = await resolve({
    device_id: device.id,
    asset_type_id: technology.id,
    extension_id: deviceExtension.id,
    administrative_area_id: administrativeArea.id,
  });
  assert.equal(resolvedDeviceRule.status, 200);
  assert.equal(resolvedDeviceRule.body.asset_classification_rule_id, deviceRuleId);

  const duplicateDeviceRule = await createRule({
    ...baseRule,
    device_id: device.id,
    classification_id: classification.id,
    is_default: false,
  });
  assert.equal(duplicateDeviceRule.status, 409);

  const forbiddenGlobalRule = await createRule({ ...baseRule, administrative_area_id: null });
  assert.equal(forbiddenGlobalRule.status, 400);

  const defaults = await directDb.inventory_asset_classification_rules.findMany({
    where: {
      active: true,
      device_id: null,
      asset_type_id: technology.id,
      extension_id: deviceExtension.id,
      is_default: true,
    },
    select: { id: true, administrative_area_id: true },
    orderBy: { id: 'asc' },
  });
  assert.equal(defaults.length, 1, 'El fixture debe tener una única regla predeterminada activa para tecnología/dispositivos.');
  const fallbackArea = await createArea('Área sin regla exacta');
  const resolvedDefault = await resolve({
    asset_type_id: technology.id,
    extension_id: deviceExtension.id,
    administrative_area_id: fallbackArea.id,
  });
  assert.equal(resolvedDefault.status, 200, JSON.stringify(resolvedDefault.body));
  assert.equal(resolvedDefault.body.asset_classification_rule_id, defaults[0].id);

  const inventoryTag = `PGIT-CLASSIFY-${suffix}`;
  fixture.inventoryTags.push(inventoryTag);
  const inventoryItem = await directDb.inventory_items.create({
    data: {
      tag: inventoryTag,
      description: 'Bien sintético para sincronización de clasificación',
      id_ubication: location.id,
      id_department: department.id,
      id_status: status.id,
      id_administrative_area: administrativeArea.id,
      asset_type_id: technology.id,
      extension_id: deviceExtension.id,
      created_by: user.id,
    },
  });
  fixture.inventoryItemIds.push(inventoryItem.id);

  const genericRuleResponse = await createRule(baseRule);
  assert.equal(genericRuleResponse.status, 201, JSON.stringify(genericRuleResponse.body));
  const genericRuleId = genericRuleResponse.body.id;
  trackRule(genericRuleId);
  const synchronizedItem = await directDb.inventory_items.findUnique({ where: { id: inventoryItem.id } });
  assert.equal(synchronizedItem.asset_classification_rule_id, genericRuleId);
  assert.equal(synchronizedItem.id_administrative_area, administrativeArea.id);
  const syncAudits = await directDb.activity_logs.count({
    where: {
      entity_type: 'BD_INVENTORY',
      entity_id: inventoryItem.id,
      action: 'UPDATE',
      source: 'inventory.classification-sync',
    },
  });
  assert.equal(syncAudits, 1, 'Crear la regla y sincronizar el bien debe generar una auditoría en PostgreSQL.');

  const exactResolution = await resolve({
    asset_type_id: technology.id,
    extension_id: deviceExtension.id,
    administrative_area_id: administrativeArea.id,
  });
  assert.equal(exactResolution.status, 200);
  assert.equal(exactResolution.body.asset_classification_rule_id, genericRuleId, 'La regla exacta debe superar a la predeterminada.');

  const alternateClassification = await createClassification('12040398', 'Clasificación alternativa');
  const updateResponse = await updateRule(genericRuleId, {
    ...baseRule,
    classification_id: alternateClassification.id,
  });
  assert.equal(updateResponse.status, 200, JSON.stringify(updateResponse.body));
  assert.equal(updateResponse.body.classification.id, alternateClassification.id);
  const updatedRule = await directDb.inventory_asset_classification_rules.findUnique({ where: { id: genericRuleId } });
  assert.equal(updatedRule.classification_id, alternateClassification.id);

  const deactivateResponse = await setRuleActive(genericRuleId, false);
  assert.equal(deactivateResponse.status, 200, JSON.stringify(deactivateResponse.body));
  const itemAfterDeactivate = await directDb.inventory_items.findUnique({ where: { id: inventoryItem.id } });
  assert.equal(itemAfterDeactivate.asset_classification_rule_id, defaults[0].id, 'Al desactivar la regla exacta, el bien debe resolver al default único activo.');
  assert.equal(itemAfterDeactivate.id_administrative_area, administrativeArea.id, 'El default histórico sin área debe preservar el área del bien.');

  await directDb.inventory_items.update({
    where: { id: inventoryItem.id },
    data: { asset_classification_rule_id: null },
  });
  const activateResponse = await setRuleActive(genericRuleId, true);
  assert.equal(activateResponse.status, 200, JSON.stringify(activateResponse.body));
  const itemAfterActivate = await directDb.inventory_items.findUnique({ where: { id: inventoryItem.id } });
  assert.equal(itemAfterActivate.asset_classification_rule_id, genericRuleId);
  const statusAuditCount = await directDb.activity_logs.count({
    where: {
      entity_type: 'INVENTORY_ASSET_CLASSIFICATION_RULES',
      entity_id: genericRuleId,
      action: 'STATUS_CHANGE',
      user_id: user.id,
    },
  });
  assert.equal(statusAuditCount, 2, 'Desactivar y activar la regla deben producir dos auditorías de estado.');

  const rollbackSyncTag = `PGIT-CLASSIFY-ROLLBACK-${suffix}`;
  fixture.inventoryTags.push(rollbackSyncTag);
  const rollbackSyncItem = await directDb.inventory_items.create({
    data: {
      tag: rollbackSyncTag,
      description: 'Bien sintético para rollback de sincronización',
      id_ubication: location.id,
      id_department: department.id,
      id_status: status.id,
      id_administrative_area: administrativeArea.id,
      asset_type_id: technology.id,
      extension_id: deviceExtension.id,
      created_by: user.id,
    },
  });
  fixture.inventoryItemIds.push(rollbackSyncItem.id);
  const rollbackSyncCause = new Error('rollback intencional de auditoría de sincronización');
  await assert.rejects(
    classificationRulesRepository.withTransaction(async (tx) => {
      const syncResult = await syncInventoryClassification({
        db: tx,
        genericScopes: [{
          assetTypeId: technology.id,
          extensionId: deviceExtension.id,
          administrativeAreaId: administrativeArea.id,
        }],
        userId: user.id,
      });
      assert.equal(syncResult.updated, 1, 'La transacción debe alcanzar a cambiar el bien de rollback.');
      throw rollbackSyncCause;
    }),
    (error) => error === rollbackSyncCause
  );
  const itemAfterSyncRollback = await directDb.inventory_items.findUnique({
    where: { id: rollbackSyncItem.id },
  });
  assert.equal(itemAfterSyncRollback.asset_classification_rule_id, null);
  const rolledBackSyncAudits = await directDb.activity_logs.count({
    where: {
      entity_type: 'BD_INVENTORY',
      entity_id: rollbackSyncItem.id,
      action: 'UPDATE',
      source: 'inventory.classification-sync',
    },
  });
  assert.equal(rolledBackSyncAudits, 0, 'El evento de sincronización también debe revertirse.');

  const competingClassification = await createClassification('12040397', 'Clasificación competidora');
  const duplicateExact = await createRule({
    ...baseRule,
    classification_id: competingClassification.id,
  });
  assert.equal(duplicateExact.status, 201, JSON.stringify(duplicateExact.body));
  trackRule(duplicateExact.body.id);
  const ambiguousExact = await resolve({
    asset_type_id: technology.id,
    extension_id: deviceExtension.id,
    administrative_area_id: administrativeArea.id,
  });
  assert.equal(ambiguousExact.status, 409);
  assert.equal(ambiguousExact.body.code, 'AMBIGUOUS_CLASSIFICATION_RULE');

  const otherArea = await createArea('Área adicional');
  const unmatchedArea = await createArea('Área sin coincidencias');
  const defaultRule = await createRule({
    ...baseRule,
    classification_id: competingClassification.id,
    administrative_area_id: otherArea.id,
    is_default: true,
  });
  assert.equal(defaultRule.status, 201, JSON.stringify(defaultRule.body));
  trackRule(defaultRule.body.id);
  const ambiguousDefault = await resolve({
    asset_type_id: technology.id,
    extension_id: deviceExtension.id,
    administrative_area_id: unmatchedArea.id,
  });
  assert.equal(ambiguousDefault.status, 409);
  assert.equal(ambiguousDefault.body.code, 'AMBIGUOUS_CLASSIFICATION_RULE');

  const noMatch = await resolve({
    asset_type_id: technology.id,
    extension_id: null,
    administrative_area_id: unmatchedArea.id,
  });
  assert.equal(noMatch.status, 200, JSON.stringify(noMatch.body));
  assert.equal(noMatch.body.asset_classification_rule_id, null);

  const rollbackArea = await createArea('Rollback de auditoría');
  const ruleAudit = {
    device_id: null,
    classification_id: alternateClassification.id,
    asset_type_id: technology.id,
    extension_id: deviceExtension.id,
    administrative_area_id: rollbackArea.id,
    active: true,
    is_default: false,
  };
  let rolledBackRuleId = null;
  const rollbackCause = new Error('rollback intencional de clasificación para prueba');
  await assert.rejects(
    classificationRulesRepository.withTransaction(async (tx) => {
      const created = await classificationRulesRepository.create(ruleAudit, tx);
      rolledBackRuleId = created.id;
      throw rollbackCause;
    }),
    (error) => error === rollbackCause
  );
  assert.ok(rolledBackRuleId);
  trackRule(rolledBackRuleId);
  const rolledBackRows = await directDb.inventory_asset_classification_rules.count({ where: { id: rolledBackRuleId } });
  const rolledBackAuditRows = await directDb.activity_logs.count({
    where: {
      entity_type: 'INVENTORY_ASSET_CLASSIFICATION_RULES',
      entity_id: rolledBackRuleId,
    },
  });
  assert.equal(rolledBackRows, 0, 'La regla de la transacción fallida no debe persistir.');
  assert.equal(rolledBackAuditRows, 0, 'La auditoría asociada debe compartir el rollback de la regla.');

  const deleteAttempt = await request({
    path: `${rulePath}/${genericRuleId}`,
    method: 'DELETE',
    ...auth,
    csrfToken: csrf,
  });
  assert.equal(deleteAttempt.status, 409, 'La eliminación física de reglas debe rechazarse.');
}
