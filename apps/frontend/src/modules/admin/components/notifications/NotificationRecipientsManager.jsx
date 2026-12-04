import { Mail, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';

import useAuth from '../../../../shared/hooks/useAuth';
import NotificationRecipientsApi from '../../services/notificationRecipients.api';
import NotificationRecipientDeleteModal from './NotificationRecipientDeleteModal';
import NotificationRecipientForm from './NotificationRecipientForm';
import NotificationRecipientInfo from './NotificationRecipientInfo';
import NotificationRecipientStats from './NotificationRecipientStats';
import NotificationRecipientTable from './NotificationRecipientTable';

const inputClass =
  'h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-700 outline-none transition-all placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10';

function getErrorMessage(error) {
  return (
    error?.response?.data?.message || error?.response?.data?.error || 'Ocurrió un error inesperado'
  );
}

export default function NotificationRecipientsManager() {
  const { hasPermission } = useAuth();

  const [recipients, setRecipients] = useState([]);
  const [email, setEmail] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingIds, setUpdatingIds] = useState([]);

  const [recipientToDelete, setRecipientToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const canCreate = hasPermission('notification_settings.create');
  const canUpdate = hasPermission('notification_settings.update');
  const canDelete = hasPermission('notification_settings.delete');

  const isBusy = loading || saving || deleting || updatingIds.length > 0;
  const columnCount = 2 + Number(canUpdate) + Number(canDelete);

  const loadRecipients = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);

      const data = await NotificationRecipientsApi.fetchAll();
      setRecipients(data);
    } catch (error) {
      setLoadError(true);
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecipients();
  }, [loadRecipients]);

  const stats = useMemo(() => {
    const active = recipients.filter((recipient) => recipient.active).length;

    return {
      total: recipients.length,
      active,
      inactive: recipients.length - active,
    };
  }, [recipients]);

  const filteredRecipients = useMemo(() => {
    const query = search.trim().toLowerCase();

    return recipients.filter((recipient) => {
      const matchesSearch = recipient.email.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && recipient.active) ||
        (statusFilter === 'inactive' && !recipient.active);

      return matchesSearch && matchesStatus;
    });
  }, [recipients, search, statusFilter]);

  const handleAdd = async (event) => {
    event.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();

    if (!canCreate || isBusy || !normalizedEmail) return;

    const exists = recipients.some(
      (recipient) => recipient.email.toLowerCase() === normalizedEmail
    );

    if (exists) {
      toast.warning('Este correo ya está registrado');
      return;
    }

    try {
      setSaving(true);

      await NotificationRecipientsApi.create({
        email: normalizedEmail,
      });

      setEmail('');
      toast.success('Destinatario agregado correctamente');
      await loadRecipients();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (recipient) => {
    if (!canUpdate || isBusy) return;

    const nextActive = !recipient.active;

    try {
      setUpdatingIds((previous) => [...previous, recipient.id]);

      await NotificationRecipientsApi.setActive(recipient.id, nextActive);

      setRecipients((previous) =>
        previous.map((item) => (item.id === recipient.id ? { ...item, active: nextActive } : item))
      );

      toast.success(nextActive ? 'Destinatario activado' : 'Destinatario desactivado');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setUpdatingIds((previous) => previous.filter((id) => id !== recipient.id));
    }
  };

  const closeDeleteModal = useCallback(() => {
    if (!deleting) {
      setRecipientToDelete(null);
    }
  }, [deleting]);

  const handleRemove = async () => {
    if (!canDelete || !recipientToDelete || isBusy) return;

    try {
      setDeleting(true);

      await NotificationRecipientsApi.remove(recipientToDelete.id);

      setRecipients((previous) => previous.filter((item) => item.id !== recipientToDelete.id));
      setRecipientToDelete(null);
      toast.success('Destinatario eliminado correctamente');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
            <Mail className="h-6 w-6" />
          </div>

          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Destinatarios de notificaciones
            </h2>

            <p className="mt-1 max-w-xl text-sm leading-relaxed text-slate-500">
              Administra los correos electrónicos que reciben notificaciones internas al registrarse
              nuevas incidencias.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isBusy}
          onClick={loadRecipients}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      <NotificationRecipientStats stats={stats} loading={loading} loadError={loadError} />

      {canCreate && (
        <NotificationRecipientForm
          email={email}
          onEmailChange={(event) => setEmail(event.target.value)}
          onSubmit={handleAdd}
          inputClass={inputClass}
          disabled={isBusy}
          loadError={loadError}
          saving={saving}
        />
      )}

      <NotificationRecipientTable
        filteredRecipients={filteredRecipients}
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        onClearFilters={() => {
          setSearch('');
          setStatusFilter('all');
        }}
        onRetry={loadRecipients}
        onDeleteRequest={setRecipientToDelete}
        onToggleActive={handleToggleActive}
        updatingIds={updatingIds}
        loading={loading}
        loadError={loadError}
        canUpdate={canUpdate}
        canDelete={canDelete}
        isBusy={isBusy}
        columnCount={columnCount}
        inputClass={inputClass}
        stats={stats}
      />

      <NotificationRecipientInfo />

      <NotificationRecipientDeleteModal
        recipient={recipientToDelete}
        deleting={deleting}
        onClose={closeDeleteModal}
        onConfirm={handleRemove}
      />
    </div>
  );
}
