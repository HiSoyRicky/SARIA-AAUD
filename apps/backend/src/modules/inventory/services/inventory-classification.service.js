import AppError from '../../../common/utils/AppError.js';
import * as classificationRulesRepository from '../classification-rules.repository.js';

function assertActiveRule(rule) {
  if (!rule) {
    throw new AppError('La regla de clasificación no existe', 400);
  }

  if (!rule.active) {
    throw new AppError('La regla de clasificación está inactiva', 400);
  }

  if (!rule.classification?.active) {
    throw new AppError('La clasificación patrimonial está inactiva', 400);
  }

  if (!rule.classification.is_assignable) {
    throw new AppError('La clasificación patrimonial no es asignable', 400);
  }

  if (!rule.asset_type?.active) {
    throw new AppError('El tipo general de activo está inactivo', 400);
  }

  if (rule.extension && !rule.extension.active) {
    throw new AppError('La extensión técnica está inactiva', 400);
  }

  return rule;
}

export const validateClassificationRule = (rule) => assertActiveRule(rule);

const TECHNOLOGY_EXTENSION_CODE = 'DEVICES';

// Un bien sin regla se registra como tecnológico hasta que se clasifique.
export const isTechnologyRule = (rule) =>
  rule
    ? rule.asset_type?.code === 'TECHNOLOGY' && rule.extension?.code === TECHNOLOGY_EXTENSION_CODE
    : true;

export const resolveClassificationRule = async (ruleOrContext, options = {}) => {
  const findById = options.findById ?? classificationRulesRepository.findById;
  const findActiveByScope = options.findActiveByScope ?? classificationRulesRepository.findActiveByScope;
  const findActiveDefaultsByType =
    options.findActiveDefaultsByType ?? classificationRulesRepository.findActiveDefaultsByType;

  if (typeof ruleOrContext !== 'object' || ruleOrContext === null) {
    const parsedRuleId = Number(ruleOrContext);
    if (!Number.isInteger(parsedRuleId) || parsedRuleId <= 0) {
      throw new AppError('ID de regla de clasificación inválido', 400);
    }
    const rule = await findById(parsedRuleId);
    return assertActiveRule(rule);
  }

  const {
    deviceId = null,
    assetTypeId = null,
    extensionId = null,
    administrativeAreaId = null,
  } = ruleOrContext;

  const candidates =
    deviceId !== null
      ? [{ deviceId }]
      : [
          { deviceId: null, assetTypeId, extensionId, administrativeAreaId },
        ];


  for (const candidate of candidates) {
    if (candidate.deviceId === null && !Number.isInteger(Number(candidate.assetTypeId))) {
      continue;
    }

    const found = await findActiveByScope(candidate);
    const matches = Array.isArray(found) ? found : found ? [found] : [];
    if (matches.length > 1) {
      throw new AppError(
        'Hay varias reglas de clasificación para este alcance; revise su configuración.',
        409,
        'AMBIGUOUS_CLASSIFICATION_RULE'
      );
    }
    if (matches.length === 1) {
      return assertActiveRule(matches[0]);
    }
  }

  if (deviceId === null) {
    const assetType = Number(assetTypeId);
    if (!Number.isInteger(assetType) || assetType <= 0) return null;
    const found = await findActiveDefaultsByType({ assetTypeId: assetType, extensionId });
    const matches = Array.isArray(found) ? found : found ? [found] : [];
    if (matches.length > 1) {
      throw new AppError(
        'Hay varias reglas predeterminadas para este alcance; revise su configuración.',
        409,
        'AMBIGUOUS_CLASSIFICATION_RULE'
      );
    }
    if (matches.length === 1) return assertActiveRule(matches[0]);
  }

  return null;
};

export const validateExtensionCompatibility = ({ rule, extensionId = null }) => {
  const validatedRule = assertActiveRule(rule);
  const requestedExtensionId = extensionId === null ? null : Number(extensionId);

  if (extensionId !== null && (!Number.isInteger(requestedExtensionId) || requestedExtensionId <= 0)) {
    throw new AppError('ID de extensión técnica inválido', 400);
  }

  if (validatedRule.extension_id !== requestedExtensionId) {
    throw new AppError('La extensión técnica no es compatible con la regla de clasificación', 400);
  }

  return validatedRule;
};
