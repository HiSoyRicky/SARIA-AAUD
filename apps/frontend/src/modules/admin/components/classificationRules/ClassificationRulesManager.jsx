import { Plus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import api from '../../../../shared/api/apiClient';
import useAuth from '../../../../shared/hooks/useAuth';
import ClassificationRuleForm from './ClassificationRuleForm';
import ClassificationRulesTable from './ClassificationRulesTable';
import {
  EMPTY_FORM,
  buildRulePayload,
  getAvailableAssetTypes,
  getAvailableClassifications,
  getAvailableDevices,
  getAvailableExtensions,
  getCompatibleRulesForType,
  getDeviceRuleForForm,
  getErrorMessage,
  getLockDeviceAssetType,
  normalizeRule,
  updateRuleFormState,
} from './classificationRulesModel';

const RULES_URL = '/api/inventory/classification-rules';
const MANAGE_URL = `${RULES_URL}/manage`;

export default function ClassificationRulesManager() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('inventory_classification_rules.create');
  const canUpdate = hasPermission('inventory_classification_rules.update');
  const [rules, setRules] = useState([]);
  const [devices, setDevices] = useState([]);
  const [deviceAssetTypeProfiles, setDeviceAssetTypeProfiles] = useState({});
  const [catalogs, setCatalogs] = useState({
    assetTypes: [],
    extensions: [],
    areas: [],
    classifications: [],
  });
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [
        ruleResponse,
        deviceResponse,
        assetTypesResponse,
        extensionsResponse,
        areasResponse,
        classificationsResponse,
        deviceProfilesResponse,
      ] = await Promise.all([
        api.get(MANAGE_URL, { params: { limit: 200 } }),
        api.get('/api/devices'),
        api.get('/api/inventory/asset-types'),
        api.get('/api/inventory/asset-extensions'),
        api.get('/api/inventory/administrative-areas'),
        api.get('/api/inventory/classifications'),
        api.get(`${RULES_URL}/device-profiles`),
      ]);
      const firstRulePage = Array.isArray(ruleResponse.data?.data) ? ruleResponse.data.data : [];
      const remainingRulePages = await Promise.all(
        Array.from(
          { length: Math.max(Number(ruleResponse.data?.totalPages || 1) - 1, 0) },
          (_, i) => api.get(MANAGE_URL, { params: { limit: 200, page: i + 2 } })
        )
      );
      setRules([
        ...firstRulePage,
        ...remainingRulePages.flatMap((response) =>
          Array.isArray(response.data?.data) ? response.data.data : []
        ),
      ]);
      setDevices(Array.isArray(deviceResponse.data) ? deviceResponse.data : []);
      setDeviceAssetTypeProfiles(
        Object.fromEntries(
          (Array.isArray(deviceProfilesResponse.data) ? deviceProfilesResponse.data : []).map(
            (profile) => [String(profile.device_id), profile.asset_type_ids.map(String)]
          )
        )
      );
      setCatalogs({
        assetTypes: Array.isArray(assetTypesResponse.data) ? assetTypesResponse.data : [],
        extensions: Array.isArray(extensionsResponse.data) ? extensionsResponse.data : [],
        areas: Array.isArray(areasResponse.data) ? areasResponse.data : [],
        classifications: Array.isArray(classificationsResponse.data)
          ? classificationsResponse.data
          : [],
      });
      setMessage(null);
    } catch (error) {
      setMessage({ type: 'error', text: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const availableDevices = useMemo(
    () => getAvailableDevices(rules, devices, editingId),
    [rules, devices, editingId]
  );
  const compatibleRulesForType = useMemo(
    () => getCompatibleRulesForType(rules, form.asset_type_id),
    [rules, form.asset_type_id]
  );
  const deviceRuleForForm = useMemo(
    () => getDeviceRuleForForm(rules, form.device_id),
    [form.device_id, rules]
  );
  const observedDeviceTypeIds = useMemo(
    () => deviceAssetTypeProfiles[form.device_id] || [],
    [deviceAssetTypeProfiles, form.device_id]
  );
  const lockDeviceAssetType = getLockDeviceAssetType({
    editingId,
    scope: form.scope,
    observedDeviceTypeIds,
    deviceRuleForForm,
  });
  const availableAssetTypes = useMemo(
    () =>
      getAvailableAssetTypes(
        catalogs.assetTypes,
        rules,
        observedDeviceTypeIds,
        lockDeviceAssetType,
        deviceRuleForForm
      ),
    [catalogs.assetTypes, deviceRuleForForm, lockDeviceAssetType, observedDeviceTypeIds, rules]
  );
  const availableExtensions = useMemo(
    () => getAvailableExtensions(catalogs.extensions, compatibleRulesForType),
    [catalogs.extensions, compatibleRulesForType]
  );
  const availableClassifications = useMemo(
    () =>
      getAvailableClassifications(
        catalogs.assetTypes,
        catalogs.classifications,
        form.asset_type_id
      ),
    [catalogs.assetTypes, catalogs.classifications, form.asset_type_id]
  );

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (rule) => {
    setEditingId(rule.id);
    const normalizedForm = normalizeRule(rule);
    const observedTypeIds = deviceAssetTypeProfiles[String(rule.device_id)] || [];
    if (observedTypeIds.length && !observedTypeIds.includes(normalizedForm.asset_type_id)) {
      normalizedForm.asset_type_id = observedTypeIds.length === 1 ? observedTypeIds[0] : '';
      normalizedForm.extension_id = '';
      normalizedForm.administrative_area_id = '';
      normalizedForm.classification_id = '';
    }
    setForm(normalizedForm);
    setFormError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
  };

  const updateForm = (field, value) => {
    setFormError(null);
    setForm((current) =>
      updateRuleFormState(current, field, value, deviceAssetTypeProfiles)
    );
  };

  const submit = async (event) => {
    event.preventDefault();
    if (editingId ? !canUpdate : !canCreate) return;
    if (form.scope === 'DEVICE' && !form.device_id) {
      setFormError('Seleccione un device para una regla específica.');
      return;
    }
    if (form.scope === 'GENERIC' && !form.asset_type_id) {
      setFormError('Seleccione un asset type para una regla genérica.');
      return;
    }
    if (!form.classification_id) {
      setFormError('Seleccione una clasificación patrimonial.');
      return;
    }
    if (!availableClassifications.some((item) => String(item.id) === form.classification_id)) {
      setFormError('Esa clasificación no corresponde a la combinación seleccionada.');
      return;
    }
    if (!form.administrative_area_id) {
      setFormError('Seleccione un área administrativa para guardar la regla.');
      return;
    }

    const payload = buildRulePayload(form);
    if (payload.device_id === null) {
      const duplicateGenericRule = rules.find((rule) => {
        const existingAreaId = rule.administrative_area?.id ?? null;
        return (
          rule.id !== editingId &&
          rule.device_id == null &&
          Number(rule.classification?.id) === payload.classification_id &&
          Number(rule.asset_type?.id) === payload.asset_type_id &&
          (rule.extension?.id ?? null) === payload.extension_id &&
          existingAreaId === payload.administrative_area_id
        );
      });
      if (duplicateGenericRule) {
        setFormError(
          'Ya existe una regla genérica para esta clasificación y alcance. Edita la existente.'
        );
        return;
      }
    }

    setSaving(true);
    try {
      if (editingId) {
        await api.put(`${RULES_URL}/${editingId}`, payload);
      } else {
        await api.post(RULES_URL, payload);
      }
      const successText = editingId
        ? 'Regla actualizada correctamente.'
        : 'Regla creada correctamente.';
      closeForm();
      await loadData();
      setMessage({ type: 'success', text: successText });
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
            Clasificación patrimonial
          </p>
          <h2 className="text-2xl font-semibold text-slate-800">Reglas de clasificación</h2>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> Nueva regla
          </button>
        )}
      </div>

      {message && (
        <div
          className={`rounded-md border px-3 py-2 text-sm ${message.type === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}
        >
          {message.text}
        </div>
      )}

      <ClassificationRuleForm
        form={form}
        editingId={editingId}
        open={formOpen}
        formError={formError}
        saving={saving}
        availableDevices={availableDevices}
        availableAssetTypes={availableAssetTypes}
        lockDeviceAssetType={lockDeviceAssetType}
        availableExtensions={availableExtensions}
        compatibleRulesForType={compatibleRulesForType}
        availableAreas={catalogs.areas}
        availableClassifications={availableClassifications}
        onUpdate={updateForm}
        onSubmit={submit}
        onClose={closeForm}
      />

      <ClassificationRulesTable
        rules={rules}
        devices={devices}
        catalogs={catalogs}
        loading={loading}
        canUpdate={canUpdate}
        onEdit={openEdit}
      />
    </div>
  );
}
