import * as authService from './auth.service.js';
import { passwordSchema } from './auth.validator.js';
import { PERMISSION_CODES } from '../../common/rbac/permissions.catalog.js';
import { setRolePermissionsByCodes } from '../../common/rbac/permissions.service.js';
import * as rolesService from '../roles/roles.service.js';
import * as usersService from '../users/users.service.js';

const ADMIN_ROLE_NAME = 'Administrador';

export class InitialAdminError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = 'InitialAdminError';
    this.statusCode = statusCode;
  }
}

function normalizeRoleName(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function isAdministratorRole(role) {
  return ['admin', 'administrador'].includes(normalizeRoleName(role?.name));
}

function validateInput({ username, password, nombre_completo }) {
  const normalizedUsername = String(username || '').trim().toLowerCase();
  const fullName = String(nombre_completo || '').trim();

  if (normalizedUsername.length < 3 || normalizedUsername.length > 30) {
    throw new InitialAdminError('El usuario debe tener entre 3 y 30 caracteres.');
  }
  if (fullName.length < 3 || fullName.length > 50) {
    throw new InitialAdminError('El nombre debe tener entre 3 y 50 caracteres.');
  }

  const passwordResult = passwordSchema.safeParse(password);
  if (!passwordResult.success) {
    throw new InitialAdminError(passwordResult.error.issues[0]?.message || 'La contraseña no es válida.');
  }

  return { username: normalizedUsername, password, nombre_completo: fullName };
}

function throwSafeServiceError(error) {
  if (error instanceof InitialAdminError) throw error;
  if (error?.statusCode === 409) {
    throw new InitialAdminError('El usuario o el rol ya existe; no se modificó ninguna cuenta.', 409);
  }
  if (error?.statusCode === 400 && typeof error.message === 'string') {
    throw new InitialAdminError(error.message, 400);
  }
  throw new InitialAdminError('No se pudo crear el administrador inicial.');
}

export async function createInitialAdmin(
  input,
  {
    auth = authService,
    roles = rolesService,
    users = usersService,
    permissions = { setRolePermissionsByCodes },
  } = {}
) {
  const payload = validateInput(input || {});

  try {
    let availableRoles = await roles.getAll();
    let administratorRoles = availableRoles.filter(isAdministratorRole);

    if (administratorRoles.some((role) => Number(role.users_count) > 0)) {
      throw new InitialAdminError(
        'Ya existe una cuenta con rol de administrador; no se modificó ningún usuario.',
        409
      );
    }

    let role = availableRoles.find((item) => normalizeRoleName(item.name) === 'administrador');
    if (!role) {
      role = await roles.create({ name: ADMIN_ROLE_NAME });
    }

    availableRoles = await roles.getAll();
    administratorRoles = availableRoles.filter(isAdministratorRole);
    if (administratorRoles.some((item) => Number(item.users_count) > 0)) {
      throw new InitialAdminError(
        'Ya existe una cuenta con rol de administrador; no se modificó ningún usuario.',
        409
      );
    }

    const confirmedRole = availableRoles.find((item) => Number(item.id) === Number(role.id));
    const userServiceRole = (await users.getRoles()).find(
      (item) => Number(item.id) === Number(role.id)
    );
    if (!confirmedRole || !userServiceRole || normalizeRoleName(confirmedRole.name) !== 'administrador') {
      throw new InitialAdminError('No se pudo confirmar el rol Administrador existente.');
    }

    await permissions.setRolePermissionsByCodes({
      roleId: role.id,
      codes: PERMISSION_CODES,
    });

    let registered;
    try {
      registered = await auth.register({ ...payload, id_rol: role.id });
    } catch (error) {
      throwSafeServiceError(error);
    }

    let session;
    try {
      session = await auth.login({ username: payload.username, password: payload.password });
    } catch {
      throw new InitialAdminError(
        'La cuenta se creó, pero no se pudo comprobar su autenticación. Revise el entorno local.'
      );
    }

    if (
      Number(session?.usuario?.id) !== Number(registered?.usuario?.id) ||
      normalizeRoleName(session?.usuario?.role_name) !== 'administrador'
    ) {
      throw new InitialAdminError(
        'La cuenta se creó, pero no se pudo comprobar su autenticación. Revise el entorno local.'
      );
    }

    return {
      id: registered.usuario.id,
      username: registered.usuario.username,
      roleName: session.usuario.role_name,
      authenticationVerified: true,
    };
  } catch (error) {
    throwSafeServiceError(error);
  }
}

export { validateInput as validateInitialAdminInput };
