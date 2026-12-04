import Modal from '../../../../shared/components/ui/Modal';
import normalizeCatalogName from '../../../../shared/utils/normalizeCatalogName';

export default function ModelEditorModal({
  open,
  onClose,
  onSubmit,
  catalog,
  form,
  actions,
  status,
}) {
  const { catalogType, canCreateModel, brands, devices } = catalog;
  const {
    editingId,
    newModel,
    selectedBrand,
    selectedDevice,
    editingName,
    editingBrand,
    editingDevice,
    duplicateModel,
    similarModels,
    similarEditingModels,
  } = form;
  const {
    onNewModelChange,
    onSelectedBrandChange,
    onSelectedDeviceChange,
    onEditingNameChange,
    onEditingBrandChange,
    onEditingDeviceChange,
  } = actions;
  const { saving, errorMessage } = status;
  const isEditing = Boolean(editingId);
  const matchingModels = isEditing ? similarEditingModels : similarModels;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        isEditing
          ? 'Editar modelo'
          : canCreateModel
            ? 'Agregar modelo'
            : 'Solicitar creación de modelo'
      }
      size="lg"
      constrainToViewport
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="text-sm text-slate-500">
          {catalogType === 'VEHICLE'
            ? 'Completa los datos del modelo de vehículo.'
            : 'Selecciona el activo no vehicular y la marca antes de escribir el modelo.'}
        </p>
        {errorMessage && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}
        {catalogType === 'TECHNOLOGY' && (
          <label className="block text-sm font-semibold text-slate-700">
            Activo no vehicular
            <select
              required
              value={isEditing ? editingDevice : selectedDevice}
              onChange={(event) =>
                isEditing
                  ? onEditingDeviceChange(event.target.value)
                  : onSelectedDeviceChange(event.target.value)
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal"
            >
              <option value="">Seleccione un dispositivo</option>
              {devices.map((device) => (
                <option key={device.id} value={device.id}>
                  {device.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="block text-sm font-semibold text-slate-700">
          Marca
          <select
            required
            value={isEditing ? editingBrand : selectedBrand}
            disabled={!isEditing && catalogType === 'TECHNOLOGY' && !selectedDevice}
            onChange={(event) =>
              isEditing
                ? onEditingBrandChange(event.target.value)
                : onSelectedBrandChange(event.target.value)
            }
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal disabled:bg-slate-100"
          >
            <option value="">Seleccione una marca</option>
            {[
              ...new Map(brands.map((brand) => [normalizeCatalogName(brand.name), brand])).values(),
            ].map((brand) => (
              <option key={brand.id} value={brand.id}>
                {brand.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Nombre del modelo
          <input
            autoFocus
            required
            value={isEditing ? editingName : newModel}
            onChange={(event) =>
              isEditing
                ? onEditingNameChange(event.target.value)
                : onNewModelChange(event.target.value)
            }
            placeholder="Ej. TASKalfa 3253ci"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal"
          />
          {duplicateModel && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
              El modelo &quot;{duplicateModel.name}&quot; ya existe para esta combinación de dispositivo y
              marca. No puedes registrarlo nuevamente.
            </p>
          )}
        </label>
        {matchingModels.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-semibold">Modelos similares existentes</p>
            <ul className="mt-1 space-y-1">
              {matchingModels.slice(0, 8).map((model) => (
                <li key={model.id}>
                  {model.name}{' '}
                  <span className="text-amber-800/75">
                    {[
                      brands.find((brand) => Number(brand.id) === Number(model.id_brand))?.name,
                      devices.find((device) => Number(device.id) === Number(model.id_device))?.name ||
                        (model.id_device == null ? 'Vehículos' : ''),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={
              saving ||
              Boolean(duplicateModel) ||
              !(isEditing ? editingName : newModel).trim() ||
              !(isEditing ? editingBrand : selectedBrand) ||
              (catalogType === 'TECHNOLOGY' && !(isEditing ? editingDevice : selectedDevice))
            }
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving
              ? 'Guardando...'
              : isEditing
                ? 'Guardar cambios'
                : canCreateModel
                  ? 'Agregar modelo'
                  : 'Enviar solicitud'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
