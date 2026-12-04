// InventoryFormModal.jsx

import {
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import ModalLayer from '../../../../../shared/components/ui/ModalLayer';
import useAuth from '../../../../../shared/hooks/useAuth';
import { formatDateOnlyToDDMMYYYY } from '../../../../../shared/utils/formatDate';
import { Inventory } from '../../services/inventory.api';
import useInventoryFormCatalogs from './useInventoryFormCatalogs';
import { getInventoryFormOptions } from './inventoryFormOptions';
import {
  InventoryAdditionalSection,
  InventoryClassificationSection,
  InventoryTechnicalSection,
} from './InventoryInformationSections';
import InventoryIdentitySection from './InventoryIdentitySection';
import {
  InventoryAssignmentSection,
  InventoryLocationSection,
} from './InventoryLocationAndAssignmentSections';
import {
  buildInventorySubmitData,
  createInitialInventoryFormData,
  validateInventoryForm,
} from './inventoryFormModel';

export default function InventoryFormModal({ initialData = {}, onCancel, onSubmit }) {
  const isEdit = !!initialData.id;
  const { hasPermission } = useAuth();
  const canFullEdit = !isEdit || hasPermission('inventory.update');
  const canEditLocation = !isEdit || canFullEdit || hasPermission('inventory.update_location');
  const canEditDepartment = !isEdit || canFullEdit || hasPermission('inventory.update_department');
  const canEditAssignee = !isEdit || canFullEdit || hasPermission('inventory.update_assignee');

  const [formData, setFormData] = useState(() => createInitialInventoryFormData(initialData));

  const [errors, setErrors] = useState({});
  const [safeMode, setSafeMode] = useState(!!isEdit);
  const [unlocked, setUnlocked] = useState(() => ({}));
  const [collapsedSections, setCollapsedSections] = useState(() => ({}));
  const { options, loadingOptions, fetchError } = useInventoryFormCatalogs(initialData, setFormData);

  const requestCatalogCreation = async (type, idBrand = null, idDevice = null) => {
    const name = window
      .prompt(`Nombre de la nueva ${type === 'BRAND' ? 'marca' : 'modelo'}:`)
      ?.trim();
    if (!name) return;
    try {
      const payload =
        type === 'BRAND'
          ? { name }
          : {
              name,
              id_brand: Number(idBrand),
              id_device: idDevice == null || idDevice === '' ? null : Number(idDevice),
            };
      await Inventory.requestCreation(type, payload);
      window.alert(
        'Solicitud enviada al administrador. Podrás seleccionar el registro cuando sea aprobada.'
      );
    } catch (error) {
      window.alert(error.response?.data?.message || 'No se pudo enviar la solicitud.');
    }
  };

  const formOptions = getInventoryFormOptions(formData, options, { isEdit, initialData });
  const {
    availableItemOptions,
    brandOptionList,
    filteredModels,
    hasSelectedItem,
    isDiscardedStatus,
    isProperty,
    isRealEstate,
    isTechnology,
    isVehicle,
    selectedItemOption,
    selectedRule,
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
  } = formOptions;
  useEffect(() => {
    if (!isDiscardedStatus) return;

    if (formData.id_ubication === null && formData.id_department === null) return;

    setFormData((prev) => ({
      ...prev,
      id_ubication: null,
      id_department: null,
    }));
    setErrors((prev) => ({ ...prev, id_ubication: '', id_department: '' }));
  }, [isDiscardedStatus, formData.id_ubication, formData.id_department]);

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === 'transferDateInput') {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
        transferdate: value ? formatDateOnlyToDDMMYYYY(value) : '',
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }));
    }
    setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleAssetTypeChange = (event) => {
    const typeId = event.target.value;
    const type = options.assetTypes.find((item) => String(item.id) === typeId);
    const expectedExtensionCode = {
      TECHNOLOGY: 'DEVICES',
      VEHICLE: 'VEHICLES',
      PROPERTY: 'PROPERTIES',
    }[type?.code];
    const extension = options.assetExtensions.find((item) => item.code === expectedExtensionCode);
    setFormData((current) => ({
      ...current,
      asset_type_id: typeId,
      extension_id: extension ? String(extension.id) : '',
      classification_rule_id: selectedTypeCode === type?.code ? current.classification_rule_id : '',
      item_selection: selectedTypeCode === type?.code ? current.item_selection : '',
      id_device: '',
      id_brand: '',
      id_model: '',
      serie: '',
      vehicle_catalog_id: '',
    }));
    setErrors((current) => ({
      ...current,
      asset_type_id: '',
      item_selection: '',
      classification: '',
    }));
  };

  const handleItemSelectionChange = (event) => {
    const value = event.target.value;
    const option = availableItemOptions.find((item) => item.value === value);
    const legacyCurrentRule =
      isEdit && String(value) === `rule:${initialData.classification_rule?.id}`
        ? initialData.classification_rule
        : null;
    setFormData((current) => ({
      ...current,
      item_selection: value,
      classification_rule_id: option?.rule
        ? String(option.rule.id)
        : legacyCurrentRule
          ? String(legacyCurrentRule.id)
          : '',
      id_device: option?.deviceId
        ? String(option.deviceId)
        : legacyCurrentRule?.device?.id
          ? String(legacyCurrentRule.device.id)
          : legacyCurrentRule?.device_id
            ? String(legacyCurrentRule.device_id)
            : '',
      vehicle_catalog_id: '',
      vehicle_catalog_brand_id: '',
      vehicle_catalog_model_id: '',
      vehicle_catalog_year: '',
      vehicle_catalog_type: '',
      vehicle_catalog_fuel: '',
      id_brand:
        legacyCurrentRule && legacyCurrentRule.id === initialData.classification_rule?.id
          ? current.id_brand
          : '',
      id_model:
        legacyCurrentRule && legacyCurrentRule.id === initialData.classification_rule?.id
          ? current.id_model
          : '',
      serie:
        legacyCurrentRule && legacyCurrentRule.id === initialData.classification_rule?.id
          ? current.serie
          : '',
    }));
    setErrors((current) => ({ ...current, item_selection: '', classification: '' }));
  };

  const handleUbiDepChange = ({ id_ubication, id_department }) => {
    setFormData((prev) => {
      const nextData = { ...prev };

      if (canEditLocation) {
        nextData.id_ubication = id_ubication ? Number.parseInt(id_ubication) : null;
      }
      if (canEditDepartment) {
        nextData.id_department = id_department ? Number.parseInt(id_department) : null;
      }

      return nextData;
    });
    setErrors((prev) => ({ ...prev, id_ubication: '', id_department: '' }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const newErrors = validateInventoryForm(
      formData,
      isDiscardedStatus,
      isTechnology,
      hasSelectedItem,
      isVehicle,
      Boolean(selectedVehicleCatalog)
    );

    setErrors(newErrors);

    if (Object.keys(newErrors).length > 0) {
      return;
    }

    const submitData = buildInventorySubmitData(formData, {
      isEdit,
      canFullEdit,
      canEditLocation,
      canEditDepartment,
      canEditAssignee,
      isVehicle,
      selectedVehicleCatalog,
      isDiscardedStatus,
    });
    onSubmit(submitData);
  };

  if (fetchError) {
    return (
      <ModalLayer>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/55 p-3 backdrop-blur-md">
        <div className="w-full max-w-lg p-6 bg-white shadow-xl rounded-xl">
          <p className="text-red-500">{fetchError}</p>
          <button type="button" onClick={onCancel} className="px-4 py-2 mt-4 bg-gray-300 rounded">
            Cerrar
          </button>
        </div>
      </div>
      </ModalLayer>
    );
  }

  const EDITABLE_ALWAYS = new Set(['user', 'ip', 'id_status', 'transferDateInput', 'observation']);

  const isFieldLocked = (name) => {
    if (!isEdit) return false;
    if (!canFullEdit) {
      if (name === 'user') return !canEditAssignee;
      return true;
    }
    if (!safeMode || EDITABLE_ALWAYS.has(name)) return false;
    return !unlocked[name];
  };

  const toggleField = (name) => {
    if (!canFullEdit) return;
    setUnlocked((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const toggleSection = (name) => {
    setCollapsedSections((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  return (
    <ModalLayer>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-md">
      <div className="relative flex max-h-[calc(100dvh-1.5rem)] w-full max-w-6xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-950 md:text-xl">
              {isEdit ? `Editar equipo #${formData.tag}` : 'Agregar bien al inventario'}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Información patrimonial, técnica y de asignación.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="Cerrar"
            title="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        {isEdit && canFullEdit && (
          <div className="flex items-center justify-end gap-2 border-b border-slate-100 px-5 py-2">
            <span className="text-xs text-gray-600">Edición segura</span>
            <button
              type="button"
              onClick={() => setSafeMode((v) => !v)}
              className={`px-3 py-1 text-xs rounded-full border ${
                safeMode ? 'bg-gray-100 text-gray-700' : 'bg-blue-50 text-blue-700 border-blue-200'
              }`}
              title={safeMode ? 'Modo seguro (bloqueado)' : 'Modo libre (todo editable)'}
            >
              {safeMode ? 'Activado' : 'Desactivado'}
            </button>
          </div>
        )}

        {loadingOptions ? (
          <p className="px-5 py-8 text-center text-sm text-slate-500">Cargando opciones...</p>
        ) : (
          <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
              <InventoryLocationSection
                formData={formData}
                errors={errors}
                isDiscardedStatus={isDiscardedStatus}
                canEditLocation={canEditLocation}
                canEditDepartment={canEditDepartment}
                onChange={handleUbiDepChange}
                collapsed={collapsedSections.location}
                onToggle={() => toggleSection('location')}
              />

              <InventoryAssignmentSection
                formData={formData}
                errors={errors}
                statuses={options.statuses}
                onChange={handleChange}
                canEditAssignee={canEditAssignee}
                canFullEdit={canFullEdit}
                collapsed={collapsedSections.assignment}
                onToggle={() => toggleSection('assignment')}
              />

              <InventoryIdentitySection
                formData={formData}
                errors={errors}
                options={options}
                isEdit={isEdit}
                initialData={initialData}
                isTechnology={isTechnology}
                isVehicle={isVehicle}
                isProperty={isProperty}
                isRealEstate={isRealEstate}
                hasSelectedItem={hasSelectedItem}
                selectedItemOption={selectedItemOption}
                selectedRule={selectedRule}
                selectedTypeCode={selectedTypeCode}
                availableItemOptions={availableItemOptions}
                brandOptionList={brandOptionList}
                filteredModels={filteredModels}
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
                onChange={handleChange}
                onAssetTypeChange={handleAssetTypeChange}
                onItemSelectionChange={handleItemSelectionChange}
                onBrandChange={(event) => {
                  handleChange(event);
                  setFormData((current) => ({ ...current, id_model: '' }));
                }}
                setFormData={setFormData}
                isFieldLocked={isFieldLocked}
                toggleField={toggleField}
                hasPermission={hasPermission}
                requestCatalogCreation={requestCatalogCreation}
                collapsed={collapsedSections.identity}
                onToggle={() => toggleSection('identity')}
              />

              <InventoryClassificationSection
                selectedRule={selectedRule}
                selectedTypeCode={selectedTypeCode}
                hasSelectedItem={hasSelectedItem}
                errors={errors}
                collapsed={collapsedSections.classification}
                onToggle={() => toggleSection('classification')}
              />

              <InventoryTechnicalSection
                formData={formData}
                errors={errors}
                isTechnology={isTechnology}
                selectedItemOption={selectedItemOption}
                onChange={handleChange}
                canFullEdit={canFullEdit}
                collapsed={collapsedSections.technical}
                onToggle={() => toggleSection('technical')}
              />

              <InventoryAdditionalSection
                formData={formData}
                onChange={handleChange}
                canFullEdit={canFullEdit}
                collapsed={collapsedSections.additional}
                onToggle={() => toggleSection('additional')}
              />
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-200 bg-white px-5 py-3">
              <button
                type="button"
                onClick={onCancel}
                className="h-9 rounded-lg bg-slate-100 px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="h-9 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
              >
                Guardar
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
    </ModalLayer>
  );
}
