import { InputField, SelectField } from './InventoryFormControls';
import { PROPERTY_MATERIALS } from './inventoryFormModel';

export default function InventoryPropertyFields({
  formData,
  isProperty,
  isRealEstate,
  hasSelectedItem,
  onChange,
  isFieldLocked,
  toggleField,
}) {
  return (
    <>
      {isRealEstate && hasSelectedItem && (
        <>
          <InputField label="Número catastral" name="cadastral_number" value={formData.cadastral_number} onChange={onChange} locked={isFieldLocked('cadastral_number')} onToggle={() => toggleField('cadastral_number')} />
          <InputField label="Área (m²)" name="real_estate_area_m2" value={formData.real_estate_area_m2} onChange={onChange} locked={isFieldLocked('real_estate_area_m2')} onToggle={() => toggleField('real_estate_area_m2')} />
          <InputField label="Dirección" name="real_estate_address" value={formData.real_estate_address} onChange={onChange} locked={isFieldLocked('real_estate_address')} onToggle={() => toggleField('real_estate_address')} />
          <InputField label="Ubicación geográfica" name="real_estate_location_geo" value={formData.real_estate_location_geo} onChange={onChange} locked={isFieldLocked('real_estate_location_geo')} onToggle={() => toggleField('real_estate_location_geo')} />
        </>
      )}
      {isProperty && !isRealEstate && hasSelectedItem && (
        <>
          <SelectField
            label="Material"
            name="property_material"
            value={formData.property_material}
            onChange={onChange}
            options={[
              ...(formData.property_material &&
              !PROPERTY_MATERIALS.includes(formData.property_material)
                ? [{ id: formData.property_material, name: formData.property_material }]
                : []),
              ...PROPERTY_MATERIALS.map((material) => ({ id: material, name: material })),
            ]}
            locked={isFieldLocked('property_material')}
            onToggle={() => toggleField('property_material')}
          />
          <InputField label="Dimensiones" name="property_dimensions" value={formData.property_dimensions} onChange={onChange} locked={isFieldLocked('property_dimensions')} onToggle={() => toggleField('property_dimensions')} />
        </>
      )}
    </>
  );
}
