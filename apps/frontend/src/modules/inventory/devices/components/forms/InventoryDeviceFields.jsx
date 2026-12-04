import { InputField, RequestCatalogAction, SelectField } from './InventoryFormControls';

export default function InventoryDeviceFields({
  isTechnology,
  showLegacyDeviceFields,
  formData,
  brandOptionList,
  filteredModels,
  errors,
  onChange,
  onBrandChange,
  isFieldLocked,
  toggleField,
  hasPermission,
  requestCatalogCreation,
}) {
  const brandRequest =
    hasPermission('creation_requests.create') &&
    hasPermission('brands.read') &&
    !hasPermission('brands.create') && (
      <RequestCatalogAction onClick={() => requestCatalogCreation('BRAND')} label="Solicitar marca" />
    );
  const modelRequest = (deviceId) =>
    hasPermission('creation_requests.create') &&
    hasPermission('models.read') &&
    !hasPermission('models.create') &&
    formData.id_brand && (
      <RequestCatalogAction
        onClick={() => requestCatalogCreation('MODEL', formData.id_brand, deviceId)}
        label="Solicitar modelo"
      />
    );

  return (
    <>
      {isTechnology && (
        <>
          <SelectField
            label="Marca *"
            name="id_brand"
            value={formData.id_brand}
            onChange={onBrandChange}
            options={brandOptionList.map((brand) => ({ id: brand.id, name: brand.name }))}
            error={errors.id_brand}
            disabled={!formData.id_device}
            locked={isFieldLocked('id_brand')}
            onToggle={() => toggleField('id_brand')}
            belowAction={brandRequest}
          />
          <SelectField
            label="Modelo *"
            name="id_model"
            value={formData.id_model}
            onChange={onChange}
            options={filteredModels.map((model) => ({ id: model.id, name: model.name }))}
            error={errors.id_model}
            disabled={!formData.id_brand}
            locked={isFieldLocked('id_model')}
            onToggle={() => toggleField('id_model')}
            belowAction={modelRequest(formData.id_device)}
          />
          <InputField
            label="Serie *"
            name="serie"
            value={formData.serie}
            onChange={onChange}
            error={errors.serie}
            locked={isFieldLocked('serie')}
            onToggle={() => toggleField('serie')}
          />
        </>
      )}
      {showLegacyDeviceFields && (
        <>
          <SelectField
            label="Marca"
            name="id_brand"
            value={formData.id_brand}
            onChange={onBrandChange}
            options={brandOptionList.map((brand) => ({ id: brand.id, name: brand.name }))}
            disabled={!formData.id_device}
            locked={isFieldLocked('id_brand')}
            onToggle={() => toggleField('id_brand')}
            belowAction={brandRequest}
          />
          <SelectField
            label="Modelo"
            name="id_model"
            value={formData.id_model}
            onChange={onChange}
            options={filteredModels.map((model) => ({ id: model.id, name: model.name }))}
            disabled={!formData.id_brand}
            locked={isFieldLocked('id_model')}
            onToggle={() => toggleField('id_model')}
            belowAction={modelRequest(formData.id_device)}
          />
          <InputField
            label="Serie"
            name="serie"
            value={formData.serie}
            onChange={onChange}
            locked={isFieldLocked('serie')}
            onToggle={() => toggleField('serie')}
          />
        </>
      )}
    </>
  );
}
