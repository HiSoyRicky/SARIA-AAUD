export const NO_EXTENSION = '__none__';

export const EMPTY_FORM = {
  scope: 'DEVICE',
  device_id: '',
  asset_type_id: '',
  extension_id: '',
  administrative_area_id: '',
  classification_id: '',
  is_default: false,
  active: true,
};

const EXPECTED_EXTENSION_BY_TYPE = {
  TECHNOLOGY: 'DEVICES',
  VEHICLE: 'VEHICLES',
  PROPERTY: 'PROPERTIES',
};
const VEHICLE_CLASSIFICATION_CODE = '12040302';
const TECHNOLOGY_EXCLUDED_CODES = new Set(['12040302', '12040322']);
const PROPERTY_EXCLUDED_CODES = new Set(['12040302', '12040320', '12040323', '12040324']);

export function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.details?.message ||
    error?.message ||
    'No fue posible completar la operación.'
  );
}

export function normalizeRule(rule) {
  return {
    ...rule,
    scope: rule.scope || (rule.device_id ? 'DEVICE' : 'GENERIC'),
    device_id: rule.device_id == null ? '' : String(rule.device_id),
    asset_type_id: rule.asset_type?.id == null ? '' : String(rule.asset_type.id),
    extension_id: rule.extension?.id == null ? NO_EXTENSION : String(rule.extension.id),
    administrative_area_id:
      rule.administrative_area?.id == null ? '' : String(rule.administrative_area.id),
    classification_id: rule.classification?.id == null ? '' : String(rule.classification.id),
    is_default: Boolean(rule.is_default),
    active: Boolean(rule.active),
  };
}

export function isCompatibleRule(rule) {
  const typeCode = rule.asset_type?.code;
  const expectedExtension = EXPECTED_EXTENSION_BY_TYPE[typeCode];
  if (expectedExtension && rule.extension?.code !== expectedExtension) return false;
  if (typeCode === 'VEHICLE' && rule.classification?.code_new !== VEHICLE_CLASSIFICATION_CODE) {
    return false;
  }
  return true;
}

export function isClassificationCompatible(typeCode, classificationCode) {
  const code = String(classificationCode || '');
  if (typeCode === 'VEHICLE') return code === VEHICLE_CLASSIFICATION_CODE;
  if (typeCode === 'TECHNOLOGY')
    return code.startsWith('120403') && !TECHNOLOGY_EXCLUDED_CODES.has(code);
  if (typeCode === 'PROPERTY') {
    return (
      (code.startsWith('1204') && !PROPERTY_EXCLUDED_CODES.has(code)) || code.startsWith('1205')
    );
  }
  return false;
}

export function filterAndSortRules(rules, filters, deviceSearch) {
  const normalizedSearch = deviceSearch
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es');

  return rules
    .filter((rule) => {
      const scope = rule.scope || (rule.device_id ? 'DEVICE' : 'GENERIC');
      const deviceName = String(rule.device?.name || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('es');
      return (
        (!normalizedSearch || deviceName.includes(normalizedSearch)) &&
        (!filters.scope || scope === filters.scope) &&
        (!filters.device || String(rule.device?.id) === filters.device) &&
        (!filters.assetType || String(rule.asset_type?.id) === filters.assetType) &&
        (!filters.extension || String(rule.extension?.id) === filters.extension) &&
        (!filters.area || String(rule.administrative_area?.id) === filters.area) &&
        (!filters.classification || String(rule.classification?.id) === filters.classification) &&
        (!filters.active || String(rule.active) === filters.active) &&
        (!filters.default || String(rule.is_default) === filters.default)
      );
    })
    .sort((left, right) => {
      const compare = (a, b) =>
        String(a ?? '').localeCompare(String(b ?? ''), 'es', {
          numeric: true,
          sensitivity: 'base',
        });
      const leftDevice = left.device?.name;
      const rightDevice = right.device?.name;

      if (!leftDevice || !rightDevice) {
        if (leftDevice) return -1;
        if (rightDevice) return 1;
      }

      return (
        compare(leftDevice, rightDevice) ||
        compare(left.asset_type?.code, right.asset_type?.code) ||
        compare(left.extension?.code, right.extension?.code) ||
        compare(left.administrative_area?.name, right.administrative_area?.name) ||
        compare(left.classification?.code_new, right.classification?.code_new) ||
        left.id - right.id
      );
    });
}

export function getAvailableDevices(rules, devices, editingId) {
  const devicesWithRule = new Set(
    rules
      .filter((rule) => rule.id !== editingId)
      .map((rule) => rule.device_id ?? rule.device?.id)
      .filter((id) => id != null)
      .map(String)
  );
  return devices.filter((item) => !devicesWithRule.has(String(item.id)));
}

export function getCompatibleRulesForType(rules, assetTypeId) {
  return rules.filter(
    (rule) => isCompatibleRule(rule) && String(rule.asset_type?.id ?? '') === assetTypeId
  );
}

export function getDeviceRuleForForm(rules, deviceId) {
  return rules.find((rule) => String(rule.device_id ?? rule.device?.id ?? '') === deviceId);
}

export function getLockDeviceAssetType({
  editingId,
  scope,
  observedDeviceTypeIds,
  deviceRuleForForm,
}) {
  return (
    Boolean(editingId) &&
    scope === 'DEVICE' &&
    observedDeviceTypeIds.length === 0 &&
    Boolean(deviceRuleForForm) &&
    isCompatibleRule(deviceRuleForForm)
  );
}

export function getAvailableAssetTypes(
  assetTypes,
  rules,
  observedDeviceTypeIds,
  lockDeviceAssetType,
  deviceRuleForForm
) {
  const typeIds = new Set(
    rules.filter(isCompatibleRule).map((rule) => String(rule.asset_type?.id ?? ''))
  );
  return assetTypes.filter((item) => {
    const itemId = String(item.id);
    if (!typeIds.has(itemId)) return false;
    if (observedDeviceTypeIds.length) return observedDeviceTypeIds.includes(itemId);
    if (lockDeviceAssetType) return itemId === String(deviceRuleForForm?.asset_type?.id);
    return true;
  });
}

export function getAvailableExtensions(extensions, compatibleRulesForType) {
  const extensionIds = new Set(
    compatibleRulesForType.map((rule) =>
      rule.extension?.id == null ? NO_EXTENSION : String(rule.extension.id)
    )
  );
  return extensions.filter((item) => extensionIds.has(String(item.id)));
}

export function getAvailableClassifications(assetTypes, classifications, assetTypeId) {
  const typeCode = assetTypes.find((type) => String(type.id) === assetTypeId)?.code;
  return classifications.filter((item) => isClassificationCompatible(typeCode, item.code_new));
}

export function updateRuleFormState(current, field, value, deviceAssetTypeProfiles) {
  const next = { ...current, [field]: value };
  if (field === 'scope' && value === 'DEVICE') next.is_default = false;
  if (field === 'scope' && value === 'GENERIC') next.device_id = '';
  if (field === 'device_id') {
    const typeIds = deviceAssetTypeProfiles[value] || [];
    next.asset_type_id =
      typeIds.length === 1
        ? typeIds[0]
        : typeIds.includes(current.asset_type_id)
          ? current.asset_type_id
          : '';
    next.extension_id = '';
    next.administrative_area_id = '';
    next.classification_id = '';
  }
  if (field === 'asset_type_id') {
    next.extension_id = '';
    next.administrative_area_id = '';
    next.classification_id = '';
  }
  if (field === 'extension_id') {
    next.administrative_area_id = '';
    next.classification_id = '';
  }
  if (field === 'administrative_area_id') next.classification_id = '';
  return next;
}

export function buildRulePayload(form) {
  return {
    device_id: form.scope === 'DEVICE' ? Number(form.device_id) : null,
    asset_type_id: Number(form.asset_type_id),
    extension_id:
      form.extension_id && form.extension_id !== NO_EXTENSION ? Number(form.extension_id) : null,
    administrative_area_id: Number(form.administrative_area_id),
    classification_id: Number(form.classification_id),
    is_default: form.scope === 'GENERIC' && Boolean(form.is_default),
    active: Boolean(form.active),
  };
}
