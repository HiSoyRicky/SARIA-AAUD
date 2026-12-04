import { Cpu } from 'lucide-react';
import { CompactSection, InputField, SelectField } from './InventoryFormControls';
import InventoryDeviceFields from './InventoryDeviceFields';
import InventoryPropertyFields from './InventoryPropertyFields';
import InventoryVehicleFields from './InventoryVehicleFields';

export default function InventoryIdentitySection({
  formData,
  errors,
  options,
  isEdit,
  initialData,
  isTechnology,
  isVehicle,
  isProperty,
  isRealEstate,
  hasSelectedItem,
  selectedItemOption,
  selectedRule,
  availableItemOptions,
  brandOptionList,
  filteredModels,
  vehicleBrandId,
  vehicleBrandOptions,
  vehicleModelId,
  vehicleModelOptions,
  vehicleYear,
  vehicleYears,
  vehicleType,
  vehicleTypes,
  vehicleFuel,
  vehicleFuels,
  onChange,
  onAssetTypeChange,
  onItemSelectionChange,
  onBrandChange,
  setFormData,
  isFieldLocked,
  toggleField,
  hasPermission,
  requestCatalogCreation,
  collapsed,
  onToggle,
}) {
  return (
    <CompactSection
      title="Identificación del bien"
      icon={Cpu}
      collapsed={collapsed}
      onToggle={onToggle}
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <SelectField
          label="Tipo de bien / clasificación *"
          name="asset_type_id"
          value={formData.asset_type_id}
          onChange={onAssetTypeChange}
          options={options.assetTypes.map((type) => ({ id: type.id, name: type.name }))}
          error={errors.asset_type_id}
          locked={isFieldLocked('asset_type_id')}
          onToggle={() => toggleField('asset_type_id')}
        />
        <SelectField
          label={isVehicle ? 'Clasificación del vehículo *' : 'Bien / categoría *'}
          name="item_selection"
          value={formData.item_selection}
          onChange={onItemSelectionChange}
          options={[
            ...(!selectedItemOption && isEdit && initialData.classification_rule?.id
              ? [
                  {
                    id: `rule:${initialData.classification_rule.id}`,
                    name:
                      selectedRule?.classification?.description ||
                      initialData.classification?.description ||
                      'Clasificación actual del activo',
                  },
                ]
              : []),
            ...availableItemOptions.map((option) => ({
              id: option.value,
              name: option.label,
            })),
          ]}
          error={errors.item_selection}
          disabled={!formData.asset_type_id}
          locked={isFieldLocked('item_selection')}
          onToggle={() => toggleField('item_selection')}
        />
        <InputField
          label="Marbete *"
          name="tag"
          value={formData.tag}
          onChange={onChange}
          error={errors.tag}
          locked={isFieldLocked('tag')}
          onToggle={() => toggleField('tag')}
        />

        <InventoryDeviceFields
          isTechnology={isTechnology}
          showLegacyDeviceFields={
            !isTechnology && !isVehicle && hasSelectedItem && selectedItemOption?.deviceId
          }
          formData={formData}
          brandOptionList={brandOptionList}
          filteredModels={filteredModels}
          errors={errors}
          onChange={onChange}
          onBrandChange={onBrandChange}
          isFieldLocked={isFieldLocked}
          toggleField={toggleField}
          hasPermission={hasPermission}
          requestCatalogCreation={requestCatalogCreation}
        />

        {isVehicle && (
          <InventoryVehicleFields
            formData={formData}
            errors={errors}
            vehicleBrandId={vehicleBrandId}
            vehicleBrandOptions={vehicleBrandOptions}
            vehicleModelId={vehicleModelId}
            vehicleModelOptions={vehicleModelOptions}
            vehicleYear={vehicleYear}
            vehicleYears={vehicleYears}
            vehicleType={vehicleType}
            vehicleTypes={vehicleTypes}
            vehicleFuel={vehicleFuel}
            vehicleFuels={vehicleFuels}
            setFormData={setFormData}
            isFieldLocked={isFieldLocked}
            toggleField={toggleField}
            hasPermission={hasPermission}
            requestCatalogCreation={requestCatalogCreation}
            onChange={onChange}
          />
        )}

        <InventoryPropertyFields
          formData={formData}
          isProperty={isProperty}
          isRealEstate={isRealEstate}
          hasSelectedItem={hasSelectedItem}
          onChange={onChange}
          isFieldLocked={isFieldLocked}
          toggleField={toggleField}
        />
      </div>
    </CompactSection>
  );
}
