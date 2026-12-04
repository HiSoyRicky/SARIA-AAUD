// DevicesManager.jsx

import { useCallback, useEffect, useState } from 'react';
import api from '../../../../shared/api/apiClient';
import DevicesTable from './DevicesTable';
import normalizeCatalogName from '../../../../shared/utils/normalizeCatalogName';
import useAuth from '../../../../shared/hooks/useAuth';

const API_URL = '/api/devices';

export default function DevicesManager() {
  const { hasPermission } = useAuth();
  const canCreateDevice = hasPermission('devices.create');
  const canRequest = hasPermission('creation_requests.create') && hasPermission('devices.read');
  const canUpdate = hasPermission('devices.update');
  const canDelete = hasPermission('devices.delete');
  const [devices, setDevices] = useState([]);
  const [newDevice, setNewDevice] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const [search, setSearch] = useState('');

  //  Cargar dispositivos desde backend
  const fetchDevices = useCallback(async () => {
    try {
      const res = await api.get(API_URL);
      setDevices(res.data);
    } catch (err) {
      console.error('Error al cargar dispositivos:', err);
    }
  }, []);

  useEffect(() => {
    fetchDevices();
  }, [fetchDevices]);

  //  Agregar nuevo dispositivo
  const addDevice = async () => {
    if (!newDevice.trim()) {
      setErrorMessage('Por favor completa todos los campos');
      return;
    }

    try {
      if (canCreateDevice) await api.post(API_URL, { name: newDevice });
      else await api.post('/api/creation-requests', { type: 'DEVICE', payload: { name: newDevice.trim() } });
      setNewDevice('');
      if (canCreateDevice) fetchDevices();
      setErrorMessage('');
      setSuccessMessage(canCreateDevice ? 'Activo agregado correctamente' : 'Solicitud enviada al administrador para revisión');
      setTimeout(() => setSuccessMessage(''), 3000);
      return true;
    } catch (err) {
      if (err.response) {
        const status = err.response.status;
        const message = err.response.data.message || 'Error al agregar dispositivo.';

        if (status === 409) {
          setErrorMessage('Este dispositivo ya existe.');
        } else {
          setErrorMessage(message);
        }
      } else {
        setErrorMessage('No se pudo conectar con el servidor.');
      }

      // Borra el mensaje de error luego de unos segundos
      setTimeout(() => setErrorMessage(''), 4000);
      return false;
    }
  };

  //  Iniciar edición
  const editDevice = (id, name) => {
    setEditingId(id);
    setEditingName(name);
  };

  //  Guardar edición
  const saveDevice = async (id) => {
    if (!editingName.trim()) { setErrorMessage('Escribe el nombre del activo'); return false; }
    try {
      await api.put(`/api/devices/${id}`, {
        name: editingName,
      });
      setEditingId(null);
      setEditingName('');
      fetchDevices();
      setErrorMessage('');
      setSuccessMessage('Dispositivo actualizado correctamente');
      setTimeout(() => setSuccessMessage(''), 3000);
      return true;
    } catch (err) {
      console.error('Error al guardar dispositivo:', err);
      setSuccessMessage('');
      setErrorMessage(err.response?.data?.message || 'Error al guardar dispositivo');
      setTimeout(() => setErrorMessage(''), 5000);
      return false;
    }
  };

  //  Eliminar dispositivo
  const deleteDevice = async (id) => {
    if (!window.confirm('¿Está seguro de que desea eliminar este dispositivo?')) return;
    try {
      await api.delete(`/api/devices/${id}`);
      fetchDevices();
      setErrorMessage('');
      setSuccessMessage('Dispositivo eliminado correctamente');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      console.error('Error al eliminar dispositivo:', err);
      setSuccessMessage('');
      setErrorMessage(err.response?.data?.message || 'Error al eliminar dispositivo');
      setTimeout(() => setErrorMessage(''), 5000);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  // Filtrado por búsqueda
  const filteredDevices = devices.filter((u) =>
    normalizeCatalogName(u.name).includes(normalizeCatalogName(search))
  );

  const suggestedDevices = newDevice.trim()
    ? devices.filter((device) =>
        normalizeCatalogName(device.name).includes(normalizeCatalogName(newDevice))
      )
    : [];

  const sortedDevices = [...filteredDevices].sort((a, b) => a.name.localeCompare(b.name));

  const totalPages = Math.ceil(sortedDevices.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedDevices = sortedDevices.slice(startIndex, endIndex);

  return (
    <div>
      <DevicesTable
        canCreate={canCreateDevice || canRequest}
        canUpdate={canUpdate}
        canDelete={canDelete}
        devices={devices}
        currentPage={currentPage}
        itemsPerPage={itemsPerPage}
        editingId={editingId}
        editingName={editingName}
        setEditingId={setEditingId}
        setEditingName={setEditingName}
        saveDevice={saveDevice}
        totalPages={totalPages}
        search={search}
        setSearch={setSearch}
        paginatedDevices={paginatedDevices}
        newDevice={newDevice}
        setNewDevice={setNewDevice}
        addDevice={addDevice}
        addActionLabel={canCreateDevice ? 'Agregar' : 'Solicitar creación'}
        suggestedDevices={suggestedDevices}
        successMessage={successMessage}
        errorMessage={errorMessage}
        setErrorMessage={setErrorMessage}
        setCurrentPage={setCurrentPage}
        editDevice={editDevice}
        deleteDevice={deleteDevice}
      />
    </div>
  );
}
