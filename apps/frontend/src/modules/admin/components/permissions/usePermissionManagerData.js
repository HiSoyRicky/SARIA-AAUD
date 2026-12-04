import { useEffect, useState } from 'react';
import PermissionsApi from '../../services/permissions.api';
import { getErrorMessage, setFromList } from './permissionsModel';

export default function usePermissionManagerData() {
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingRole, setLoadingRole] = useState(false);
  const [loadingUser, setLoadingUser] = useState(false);

  const [error, setError] = useState('');
  const [permissionsCatalog, setPermissionsCatalog] = useState([]);
  const [roles, setRoles] = useState([]);
  const [users, setUsers] = useState([]);

  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [selectedRoleName, setSelectedRoleName] = useState('');
  const [rolePermissionSet, setRolePermissionSet] = useState(new Set());

  const [selectedUserId, setSelectedUserId] = useState(null);
  const [selectedUserMeta, setSelectedUserMeta] = useState(null);
  const [userRolePermissionSet, setUserRolePermissionSet] = useState(new Set());
  const [userEffectivePermissionSet, setUserEffectivePermissionSet] = useState(null);
  const [userGrantSet, setUserGrantSet] = useState(new Set());
  const [userDenySet, setUserDenySet] = useState(new Set());

  useEffect(() => {
    const loadInitialData = async () => {
      setLoadingInitial(true);
      setError('');

      try {
        const [overview, usersData] = await Promise.all([
          PermissionsApi.fetchOverview(),
          PermissionsApi.fetchUsers(),
        ]);

        const nextPermissions = Array.isArray(overview?.permissions) ? overview.permissions : [];
        const nextRoles = Array.isArray(overview?.roles) ? overview.roles : [];
        const nextUsers = Array.isArray(usersData) ? usersData : [];

        setPermissionsCatalog(nextPermissions);
        setRoles(nextRoles);
        setUsers(nextUsers);

        if (nextRoles.length > 0) {
          setSelectedRoleId(Number(nextRoles[0].id));
        }

        if (nextUsers.length > 0) {
          setSelectedUserId(Number(nextUsers[0].id));
        }
      } catch (requestError) {
        setError(getErrorMessage(requestError));
      } finally {
        setLoadingInitial(false);
      }
    };

    loadInitialData();
  }, []);

  useEffect(() => {
    if (!selectedRoleId) return;

    const loadRolePermissions = async () => {
      setLoadingRole(true);
      setError('');

      try {
        const data = await PermissionsApi.fetchRolePermissions(selectedRoleId);
        setSelectedRoleName(String(data?.name || ''));
        setRolePermissionSet(setFromList(data?.permissions || []));
      } catch (requestError) {
        setError(getErrorMessage(requestError));
      } finally {
        setLoadingRole(false);
      }
    };

    loadRolePermissions();
  }, [selectedRoleId]);

  useEffect(() => {
    if (!selectedUserId) return;

    const loadUserPermissions = async () => {
      setLoadingUser(true);
      setUserEffectivePermissionSet(null);
      setError('');

      try {
        const data = await PermissionsApi.fetchUserPermissions(selectedUserId);

        setSelectedUserMeta(data?.user || null);
        setUserRolePermissionSet(setFromList(data?.rolePermissions || []));
        setUserEffectivePermissionSet(
          Array.isArray(data?.effectivePermissions)
            ? setFromList(data.effectivePermissions)
            : null
        );
        setUserGrantSet(setFromList(data?.userOverrides?.grants || []));
        setUserDenySet(setFromList(data?.userOverrides?.denies || []));
      } catch (requestError) {
        setError(getErrorMessage(requestError));
      } finally {
        setLoadingUser(false);
      }
    };

    loadUserPermissions();
  }, [selectedUserId]);

  return {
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
  };
}
