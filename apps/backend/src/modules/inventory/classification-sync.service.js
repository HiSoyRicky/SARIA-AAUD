import { prisma } from '../../config/prisma.js';
import { runWithActivityLoggingSuppressed } from '../../common/services/activityLogger.js';
import * as classificationRulesRepository from './classification-rules.repository.js';
import * as inventoryRepository from './inventory.repository.js';
import { writeInventoryAuditEvent } from './services/inventory-audit.service.js';

function findUniqueRule(rules) {
  return rules.length === 1 ? rules[0] : null;
}

function resolveGenericItemRule(item, rulesById, genericRules) {
  const assignedRule = rulesById.get(item.asset_classification_rule_id);
  if (assignedRule) return assignedRule;

  const matchesScope = (rule) =>
    rule.asset_type_id === item.asset_type_id &&
    rule.extension_id === (item.extension_id ?? null);
  const exactRules = genericRules.filter(
    (rule) => matchesScope(rule) && rule.administrative_area_id === item.id_administrative_area
  );

  if (exactRules.length) return findUniqueRule(exactRules);

  return findUniqueRule(genericRules.filter((rule) => matchesScope(rule) && rule.is_default));
}

export function planItemClassification(
  item,
  rulesByDevice,
  genericRulesById = new Map(),
  genericRules = []
) {
  const deviceId = item.device_details?.id_device ?? null;
  const rule =
    deviceId === null
      ? resolveGenericItemRule(item, genericRulesById, genericRules)
      : (rulesByDevice.get(deviceId) ?? null);
  const nextRuleId = rule?.id ?? null;
  const nextAreaId = rule?.administrative_area_id ?? null;

  const data = {};
  if (item.asset_classification_rule_id !== nextRuleId) {
    data.asset_classification_rule_id = nextRuleId;
  }
  if (rule && item.asset_type_id !== rule.asset_type_id) {
    data.asset_type_id = rule.asset_type_id;
  }
  if (rule && (item.extension_id ?? null) !== (rule.extension_id ?? null)) {
    data.extension_id = rule.extension_id ?? null;
  }
  if (nextAreaId !== null && item.id_administrative_area !== nextAreaId) {
    data.id_administrative_area = nextAreaId;
  }

  return Object.keys(data).length ? data : null;
}

export async function syncInventoryClassification({
  db = prisma,
  deviceIds = null,
  ruleIds = [],
  genericScopes = [],
  userId = null,
} = {}) {
  const targetDeviceIds =
    deviceIds === null ? null : [...new Set(deviceIds.filter((id) => id !== null && id !== undefined))];

  if (targetDeviceIds?.length === 0 && ruleIds.length === 0 && genericScopes.length === 0) {
    return { scanned: 0, updated: 0 };
  }

  const [deviceRules, genericRules] = await Promise.all([
    classificationRulesRepository.findActiveDeviceRules(db),
    classificationRulesRepository.findActiveGenericRules(db),
  ]);
  const rulesByDevice = new Map(deviceRules.map((rule) => [rule.device_id, rule]));
  const genericRulesById = new Map(genericRules.map((rule) => [rule.id, rule]));
  const items = await inventoryRepository.findItemsForClassificationSync(
    { deviceIds: targetDeviceIds, ruleIds, genericScopes },
    db
  );

  return runWithActivityLoggingSuppressed(['inventory_items', 'inventory_item_devices'], async () => {
    let updated = 0;

    for (const item of items) {
      const data = planItemClassification(item, rulesByDevice, genericRulesById, genericRules);
      if (!data) continue;

      const updatedItem = await db.inventory_items.update({
        where: { id: item.id },
        data,
        include: { device_details: true },
      });

      await writeInventoryAuditEvent(db, {
        action: 'UPDATE',
        oldRecord: item,
        newRecord: updatedItem,
        userId,
        source: 'inventory.classification-sync',
      });
      updated += 1;
    }

    return { scanned: items.length, updated };
  });
}
