import Modal from '../../../../shared/components/ui/Modal';
import { NO_EXTENSION } from './classificationRulesModel';

const FORM_ID = 'classification-rule-form';

export default function ClassificationRuleForm({
  form,
  editingId,
  open,
  formError,
  saving,
  availableDevices,
  availableAssetTypes,
  lockDeviceAssetType,
  availableExtensions,
  compatibleRulesForType,
  availableAreas,
  availableClassifications,
  onUpdate,
  onSubmit,
  onClose,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingId ? 'Editar regla' : 'Nueva regla'}
      size="xl"
      closeOnOverlayClick={!saving}
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form={FORM_ID}
            disabled={saving}
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {saving ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Crear regla'}
          </button>
        </div>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} className="space-y-4">
        {formError && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {formError}
          </div>
        )}
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            Tipo de regla
            <select
              value={form.scope}
              onChange={(e) => onUpdate('scope', e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
              disabled={Boolean(editingId)}
            >
              <option value="DEVICE">Específica por device</option>
              <option value="GENERIC">Genérica</option>
            </select>
          </label>
          {form.scope === 'DEVICE' && (
            <label className="text-sm font-medium text-slate-700">
              Device
              <select
                required
                value={form.device_id}
                onChange={(e) => onUpdate('device_id', e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">Seleccione...</option>
                {availableDevices.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="text-sm font-medium text-slate-700">
            Asset Type
            <select
              required
              value={form.asset_type_id}
              onChange={(e) => onUpdate('asset_type_id', e.target.value)}
              disabled={lockDeviceAssetType}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
            >
              <option value="">Seleccione...</option>
              {availableAssetTypes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} · {item.name}
                </option>
              ))}
            </select>
            {lockDeviceAssetType && (
              <span className="mt-1 block text-xs font-normal text-slate-500">
                Este equipo ya tiene un tipo definido por su regla vigente.
              </span>
            )}
          </label>
          <label className="text-sm font-medium text-slate-700">
            Extension
            <select
              value={form.extension_id}
              onChange={(e) => onUpdate('extension_id', e.target.value)}
              disabled={!form.asset_type_id || availableExtensions.length === 0}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
            >
              <option value="">
                {form.asset_type_id ? 'Seleccione...' : 'Seleccione primero un tipo'}
              </option>
              {compatibleRulesForType.some((rule) => rule.extension?.id == null) && (
                <option value={NO_EXTENSION}>Sin extensión</option>
              )}
              {availableExtensions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} · {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Área administrativa
            <select
              value={form.administrative_area_id}
              onChange={(e) => onUpdate('administrative_area_id', e.target.value)}
              disabled={!form.extension_id || availableAreas.length === 0}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
            >
              <option value="">
                {form.extension_id ? 'Seleccione...' : 'Seleccione primero una extensión'}
              </option>
              {availableAreas.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Clasificación
            <select
              required
              value={form.classification_id}
              onChange={(e) => onUpdate('classification_id', e.target.value)}
              disabled={!form.administrative_area_id || availableClassifications.length === 0}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2"
            >
              <option value="">
                {form.administrative_area_id ? 'Seleccione...' : 'Seleccione primero un área'}
              </option>
              {availableClassifications.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code_new} · {item.description}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={form.active} onChange={(e) => onUpdate('active', e.target.checked)} />{' '}
            Activa
          </label>
          {form.scope === 'GENERIC' && (
            <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.is_default}
                onChange={(e) => onUpdate('is_default', e.target.checked)}
              />{' '}
              Predeterminada
            </label>
          )}
        </div>
        <p className="text-xs text-slate-500">
          Las clasificaciones provienen del catálogo completo y se filtran por tipo de activo. Puede
          crear reglas con clasificaciones que aún no tengan reglas guardadas.
        </p>
      </form>
    </Modal>
  );
}
