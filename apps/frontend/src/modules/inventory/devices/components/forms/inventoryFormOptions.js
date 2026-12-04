import { normalizeText } from './inventoryFormModel.js';

export function getInventoryFormOptions(formData, options, { isEdit, initialData }) {
  const filteredBrands = options.brands.filter(
    (brand, index, all) =>
      all.findIndex((candidate) => normalizeText(candidate.name) === normalizeText(brand.name)) ===
      index
  );
  const filteredModels = options.models.filter(
    (model) =>
      String(model.id_brand) === String(formData.id_brand) &&
      String(model.id_device) === String(formData.id_device)
  );
  const selectedModel = options.models.find(
    (model) => String(model.id) === String(formData.id_model)
  );
  const modelBrand = options.brands.find(
    (brand) => String(brand.id) === String(selectedModel?.id_brand)
  );
  const brandOptionList = [
    ...filteredBrands.filter((brand) => String(brand.id) !== String(modelBrand?.id)),
    ...(modelBrand ? [modelBrand] : []),
  ];
  const selectedStatus = options.statuses.find(
    (status) => String(status.id) === String(formData.id_status)
  );
  const selectedAssetType = options.assetTypes.find(
    (type) => String(type.id) === String(formData.asset_type_id)
  );
  const selectedTypeCode = selectedAssetType?.code;
  const rulesForSelectedType = options.classificationRules.filter(
    (rule) => rule.asset_type?.code === selectedTypeCode
  );
  const deviceRuleIds = new Set(
    options.classificationRules
      .filter((rule) => rule.device?.id)
      .map((rule) => String(rule.device.id))
  );
  const availableItemOptions = (() => {
    if (!selectedTypeCode) return [];
    const typedRules = rulesForSelectedType.filter((rule) => rule.extension?.active !== false);
    const optionsFromRules = typedRules
      .filter((rule) => selectedTypeCode !== 'TECHNOLOGY' || rule.device?.id)
      .filter(
        (rule) =>
          selectedTypeCode !== 'PROPERTY' ||
          rule.device?.id ||
          /^(12040[12]|1205)/.test(rule.classification?.code_new || '')
      )
      .map((rule) => ({
        value: `rule:${rule.id}`,
        label:
          rule.device?.name ||
          rule.label ||
          rule.classification?.description ||
          'Sin clasificación',
        rule,
        deviceId: rule.device?.id || '',
      }));
    if (selectedTypeCode !== 'TECHNOLOGY') {
      return optionsFromRules.sort((a, b) =>
        a.label.localeCompare(b.label, 'es', { sensitivity: 'base' })
      );
    }
    const unclassifiedTechnologyDevices = options.devices
      .filter((device) => !deviceRuleIds.has(String(device.id)))
      .map((device) => ({
        value: `device:${device.id}`,
        label: device.name,
        rule: null,
        deviceId: device.id,
      }));
    return [...optionsFromRules, ...unclassifiedTechnologyDevices].sort((a, b) =>
      a.label.localeCompare(b.label, 'es', { sensitivity: 'base' })
    );
  })();
  const selectedItemOption = availableItemOptions.find(
    (option) => option.value === formData.item_selection
  );
  const selectedRule =
    selectedItemOption?.rule || (isEdit ? initialData.classification_rule : null);
  const isVehicle = selectedTypeCode === 'VEHICLE';
  const isProperty = selectedTypeCode === 'PROPERTY';
  const isRealEstate = Boolean(
    selectedRule?.classification?.code_new &&
    /^(120401|120402|1205)/.test(selectedRule.classification.code_new)
  );
  const hasSelectedItem = Boolean(
    selectedItemOption || (isEdit && initialData.classification_rule?.id)
  );
  const existingVehicleCatalog = options.vehicleCatalog.find(
    (entry) =>
      isVehicle &&
      entry.brand.name === formData.vehicle_make &&
      entry.model.name === formData.vehicle_model &&
      String(entry.model_year) === String(formData.vehicle_model_year) &&
      entry.vehicle_type === initialData.vehicle_details?.vehicle_type &&
      entry.fuel_type === initialData.vehicle_details?.fuel_type
  );
  const vehicleBrandId =
    formData.vehicle_catalog_brand_id || existingVehicleCatalog?.id_brand || '';
  const vehicleModelId =
    formData.vehicle_catalog_model_id || existingVehicleCatalog?.id_model || '';
  const vehicleYear = formData.vehicle_catalog_year || existingVehicleCatalog?.model_year || '';
  const vehicleType = formData.vehicle_catalog_type || existingVehicleCatalog?.vehicle_type || '';
  const vehicleFuel = formData.vehicle_catalog_fuel || existingVehicleCatalog?.fuel_type || '';
  const vehicleBrandOptions = [
    ...new Map(
      options.vehicleCatalog.map((entry) => [String(entry.id_brand), entry.brand])
    ).values(),
  ].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  const vehicleModels = options.vehicleCatalog.filter(
    (entry) => String(entry.id_brand) === String(vehicleBrandId)
  );
  const vehicleModelOptions = [
    ...new Map(vehicleModels.map((entry) => [String(entry.id_model), entry.model])).values(),
  ].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  const vehicleYears = [
    ...new Set(
      vehicleModels
        .filter((entry) => String(entry.id_model) === String(vehicleModelId))
        .map((entry) => String(entry.model_year))
    ),
  ].sort((a, b) => Number(b) - Number(a));
  const vehicleTypes = [
    ...new Set(
      vehicleModels
        .filter(
          (entry) =>
            String(entry.id_model) === String(vehicleModelId) &&
            String(entry.model_year) === String(vehicleYear)
        )
        .map((entry) => entry.vehicle_type)
    ),
  ].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  const vehicleFuels = [
    ...new Set(
      vehicleModels
        .filter(
          (entry) =>
            String(entry.id_model) === String(vehicleModelId) &&
            String(entry.model_year) === String(vehicleYear) &&
            entry.vehicle_type === vehicleType
        )
        .map((entry) => entry.fuel_type)
    ),
  ].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  const selectedVehicleCatalog = options.vehicleCatalog.find(
    (entry) =>
      String(entry.id_brand) === String(vehicleBrandId) &&
      String(entry.id_model) === String(vehicleModelId) &&
      String(entry.model_year) === String(vehicleYear) &&
      entry.vehicle_type === vehicleType &&
      entry.fuel_type === vehicleFuel
  );
  const isDiscardedStatus = normalizeText(selectedStatus?.name) === 'DESCARTADO';
  const isTechnology =
    selectedTypeCode === 'TECHNOLOGY' ||
    (!selectedTypeCode && isEdit && Boolean(initialData.id_device));

  return {
    availableItemOptions,
    brandOptionList,
    existingVehicleCatalog,
    filteredModels,
    hasSelectedItem,
    isDiscardedStatus,
    isProperty,
    isRealEstate,
    isTechnology,
    isVehicle,
    selectedItemOption,
    selectedRule,
    selectedStatus,
    selectedTypeCode,
    selectedVehicleCatalog,
    vehicleBrandId,
    vehicleBrandOptions,
    vehicleFuel,
    vehicleFuels,
    vehicleModelId,
    vehicleModelOptions,
    vehicleType,
    vehicleTypes,
    vehicleYear,
    vehicleYears,
  };
}
