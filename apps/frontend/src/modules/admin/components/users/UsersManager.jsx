// UsersManager.jsx

import { useCallback, useEffect, useState } from 'react';
import useAuth from '../../../../shared/hooks/useAuth';
import Pagination from '../../../../shared/components/ui/Pagination';
import Modal from '../../../../shared/components/ui/Modal';
import { Users } from '../../../inventory/devices/services/inventory.api';
import UserForm from './UsersForm';
import UsersTable from './UsersTable';

export default function UsersManager() {
  const { hasPermission } = useAuth();
  const canCreate = hasPermission('users.create');
  const canUpdate = hasPermission('users.update');
  const canDelete = hasPermission('users.delete');
  const canUpdatePassword = hasPermission('users.update_password');
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [form, setForm] = useState({
    id: null,
    nombre_completo: '',
    username: '',
    email: '',
    password: '',
    id_ubication: '',
    id_department: '',
    id_rol: '',
    active: true,
  });
  const [editing, setEditing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('success');
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const itemsPerPage = 10;

  const loadUsers = useCallback(async () => {
    const data = await Users.fetchAll();
    setUsers(data);
  }, []);

  const loadRoles = useCallback(async () => {
    const data = await Users.fetchRoles();
    setRoles(data);
  }, []);

  useEffect(() => {
    loadUsers();
    loadRoles();
  }, [loadUsers, loadRoles]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const basePayload = {
      nombre_completo: form.nombre_completo,
      username: form.username,
      email: form.email || null,
      id_rol: Number(form.id_rol),
      active: Boolean(form.active),
      id_ubication: form.id_ubication ? Number(form.id_ubication) : null,
      id_department: form.id_department ? Number(form.id_department) : null,
    };

    try {
      if (editing) {
        await Users.update({ ...basePayload, id: form.id });
      } else {
        const createPayload = {
          ...basePayload,
          password: String(form.password || '').trim(),
        };

        await Users.create(createPayload);
      }
    } catch (error) {
      setMessage(error.response?.data?.error || error.response?.data?.message || 'No se pudo guardar el usuario.');
      setMessageType('error');
      return;
    }

    // reset
    setForm({
      id: null,
      nombre_completo: '',
      username: '',
      id_ubication: '',
      id_department: '',
      email: '',
      password: '',
      id_rol: roles[0]?.id || '',
      active: true,
    });

    setEditing(false);
    setShowForm(false);
    loadUsers();
  };

  const editUser = (user) => {
    setForm({
      id: user.id,
      nombre_completo: user.nombre_completo || '',
      username: user.username || '',
      id_ubication: user.id_ubication || '',
      id_department: user.id_department || '',
      email: user.email || '',
      password: '',
      id_rol: user.id_rol || '',
      active: Boolean(user.active),
    });
    setEditing(true);
    setShowForm(true);
  };

  const handleResetPassword = async (user) => {
    if (!canUpdatePassword) return;
    const genericPassword = prompt(`Ingresa una contraseña temporal para ${user.username}:`);
    if (!genericPassword) return;

    try {
      await Users.updatePassword(user.id, genericPassword, {
        requirePasswordChange: true,
      });
      setMessage('Contraseña restablecida correctamente');
      setMessageType('success');
    } catch (err) {
      setMessage(err.response?.data?.error || 'Error al restablecer la contraseña');
      setMessageType('error');
    }
  };

  const handleCancel = () => {
    setForm({
      id: null,
      nombre_completo: '',
      username: '',
      id_ubication: '',
      id_department: '',
      email: '',
      password: '',
      id_rol: roles[0]?.id || '',
      active: true,
    });
    setEditing(false);
    setShowForm(false);
  };

  const handleDelete = async () => {
    if (!canDelete || !form.id) return;

    const confirmDelete = window.confirm(
      `¿Desea eliminar definitivamente a ${form.nombre_completo}?`
    );

    if (!confirmDelete) return;

    try {
      const response = await Users.delete(form.id);

      setMessage(response.message);
      setMessageType('success');

      handleCancel();

      loadUsers();
    } catch (error) {
      setMessage(error.response?.data?.message || 'No fue posible eliminar el usuario.');
      setMessageType('error');
    }
  };

  // Filtrado por búsqueda
  const filteredUsers = users.filter((user) => {
    const roleName = roles.find((r) => r.id === user.id_rol)?.name || '';
    const term = search.toLowerCase();
    return (
      user.nombre_completo?.toLowerCase().includes(term) ||
      user.username?.toLowerCase().includes(term) ||
      user.email?.toLowerCase().includes(term) ||
      roleName.toLowerCase().includes(term)
    );
  });

  const sortedUsers = [...filteredUsers].sort((a, b) => a.id - b.id);

  const totalPages = Math.ceil(sortedUsers.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedUsers = sortedUsers.slice(startIndex, endIndex);

  return (
    <div className="space-y-4">
      <Modal
        open={showForm}
        onClose={handleCancel}
        title={editing ? 'Editar usuario' : 'Crear usuario'}
        size="2xl"
        constrainToViewport
      >
      {showForm && (
        <UserForm
          form={form}
          setForm={setForm}
          roles={roles}
          handleSubmit={handleSubmit}
          onDelete={canDelete ? handleDelete : undefined}
          canSave={editing ? canUpdate : canCreate}
          onCancel={handleCancel}
        />
      )}
      </Modal>

      <UsersTable
        users={paginatedUsers}
        roles={roles}
        editUser={editUser}
        currentPage={currentPage}
        itemsPerPage={itemsPerPage}
        handleResetPassword={handleResetPassword}
        canCreate={canCreate}
        canUpdate={canUpdate}
        canUpdatePassword={canUpdatePassword}
        setShowForm={setShowForm}
        showForm={showForm}
        setSearch={setSearch}
        search={search}
        setCurrentPage={setCurrentPage}
        message={message}
        messageType={messageType}
        setMessage={setMessage}
        setMessageType={setMessageType}
        setEditing={setEditing}
      />

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={(page) => setCurrentPage(page)}
      />
    </div>
  );
}
