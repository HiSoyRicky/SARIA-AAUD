// PermissionsManager.jsx

import { UserCog, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import useAuth from '../../../../shared/hooks/useAuth';
import PermissionsApi from '../../services/permissions.api';
import RolePermissionsPanel from './RolePermissionsPanel';
import UserPermissionsPanel from './UserPermissionsPanel';
import usePermissionManagerData from './usePermissionManagerData';
import {
  buildLimitedInventoryPreset,
  buildUserPermissionPayload,
  filterPermissionUsers,
  getErrorMessage,
  getEffectivePermissionDisplaySet,
  groupPermissions,
  expandPermissionCodesForCatalog,
  isAdministratorRoleName,
  setFromList,
  toSortedArray,
} from './permissionsModel';

export default function PermissionsManager() {
  const { loggedUserId } = useAuth();

  const {
    loadingInitial,
    loadingRole,
    loadingUser,
    error,
    setError,
    permissionsCatalog,
    roles,
    setRoles,
    users,
    selectedRoleId,
    setSelectedRoleId,
    selectedRoleName,
    rolePermissionSet,
    setRolePermissionSet,
    selectedUserId,
    setSelectedUserId,
    selectedUserMeta,
    setSelectedUserMeta,
    userRolePermissionSet,
    userEffectivePermissionSet,
    setUserEffectivePermissionSet,
    userGrantSet,
    setUserGrantSet,
    userDenySet,
    setUserDenySet,
  } = usePermissionManagerData();

  const [mode, setMode] = useState('role');
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [userOverridesDirty, setUserOverridesDirty] = useState(false);

  const [userSearch, setUserSearch] = useState('');
  const [permissionSearch, setPermissionSearch] = useState('');
  const [expandedModules, setExpandedModules] = useState(new Set());

  const isSelectedRoleProtected = isAdministratorRoleName(selectedRoleName);
  const isSelectedUserProtected = isAdministratorRoleName(selectedUserMeta?.role?.name);

  const roleCodesForDisplay = useMemo(
    () => (isSelectedRoleProtected ? new Set(['*.*']) : rolePermissionSet),
    [isSelectedRoleProtected, rolePermissionSet]
  );
  const rolePermissionDisplaySet = useMemo(
    () => expandPermissionCodesForCatalog(roleCodesForDisplay, permissionsCatalog),
    [roleCodesForDisplay, permissionsCatalog]
  );
  const userRoleCodesForDisplay = useMemo(
    () =>
      isSelectedUserProtected
        ? new Set(['*.*'])
        : userRolePermissionSet,
    [isSelectedUserProtected, userRolePermissionSet]
  );
  const userRolePermissionDisplaySet = useMemo(
    () => expandPermissionCodesForCatalog(userRoleCodesForDisplay, permissionsCatalog),
    [userRoleCodesForDisplay, permissionsCatalog]
  );

  const groupedPermissions = useMemo(
    () => groupPermissions(permissionsCatalog, permissionSearch),
    [permissionsCatalog, permissionSearch]
  );

  const toggleModule = (module) => {
    setExpandedModules((previous) => {
      const next = new Set(previous);
      if (next.has(module)) next.delete(module);
      else next.add(module);
      return next;
    });
  };

  useEffect(() => {
    if (!permissionSearch.trim()) return;
    setExpandedModules(new Set(groupedPermissions.map((group) => group.module)));
  }, [permissionSearch, groupedPermissions]);

  const liveUserEffectiveSet = useMemo(() => {
    if (!userOverridesDirty && userEffectivePermissionSet instanceof Set) {
      return expandPermissionCodesForCatalog(userEffectivePermissionSet, permissionsCatalog);
    }

    return getEffectivePermissionDisplaySet(
      userRoleCodesForDisplay,
      userGrantSet,
      userDenySet,
      permissionsCatalog
    );
  }, [
    userOverridesDirty,
    userEffectivePermissionSet,
    userRoleCodesForDisplay,
    userGrantSet,
    userDenySet,
    permissionsCatalog,
  ]);

  useEffect(() => {
    setUserOverridesDirty(false);
  }, [selectedUserId]);

  useEffect(() => {
    const granted = mode === 'role' ? rolePermissionDisplaySet : liveUserEffectiveSet;
    const grantedModules = groupedPermissions
      .filter((group) => group.permissions.some((permission) => granted.has(permission.code)))
      .map((group) => group.module);
    setExpandedModules(new Set(grantedModules));
  }, [mode, rolePermissionDisplaySet, liveUserEffectiveSet, groupedPermissions]);

  const filteredUsers = useMemo(
    () => filterPermissionUsers(users, userSearch),
    [users, userSearch]
  );

  useEffect(() => {
    if (!filteredUsers.length) {
      setSelectedUserId(null);
      setSelectedUserMeta(null);
      return;
    }

    const selectedUserIsVisible = filteredUsers.some(
      (user) => Number(user.id) === Number(selectedUserId)
    );

    if (!selectedUserIsVisible) {
      setSelectedUserId(Number(filteredUsers[0].id));
    }
  }, [filteredUsers, selectedUserId, setSelectedUserId, setSelectedUserMeta]);

  useEffect(() => {
    if (!success) {
      return undefined;
    }

    const timeoutId = setTimeout(() => setSuccess(''), 3000);
    return () => clearTimeout(timeoutId);
  }, [success]);

  const handleRoleToggle = (code) => {
    setRolePermissionSet((previous) => {
      const next = new Set(previous);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
  };

  const saveRolePermissions = async () => {
    if (!selectedRoleId) {
      return;
    }

    setSaving(true);
    setError('');

    try {
      const payload = toSortedArray(rolePermissionSet);
      const result = await PermissionsApi.updateRolePermissions(selectedRoleId, payload);

      const nextPermissions = setFromList(result?.permissions || []);
      setRolePermissionSet(nextPermissions);

      setRoles((previous) =>
        previous.map((role) =>
          Number(role.id) === Number(selectedRoleId)
            ? { ...role, permissions: toSortedArray(nextPermissions) }
            : role
        )
      );

      setSuccess('Permisos del rol actualizados correctamente');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const updateUserOverride = (code, value) => {
    setUserOverridesDirty(true);
    setUserGrantSet((previous) => {
      const next = new Set(previous);
      next.delete(code);
      if (value === 'allow') {
        next.add(code);
      }
      return next;
    });

    setUserDenySet((previous) => {
      const next = new Set(previous);
      next.delete(code);
      if (value === 'deny') {
        next.add(code);
      }
      return next;
    });
  };

  const applyLimitedInventoryPreset = async () => {
    if (!selectedUserId) {
      return;
    }

    const payload = buildLimitedInventoryPreset(userGrantSet, userDenySet);

    setSaving(true);
    setError('');

    try {
      const result = await PermissionsApi.updateUserPermissions(selectedUserId, {
        ...payload,
      });

      setSelectedUserMeta(result?.user || selectedUserMeta);
      setUserGrantSet(setFromList(result?.userOverrides?.grants || []));
      setUserDenySet(setFromList(result?.userOverrides?.denies || []));
      setUserEffectivePermissionSet(
        Array.isArray(result?.effectivePermissions)
          ? setFromList(result.effectivePermissions)
          : null
      );
      setUserOverridesDirty(false);
      setSuccess('Permisos guardados. El técnico puede editar Ubicación, Departamento y Usuario.');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const clearUserOverrides = () => {
    setUserOverridesDirty(true);
    setUserGrantSet(new Set());
    setUserDenySet(new Set());
  };

  const saveUserOverrides = async () => {
    if (!selectedUserId) {
      return;
    }

    setSaving(true);
    setError('');

    try {
      const payload = buildUserPermissionPayload(userGrantSet, userDenySet);

      const result = await PermissionsApi.updateUserPermissions(selectedUserId, payload);

      setSelectedUserMeta(result?.user || selectedUserMeta);
      setUserGrantSet(setFromList(result?.userOverrides?.grants || []));
      setUserDenySet(setFromList(result?.userOverrides?.denies || []));
      setUserEffectivePermissionSet(
        Array.isArray(result?.effectivePermissions)
          ? setFromList(result.effectivePermissions)
          : null
      );
      setUserOverridesDirty(false);

      setSuccess('Permisos del usuario actualizados correctamente');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  const rolePanelState = {
    roles,
    selectedRoleId,
    selectedRoleName,
    loadingRole,
    saving,
    isProtected: isSelectedRoleProtected,
    permissionSearch,
    groupedPermissions,
    expandedModules,
    rolePermissionSet,
    rolePermissionDisplaySet,
  };
  const rolePanelHandlers = {
    onRoleChange: setSelectedRoleId,
    onSave: saveRolePermissions,
    onSearchChange: setPermissionSearch,
    onToggleModule: toggleModule,
    onTogglePermission: handleRoleToggle,
  };
  const userPanelState = {
    filteredUsers,
    userSearch,
    selectedUserId,
    selectedUserMeta,
    loggedUserId,
    isProtected: isSelectedUserProtected,
    saving,
    loadingUser,
    permissionSearch,
    userRolePermissionSet,
    userRolePermissionDisplaySet,
    userGrantSet,
    userDenySet,
    liveUserEffectiveSet,
    groupedPermissions,
    expandedModules,
  };
  const userPanelHandlers = {
    onUserSearchChange: setUserSearch,
    onUserChange: setSelectedUserId,
    onApplyPreset: applyLimitedInventoryPreset,
    onClearOverrides: clearUserOverrides,
    onSave: saveUserOverrides,
    onPermissionSearchChange: setPermissionSearch,
    onToggleModule: toggleModule,
    onOverrideChange: updateUserOverride,
  };

  if (loadingInitial) {
    return <div className="p-4">Cargando permisos...</div>;
  }

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Gestión de Permisos</h2>
        <p className="text-sm text-gray-600">
          Define la base por rol y crea excepciones para usuarios específicos. Los permisos
          denegados tienen prioridad sobre los heredados.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode('role')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            mode === 'role'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          <Users className="h-4 w-4" />
          Por rol
        </button>

        <button
          type="button"
          onClick={() => setMode('user')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            mode === 'user'
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          <UserCog className="h-4 w-4" />
          Por usuario
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          {success}
        </div>
      )}

      {mode === 'role' && (
        <RolePermissionsPanel state={rolePanelState} handlers={rolePanelHandlers} />
      )}

      {mode === 'user' && (
        <UserPermissionsPanel state={userPanelState} handlers={userPanelHandlers} />
      )}

    </section>
  );
}
