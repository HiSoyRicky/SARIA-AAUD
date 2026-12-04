// StatusesManager.jsx

import { useCallback, useEffect, useState } from 'react';
import api from '../../../../shared/api/apiClient';
import ActionButton from '../../../../shared/components/ui/ActionButton';
import Pagination from '../../../../shared/components/ui/Pagination';
import useAuth from '../../../../shared/hooks/useAuth';

const API_URL = '/api/status';

export default function StatusesManager() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('status.create');
  const canUpdate = hasPermission('status.update');
  const [statuses, setStatuses] = useState([]);
  const [newStatus, setNewStatus] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const sortedStatuses = [...statuses].sort((a, b) => a.name.localeCompare(b.name));

  const totalPages = Math.ceil(sortedStatuses.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedStatuses = sortedStatuses.slice(startIndex, endIndex);

  //  Cargar dispositivos desde backend
  const fetchStatuses = useCallback(async () => {
    try {
      const res = await api.get(API_URL);
      setStatuses(res.data);
    } catch (err) {
      console.error('Error al cargar estados:', err);
    }
  }, []);

  //  Agregar nuevo estado
  const addStatus = async () => {
    if (!newStatus.trim()) return;
    try {
      await api.post(`${API_URL}`, { name: newStatus });
      setNewStatus('');
      fetchStatuses();
    } catch (err) {
      console.error('Error al agregar estado:', err);
    }
  };

  //  Iniciar edición
  const editStatus = (id, name) => {
    setEditingId(id);
    setEditingName(name);
  };

  //  Guardar edición
  const saveStatus = async (id) => {
    if (!editingName.trim()) return;
    try {
      await api.put(`${API_URL}/${id}`, { name: editingName });
      setEditingId(null);
      setEditingName('');
      fetchStatuses();
      setSuccessMessage('Estado actualizado correctamente');
      setTimeout(() => setSuccessMessage(''), 3000);
    } catch (err) {
      console.error('Error al guardar estado:', err);
    }
  };

  useEffect(() => {
    fetchStatuses();
  }, [fetchStatuses]);

  return (
    <div>
      <h2 className="mb-4 text-xl font-semibold">Gestión de Estados</h2>

      {/* Agregar */}
      {canCreate && <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={newStatus}
          onChange={(e) => setNewStatus(e.target.value)}
          placeholder="Nuevo estado"
          className="px-2 py-1 border rounded"
        />
        <button
          type="button"
          onClick={addStatus}
          className="px-3 py-1 text-white bg-green-500 rounded hover:bg-green-600"
        >
          Agregar
        </button>
      </div>}

      {successMessage && (
        <div className="p-2 mb-4 text-green-800 bg-green-200 border border-green-800 rounded">
          {successMessage}
        </div>
      )}

      {/* Tabla */}
      <div className="max-w-full overflow-x-auto" role="region" aria-label="Tabla de resultados" tabIndex={0}>
      <table className="w-full min-w-[36rem] text-sm border">
        <thead className="bg-gray-100">
          <tr>
            <th className="px-3 py-1 text-center border">#</th>
            <th className="px-3 py-1 border">Estados</th>
            <th className="px-3 py-1 text-center border">Acciones</th>
          </tr>
        </thead>
        <tbody>
          {paginatedStatuses.map((s, index) => (
            <tr key={s.id}>
              {/* Enumeración consecutiva */}
              <td className="px-3 py-1 text-center border">
                {(currentPage - 1) * itemsPerPage + index + 1}
              </td>
              <td className="px-3 py-1 border">
                {editingId === s.id ? (
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    className="w-full px-2 py-1 border rounded"
                  />
                ) : (
                  s.name
                )}
              </td>
              <td className="flex justify-center gap-2 px-3 py-1 text-center border">
                {canUpdate && (editingId === s.id ? (
                  <ActionButton
                    type="save"
                    title="Guardar estado"
                    onClick={() => saveStatus(s.id)}
                  />
                ) : (
                  <ActionButton
                    type={'edit'}
                    title="Editar estado"
                    onClick={() => editStatus(s.id, s.name)}
                  />
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={(page) => setCurrentPage(page)}
      />
    </div>
  );
}
