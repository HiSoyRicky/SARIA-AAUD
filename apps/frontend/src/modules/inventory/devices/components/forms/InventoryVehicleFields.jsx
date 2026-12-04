import { InputField, RequestCatalogAction, SelectField } from './InventoryFormControls';

export default function InventoryVehicleFields({
  formData,
  errors,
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
  setFormData,
  isFieldLocked,
  toggleField,
  hasPermission,
  requestCatalogCreation,
  onChange,
}) {
  const canRequestBrand =
    hasPermission('creation_requests.create') &&
    hasPermission('brands.read') &&
    !hasPermission('brands.create');
  const canRequestModel =
    hasPermission('creation_requests.create') &&
    hasPermission('models.read') &&
    !hasPermission('models.create');

  return (
    <>
      <SelectField
        label="Marca *"
        name="vehicle_catalog_brand_id"
        value={vehicleBrandId}
        onChange={(event) =>
          setFormData((current) => ({
            ...current,
            vehicle_catalog_brand_id: event.target.value,
            vehicle_catalog_model_id: '',
            vehicle_catalog_year: '',
            vehicle_catalog_type: '',
            vehicle_catalog_fuel: '',
            vehicle_catalog_id: '',
          }))
        }
        options={vehicleBrandOptions.map((brand) => ({ id: brand.id, name: brand.name }))}
        locked={isFieldLocked('vehicle_catalog_brand_id')}
        onToggle={() => toggleField('vehicle_catalog_brand_id')}
        belowAction={canRequestBrand && (
          <RequestCatalogAction onClick={() => requestCatalogCreation('BRAND')} label="Solicitar marca" />
        )}
      />
      <SelectField
        label="Modelo *"
        name="vehicle_catalog_model_id"
        value={vehicleModelId}
        onChange={(event) =>
          setFormData((current) => ({
            ...current,
            vehicle_catalog_model_id: event.target.value,
            vehicle_catalog_year: '',
            vehicle_catalog_type: '',
            vehicle_catalog_fuel: '',
            vehicle_catalog_id: '',
          }))
        }
        options={vehicleModelOptions.map((model) => ({ id: model.id, name: model.name }))}
        disabled={!vehicleBrandId}
        locked={isFieldLocked('vehicle_catalog_model_id')}
        onToggle={() => toggleField('vehicle_catalog_model_id')}
        belowAction={canRequestModel && vehicleBrandId && (
          <RequestCatalogAction
            onClick={() => requestCatalogCreation('MODEL', vehicleBrandId, null)}
            label="Solicitar modelo"
          />
        )}
      />
      <SelectField
        label="Año de modelo *"
        name="vehicle_catalog_year"
        value={vehicleYear}
        onChange={(event) =>
          setFormData((current) => ({
            ...current,
            vehicle_catalog_year: event.target.value,
            vehicle_catalog_type: '',
            vehicle_catalog_fuel: '',
            vehicle_catalog_id: '',
          }))
        }
        options={vehicleYears.map((year) => ({ id: year, name: year }))}
        disabled={!vehicleModelId}
        locked={isFieldLocked('vehicle_catalog_year')}
        onToggle={() => toggleField('vehicle_catalog_year')}
      />
      <SelectField
        label="Tipo de vehículo *"
        name="vehicle_catalog_type"
        value={vehicleType}
        onChange={(event) =>
          setFormData((current) => ({
            ...current,
            vehicle_catalog_type: event.target.value,
            vehicle_catalog_fuel: '',
            vehicle_catalog_id: '',
          }))
        }
        options={vehicleTypes.map((type) => ({ id: type, name: type }))}
        disabled={!vehicleYear}
        locked={isFieldLocked('vehicle_catalog_type')}
        onToggle={() => toggleField('vehicle_catalog_type')}
      />
      <SelectField
        label="Combustible *"
        name="vehicle_catalog_fuel"
        value={vehicleFuel}
        onChange={(event) =>
          setFormData((current) => ({
            ...current,
            vehicle_catalog_fuel: event.target.value,
            vehicle_catalog_id: '',
          }))
        }
        options={vehicleFuels.map((fuel) => ({ id: fuel, name: fuel }))}
        disabled={!vehicleType}
        error={errors.vehicle_catalog_id}
        locked={isFieldLocked('vehicle_catalog_fuel')}
        onToggle={() => toggleField('vehicle_catalog_fuel')}
      />
      <InputField
        label="Placa"
        name="vehicle_plate"
        value={formData.vehicle_plate}
        onChange={onChange}
        locked={isFieldLocked('vehicle_plate')}
        onToggle={() => toggleField('vehicle_plate')}
      />
      <InputField
        label="Motor"
        name="vehicle_engine"
        value={formData.vehicle_engine}
        onChange={onChange}
        locked={isFieldLocked('vehicle_engine')}
        onToggle={() => toggleField('vehicle_engine')}
      />
      <InputField
        label="Chasis"
        name="vehicle_chassis"
        value={formData.vehicle_chassis}
        onChange={onChange}
        locked={isFieldLocked('vehicle_chassis')}
        onToggle={() => toggleField('vehicle_chassis')}
      />
      <InputField
        label="Kilometraje"
        name="vehicle_mileage"
        value={formData.vehicle_mileage}
        onChange={onChange}
        locked={isFieldLocked('vehicle_mileage')}
        onToggle={() => toggleField('vehicle_mileage')}
      />
    </>
  );
}
