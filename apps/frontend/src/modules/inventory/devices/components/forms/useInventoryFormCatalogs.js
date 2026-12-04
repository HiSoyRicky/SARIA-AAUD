import { useEffect, useState } from 'react';
import { Inventory } from '../../services/inventory.api';

const EMPTY_OPTIONS = {
  devices: [],
  brands: [],
  models: [],
  statuses: [],
  assetTypes: [],
  assetExtensions: [],
  classificationRules: [],
  vehicleCatalog: [],
};

export default function useInventoryFormCatalogs(initialData, setFormData) {
  const [options, setOptions] = useState(EMPTY_OPTIONS);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  useEffect(() => {
    async function fetchOptions() {
      try {
        setLoadingOptions(true);
        const [
          devices,
          brands,
          models,
          statuses,
          assetTypes,
          assetExtensions,
          classificationRules,
          vehicleCatalog,
        ] = await Promise.all([
          Inventory.fetchDeviceTypes(),
          Inventory.fetchBrands(),
          Inventory.fetchModels(),
          Inventory.fetchStatuses(),
          Inventory.fetchAssetTypes(),
          Inventory.fetchAssetExtensions(),
          Inventory.fetchClassificationRules(),
          Inventory.fetchVehicleCatalog().catch(() => []),
        ]);
        const currentRule = initialData.classification_rule?.id
          ? {
              ...initialData.classification_rule,
              label:
                initialData.classification_rule.label ||
                initialData.classification_rule.classification?.description ||
                initialData.classification?.description,
              asset_type: initialData.classification_rule.asset_type || initialData.asset_type,
              extension:
                initialData.classification_rule.extension || initialData.extension?.extension,
            }
          : null;
        const rulesWithAssignedLegacy =
          currentRule &&
          !classificationRules.some((rule) => String(rule.id) === String(currentRule.id))
            ? [...classificationRules, currentRule]
            : classificationRules.map((rule) =>
                String(rule.id) === String(currentRule?.id) ? currentRule : rule
              );
        setOptions({
          devices,
          brands,
          models,
          statuses,
          assetTypes,
          assetExtensions,
          classificationRules: rulesWithAssignedLegacy,
          vehicleCatalog,
        });

        const isVehicleRecord =
          initialData.asset_type?.code === 'VEHICLE' || Boolean(initialData.vehicle_details);
        const vehicleRule = classificationRules.find(
          (rule) =>
            rule.asset_type?.code === 'VEHICLE' &&
            rule.extension?.code === 'VEHICLES' &&
            rule.classification?.code_new === '12040302'
        );

        if (isVehicleRecord && !initialData.classification_rule?.id && vehicleRule) {
          setFormData((current) => ({
            ...current,
            asset_type_id: current.asset_type_id || String(vehicleRule.asset_type.id),
            extension_id: current.extension_id || String(vehicleRule.extension.id),
            classification_rule_id: String(vehicleRule.id),
            item_selection: `rule:${vehicleRule.id}`,
          }));
        }
      } catch (error) {
        console.error('Error fetching options:', error);
        setFetchError('Error al cargar opciones. Verifica la conexión o el backend.');
      } finally {
        setLoadingOptions(false);
      }
    }

    fetchOptions();
  }, [
    initialData.asset_type,
    initialData.classification?.description,
    initialData.classification_rule,
    initialData.extension?.extension,
    initialData.vehicle_details,
    setFormData,
  ]);

  return { options, loadingOptions, fetchError };
}
