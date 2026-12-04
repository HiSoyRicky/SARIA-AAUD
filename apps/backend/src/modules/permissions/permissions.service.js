// permissions.service.js

import {
  buildPermissionCode,
} from '../../common/rbac/permissions.catalog.js';
import * as permissionsRepository from '../../common/rbac/permissions.repository.js';
import {
  expandPermissionCodes,
  getEffectivePermissionCodesForUser,
  hasPermissionCode,
  getRolePermissionCodes,
  getUserPermissionOverrideCodes,
  normalizePermissionCodes,
  setRolePermissionsByCodes,
  setUserPermissionOverridesByCodes,
} from '../../common/rbac/permissions.service.js';
import AppError from '../../common/utils/AppError.js';

function parseRoleId(idParam) {
  const roleId = Number(idParam);

  if (!Number.isInteger(roleId) || roleId <= 0) {
    throw new AppError('Rol inválido', 400);
  }

  return roleId;
}

function isAdministratorRoleName(name) {
  const normalized = String(name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return normalized === 'administrador' || normalized === 'admin';
}

function mapPermissions(permissions = []) {
  return permissions.map((permission) => ({
    id: permission.id,
    module: permission.module,
    action: permission.action,
    code: buildPermissionCode(permission.module, permission.action),
  }));
}

function mapRolePermissionSummary(role, permissionCodes) {
  return {
    id: role.id,
    name: role.name,
    permissions: normalizePermissionCodes(permissionCodes),
  };
}

function mapUserSummary(user) {
  return {
    id: user.id,
    username: user.username,
    nombre_completo: user.nombre_completo,
    role: {
      id: user.roles?.id ?? user.id_rol,
      name: user.roles?.name || null,
    },
  };
}

async function getActorPermissionCodes(actor) {
  const actorId = Number(actor?.id);

  if (!Number.isInteger(actorId) || actorId <= 0) {
    throw new AppError('Usuario no autenticado', 401);
  }

  return getEffectivePermissionCodesForUser({ userId: actorId });
}

function assertNoPrivilegeEscalation({ actorCodes, requestedCodes }) {
  const unauthorized = requestedCodes.filter(
    (permissionCode) =>
      !hasPermissionCode({ grantedCodes: actorCodes, requiredCode: permissionCode })
  );

  if (unauthorized.length) {
    throw new AppError(
      'No puede asignar permisos que usted no posee',
      403,
      'PERMISSION_PRIVILEGE_ESCALATION'
    );
  }
}

export const getOverview = async () => {
  const [roles, permissions] = await Promise.all([
    permissionsRepository.findRoles(),
    permissionsRepository.findAllPermissions(),
  ]);

  const rolesWithPermissions = await Promise.all(
    roles.map(async (role) => {
      const permissionCodes = await getRolePermissionCodes(role.id);
      return mapRolePermissionSummary(role, permissionCodes);
    })
  );

  return {
    permissions: mapPermissions(permissions),
    roles: rolesWithPermissions,
  };
};

export const getCurrentUserPermissions = async (currentUser) => {
  const userId = Number(currentUser?.id);

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new AppError('Usuario no autenticado', 401);
  }

  return {
    permissions: await getEffectivePermissionCodesForUser({ userId }),
  };
};

export const getRolePermissions = async (idRoleParam) => {
  const roleId = parseRoleId(idRoleParam);

  const role = await permissionsRepository.findRoleById(roleId);
  if (!role) {
    throw new AppError('Rol no encontrado', 404);
  }

  const permissionCodes = await getRolePermissionCodes(roleId);

  return mapRolePermissionSummary(role, permissionCodes);
};

export const updateRolePermissions = async (idRoleParam, payload, actor) => {
  const roleId = parseRoleId(idRoleParam);
  const role = await permissionsRepository.findRoleById(roleId);
  if (!role) throw new AppError('Rol no encontrado', 404);

  if (isAdministratorRoleName(role.name)) {
    throw new AppError('El rol Administrador está protegido y siempre conserva todos los permisos', 403);
  }

  const requestedPermissions = Array.isArray(payload?.permissions) ? payload.permissions : [];

  const normalized = normalizePermissionCodes(requestedPermissions);
  const actorCodes = await getActorPermissionCodes(actor);
  assertNoPrivilegeEscalation({
    actorCodes,
    requestedCodes: expandPermissionCodes(normalized),
  });

  const result = await setRolePermissionsByCodes({
    roleId,
    codes: normalized,
  });

  return {
    message: 'Permisos de rol actualizados correctamente',
    role: {
      id: result.role.id,
      name: result.role.name,
    },
    permissions: result.permissions,
  };
};

export const getUserPermissions = async (idUserParam) => {
  const userId = Number(idUserParam);

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new AppError('Usuario inválido', 400);
  }

  const user = await permissionsRepository.findUserByIdWithRole(userId);
  if (!user) {
    throw new AppError('Usuario no encontrado', 404);
  }

  const [rolePermissions, overrides, effectivePermissions] = await Promise.all([
    getRolePermissionCodes(user.id_rol),
    getUserPermissionOverrideCodes(userId),
    getEffectivePermissionCodesForUser({
      userId,
      roleId: user.id_rol,
    }),
  ]);

  return {
    user: mapUserSummary(user),
    rolePermissions,
    userOverrides: overrides,
    effectivePermissions,
  };
};

export const updateUserPermissions = async (idUserParam, payload, actor) => {
  const userId = Number(idUserParam);

  if (!Number.isInteger(userId) || userId <= 0) {
    throw new AppError('Usuario inválido', 400);
  }

  const targetUser = await permissionsRepository.findUserByIdWithRole(userId);
  if (!targetUser) {
    throw new AppError('Usuario no encontrado', 404);
  }

  if (isAdministratorRoleName(targetUser.roles?.name)) {
    throw new AppError('El usuario Administrador está protegido y no admite permisos personalizados', 403);
  }

  const grants = Array.isArray(payload?.grants) ? payload.grants : [];
  const denies = Array.isArray(payload?.denies) ? payload.denies : [];
  const normalizedGrants = normalizePermissionCodes(grants);
  const normalizedDenies = normalizePermissionCodes(denies);
  const [actorCodes, roleCodes] = await Promise.all([
    getActorPermissionCodes(actor),
    getRolePermissionCodes(targetUser.id_rol),
  ]);

  const deniedCodes = new Set(normalizedDenies);
  const requestedEffectiveCodes = expandPermissionCodes([
    ...roleCodes,
    ...normalizedGrants,
  ]).filter((permissionCode) => !deniedCodes.has(permissionCode));
  assertNoPrivilegeEscalation({ actorCodes, requestedCodes: requestedEffectiveCodes });

  const result = await setUserPermissionOverridesByCodes({
    userId,
    grants: normalizedGrants,
    denies: normalizedDenies,
  });

  return {
    message: 'Permisos por usuario actualizados correctamente',
    user: mapUserSummary(result.user),
    userOverrides: result.overrides,
    effectivePermissions: result.effectivePermissions,
  };
};
