// ModelsManager.jsx

import { useCallback, useEffect, useState } from 'react';
import api from '../../../../shared/api/apiClient';
import Pagination from '../../../../shared/components/ui/Pagination';
import useAuth from '../../../../shared/hooks/useAuth';
import ModelEditorModal from './ModelEditorModal';
import ModelsTable from './ModelsTable';
import {
  filterAndSortModels,
  findDuplicateModel,
  findSimilarEditingModels,
  findSimilarModels,
} from './modelsManagerModel';

const API_URL = '/api/models';

export default function ModelsManager() {
  const { hasPermission } = useAuth();
  const canCreateModel = hasPermission('models.create');
  const canRequest = hasPermission('creation_requests.create') && hasPermission('models.read');
  const canUpdate = hasPermission('models.update');
  const canDelete = hasPermission('models.delete');
  const [models, setModels] = useState([]);
  const [brands, setBrands] = useState([]);
  const [devices, setDevices] = useState([]);

  const [newModel, setNewModel] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  const [selectedDevice, setSelectedDevice] = useState('');
  const [catalogType, setCatalogType] = useState('TECHNOLOGY');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingBrand, setEditingBrand] = useState('');
  const [editingDevice, setEditingDevice] = useState('');

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [search, setSearch] = useState('');

  const availableBrands = brands;

  // Cargar modelos desde backend
  const fetchModels = useCallback(async () => {
    try {
      const res = await api.get(API_URL);
      setModels(res.data);
    } catch (err) {
      console.error('Error al cargar modelos:', err);
    }
  }, []);

  const fetchDevices = useCallback(async () => {
    try {
      const res = await api.get(`/api/devices`);
      setDevices(res.data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchBrands = useCallback(async () => {
    try {
      const res = await api.get(`/api/brands`);
      setBrands(res.data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    fetchModels();
    fetchBrands();
    fetchDevices();
  }, [fetchModels, fetchBrands, fetchDevices]);

  //  Agregar nuevo modelo
  const addModel = async () => {
    if (!newModel.trim() || !selectedBrand || (catalogType === 'TECHNOLOGY' && !selectedDevice))
      return;
    const duplicate = duplicateModel;
    if (duplicate) {
      setSuccessMessage('');
      setErrorMessage(`Ya existe un modelo equivalente: ${duplicate.name}`);
      return;
    }
    try {
      setSaving(true);
      const payload = {
        name: newModel,
        id_brand: Number(selectedBrand),
        id_device: catalogType === 'VEHICLE' ? null : Number(selectedDevice),
      };
      if (canCreateModel) await api.post(`/api/models`, payload);
      else await api.post('/api/creation-requests', { type: 'MODEL', payload });
      setNewModel('');
      setSelectedBrand('');
      setSelectedDevice('');
      setModalOpen(false);
      if (canCreateModel) fetchModels();
      setErrorMessage('');
      setSuccessMessage(
        canCreateModel
          ? 'Modelo agregado correctamente'
          : 'Solicitud enviada al administrador para revisión'
      );
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      console.error('Error al agregar modelo:', err);
      setSuccessMessage('');
      setErrorMessage(err.response?.data?.message || 'Error al agregar modelo');
      setTimeout(() => setErrorMessage(''), 5000);
    } finally {
      setSaving(false);
    }
  };

  // Iniciar edición
  const editModel = (model) => {
    setErrorMessage('');
    setCatalogType(model.id_device == null ? 'VEHICLE' : 'TECHNOLOGY');
    setEditingId(model.id);
    setEditingName(model.name);
    setEditingBrand(model.brandId || model.brand_id || model.id_brand || '');
    setEditingDevice(model.deviceId || model.id_device || '');
    setModalOpen(true);
  };

  // Guardar edición
  const saveModel = async (id) => {
    if (!editingName.trim() || !editingBrand || (catalogType === 'TECHNOLOGY' && !editingDevice))
      return;
    const duplicate = duplicateModel;
    if (duplicate) {
      setSuccessMessage('');
      setErrorMessage(`Ya existe un modelo equivalente: ${duplicate.name}`);
      return;
    }
    try {
      setSaving(true);
      await api.put(`/api/models/${id}`, {
        name: editingName,
        id_brand: editingBrand,
        id_device: catalogType === 'VEHICLE' ? null : editingDevice,
      });
      setEditingId(null);
      setEditingName('');
      setEditingBrand('');
      setEditingDevice('');
      setModalOpen(false);
      fetchModels();
      setErrorMessage('');
      setSuccessMessage('Modelo actualizado correctamente');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      console.error('Error:', err.response?.data || err.message);
      setSuccessMessage('');
      setErrorMessage(err.response?.data?.message || 'Error al guardar modelo');
      setTimeout(() => setErrorMessage(''), 5000);
    } finally {
      setSaving(false);
    }
  };

  const deleteModel = async (id) => {
    if (!window.confirm('¿Está seguro de que desea eliminar este modelo?')) return;
    try {
      await api.delete(`/api/models/${id}`);
      fetchModels();
      setErrorMessage('');
      setSuccessMessage('Modelo eliminado correctamente');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      console.error('Error al eliminar modelo:', err);
      setSuccessMessage('');
      setErrorMessage(err.response?.data?.message || 'Error al eliminar modelo');
      setTimeout(() => setErrorMessage(''), 5000);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [search, catalogType]);

  const sortedModels = filterAndSortModels(models, brands, devices, search, catalogType);

  const totalPages = Math.ceil(sortedModels.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedModels = sortedModels.slice(startIndex, endIndex);
  const similarModels = findSimilarModels(models, newModel, selectedBrand, selectedDevice, catalogType);
  const similarEditingModels = findSimilarEditingModels(
    models,
    editingName,
    editingId,
    editingBrand,
    editingDevice,
    catalogType
  );
  const duplicateModel = editingId
    ? findDuplicateModel(models, editingName, editingBrand, editingDevice, catalogType, editingId)
    : findDuplicateModel(models, newModel, selectedBrand, selectedDevice, catalogType);

  const closeModal = () => {
    if (!saving) {
      setModalOpen(false);
      setEditingId(null);
      setErrorMessage('');
    }
  };
  const submitModelForm = (event) => {
    event.preventDefault();
    if (!saving) {
      if (editingId) saveModel(editingId);
      else addModel();
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-xl font-semibold">Gestión de Modelos</h2>
        {(canCreateModel || canRequest) && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setNewModel('');
              setSelectedBrand('');
              setSelectedDevice('');
              setErrorMessage('');
              setModalOpen(true);
            }}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {canCreateModel ? '+ Agregar modelo' : '+ Solicitar modelo'}
          </button>
        )}
      </div>

      <label className="block max-w-xs text-sm font-medium">
        Tipo de catálogo
        <select
          value={catalogType}
          onChange={(event) => {
            setCatalogType(event.target.value);
            setSelectedBrand('');
            setSelectedDevice('');
          }}
          className="mt-1 w-full rounded border px-2 py-2"
        >
          <option value="TECHNOLOGY">Activos no vehiculares</option>
          <option value="VEHICLE">Vehículos</option>
        </select>
      </label>

      {successMessage && (
        <div className="p-2 mb-2 text-green-800 bg-green-200 rounded">{successMessage}</div>
      )}

      {errorMessage && !modalOpen && (
        <div className="p-2 mb-2 text-red-700 bg-red-100 border border-red-400 rounded">
          {errorMessage}
        </div>
      )}

      {/* Barra de búsqueda */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          placeholder="Buscar por nombre, marca o dispositivo..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-2 py-1 border rounded"
        />
      </div>

      <ModelsTable
        canUpdate={canUpdate}
        canDelete={canDelete}
        models={paginatedModels}
        currentPage={currentPage}
        itemsPerPage={itemsPerPage}
        brands={availableBrands}
        editModel={editModel}
        deleteModel={deleteModel}
        devices={devices}
        catalogType={catalogType}
      />

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={(page) => setCurrentPage(page)}
      />
      <ModelEditorModal
        open={modalOpen}
        onClose={closeModal}
        onSubmit={submitModelForm}
        catalog={{ catalogType, canCreateModel, brands: availableBrands, devices }}
        form={{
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
        }}
        actions={{
          onNewModelChange: setNewModel,
          onSelectedBrandChange: setSelectedBrand,
          onSelectedDeviceChange: (value) => {
            setSelectedDevice(value);
            setSelectedBrand('');
          },
          onEditingNameChange: setEditingName,
          onEditingBrandChange: setEditingBrand,
          onEditingDeviceChange: setEditingDevice,
        }}
        status={{ saving, errorMessage }}
      />
    </div>
  );
}
