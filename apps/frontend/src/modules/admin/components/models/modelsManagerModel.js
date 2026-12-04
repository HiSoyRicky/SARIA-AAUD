import normalizeCatalogName from '../../../../shared/utils/normalizeCatalogName.js';

function matchesCatalogSelection(model, brandId, deviceId, catalogType) {
  return (
    Number(model.id_brand) === Number(brandId) &&
    (catalogType === 'VEHICLE'
      ? model.id_device == null
      : Number(model.id_device) === Number(deviceId))
  );
}

export function filterAndSortModels(models, brands, devices, search, catalogType) {
  const term = normalizeCatalogName(search);

  return models
    .filter((model) => {
      const brandName = brands.find((brand) => brand.id === model.id_brand)?.name || '';
      const deviceName = devices.find((device) => device.id === model.id_device)?.name || '';
      return (
        (normalizeCatalogName(model.name).includes(term) ||
          normalizeCatalogName(brandName).includes(term) ||
          normalizeCatalogName(deviceName).includes(term)) &&
        (catalogType === 'TECHNOLOGY' ? model.id_device != null : model.id_device == null)
      );
    })
    .sort((first, second) => first.name.localeCompare(second.name));
}

export function findDuplicateModel(models, name, brandId, deviceId, catalogType, excludedId = null) {
  const normalizedName = normalizeCatalogName(name);
  if (!normalizedName) return null;

  return (
    models.find(
      (model) =>
        (excludedId == null || Number(model.id) !== Number(excludedId)) &&
        matchesCatalogSelection(model, brandId, deviceId, catalogType) &&
        normalizeCatalogName(model.name) === normalizedName
    ) || null
  );
}

export function findSimilarModels(models, name, brandId, deviceId, catalogType) {
  const term = normalizeCatalogName(name);
  if (!term) return [];

  return models
    .filter((model) => normalizeCatalogName(model.name).includes(term))
    .sort((first, second) => {
      const firstMatches = matchesCatalogSelection(first, brandId, deviceId, catalogType);
      const secondMatches = matchesCatalogSelection(second, brandId, deviceId, catalogType);
      return Number(secondMatches) - Number(firstMatches) || first.name.localeCompare(second.name);
    });
}

export function findSimilarEditingModels(
  models,
  name,
  excludedId,
  brandId,
  deviceId,
  catalogType
) {
  if (!name.trim()) return [];
  const term = normalizeCatalogName(name);

  return models.filter(
    (model) =>
      Number(model.id) !== Number(excludedId) &&
      matchesCatalogSelection(model, brandId, deviceId, catalogType) &&
      normalizeCatalogName(model.name).includes(term)
  );
}
