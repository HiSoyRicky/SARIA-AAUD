// auth.service.js

import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import {
  getEffectivePermissionCodesForUser,
  normalizePermissionCodes,
} from '../../common/rbac/permissions.service.js';
import AppError from '../../common/utils/AppError.js';
import * as dto from './auth.dto.js';
import * as repository from './auth.repository.js';
import * as validator from './auth.validator.js';

function getJwtSecret() {
  if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET) < 32) {
    throw new Error('JWT_SECRET no está configurado con la longitud requerida');
  }
  return process.env.JWT_SECRET;
}

export class AuthServiceError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = 'AuthServiceError';
    this.statusCode = statusCode;
  }
}

function normalizeUsername(username) {
  return String(username || '')
    .trim()
    .toLowerCase();
}

function issueSession(user, permissions) {
  const csrfToken = crypto.randomBytes(32).toString('base64url');
  const token = jwt.sign(
    {
      type: 'user',
      id: user.id,
      csrf: csrfToken,
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn: '60m',
      issuer: 'aaud-api',
      audience: 'aaud-web',
    }
  );

  return { token, csrfToken, usuario: dto.mapLoginUser(user, permissions) };
}

export const register = async (payload) => {
  try {
    const validated = await validator.validateRegisterPayload(payload);
    const usernameNormalized = normalizeUsername(validated.username);
    const roleId = Number(validated.id_rol);

    const roleExists = await repository.findRoleById(roleId);
    if (!roleExists) {
      throw new AuthServiceError('Rol inválido', 400);
    }

    const existingUser = await repository.findUserByUsername(usernameNormalized);
    if (existingUser) {
      throw new AuthServiceError('El usuario ya existe', 409);
    }

    const hashedPassword = await bcrypt.hash(validated.password, 10);

    const createdUser = await repository.createUser({
      username: usernameNormalized,
      password: hashedPassword,
      nombre_completo: validated.nombre_completo.trim(),
      id_rol: roleId,
      active: true,
      must_change_password: true,
    });

    return dto.mapRegisterResponse(createdUser);
  } catch (error) {
    if (error instanceof AuthServiceError) {
      throw error;
    }

    if (error instanceof AppError) {
      throw new AuthServiceError(error.message, error.statusCode || 400);
    }

    if (error?.code === '23505' || error?.code === 'P2002') {
      throw new AuthServiceError('El usuario ya existe', 409);
    }

    throw new AuthServiceError('Error al registrar', 500);
  }
};

export const login = async (payload) => {
  try {
    const validated = await validator.validateLoginPayload(payload);
    const usernameNormalized = normalizeUsername(validated.username);

    const user = await repository.findActiveUserWithRoleByUsername(usernameNormalized);

    const isPasswordValid = user?.password
      ? await bcrypt.compare(validated.password, user.password)
      : false;
    if (!isPasswordValid) {
      throw new AuthServiceError('Credenciales inválidas', 401);
    }

    const permissions = normalizePermissionCodes(
      await getEffectivePermissionCodesForUser({
        userId: user.id,
        roleId: user.id_rol,
      })
    );

    return issueSession(user, permissions);
  } catch (error) {
    if (error instanceof AuthServiceError) {
      throw error;
    }
    if (error instanceof AppError) {
      throw new AuthServiceError(error.message, error.statusCode || 400);
    }

    throw new AuthServiceError('Error del servidor', 500);
  }
};

export const getSession = async (currentUser) => {
  const user = await repository.findActiveUserWithRoleById(currentUser?.id);
  if (!user) throw new AuthServiceError('Usuario inactivo o no válido', 401);

  const permissions = normalizePermissionCodes(
    await getEffectivePermissionCodesForUser({ userId: user.id, roleId: user.id_rol })
  );

  return {
    usuario: dto.mapLoginUser(user, permissions),
    csrfToken: currentUser.csrfToken,
  };
};

export const changeOwnPassword = async (currentUser, payload) => {
  try {
    const validated = validator.validateChangePasswordPayload(payload);
    const user = await repository.findActiveUserWithRoleById(currentUser?.id);
    if (!user?.password) throw new AuthServiceError('Usuario inactivo o no válido', 401);

    if (!user.must_change_password) {
      if (!validated.currentPassword || !(await bcrypt.compare(validated.currentPassword, user.password))) {
        throw new AuthServiceError('La contraseña actual no es válida', 400);
      }
    }

    const updatedUser = await repository.updatePassword(
      user.id,
      await bcrypt.hash(validated.newPassword, 12)
    );
    const permissions = normalizePermissionCodes(
      await getEffectivePermissionCodesForUser({ userId: updatedUser.id, roleId: updatedUser.id_rol })
    );

    return {
      usuario: dto.mapLoginUser(updatedUser, permissions),
      csrfToken: currentUser.csrfToken,
    };
  } catch (error) {
    if (error instanceof AuthServiceError) throw error;
    if (error instanceof AppError) {
      throw new AuthServiceError(error.message, error.statusCode || 400);
    }
    throw new AuthServiceError('No se pudo cambiar la contraseña', 500);
  }
};
