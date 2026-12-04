// authMiddleware.js

import 'dotenv/config';
import jwt from 'jsonwebtoken';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { readSessionCookie } from '../utils/sessionCookie.js';

export const createAuthMiddleware = (database = prisma) => async (req, res, next) => {
  const token = readSessionCookie(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'No autenticado',
    });
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: 'aaud-api',
      audience: 'aaud-web',
    });

    const userId = Number(decoded.id);
    if (decoded.type !== 'user' || !Number.isInteger(userId) || userId <= 0 || !decoded.csrf) {
      return res.status(401).json({
        success: false,
        message: 'Token mal formado',
      });
    }

    const user = await database.users.findUnique({
      where: { id: userId },
      select: {
        id: true,
        active: true,
        id_rol: true,
        must_change_password: true,
        roles: { select: { name: true } },
      },
    });

    if (!user?.active) {
      return res.status(401).json({
        success: false,
        message: 'Usuario inactivo o no válido',
      });
    }

    req.user = {
      id: user.id,
      role: user.roles?.name ?? null,
      roleId: user.id_rol,
      mustChangePassword: Boolean(user.must_change_password),
      csrfToken: decoded.csrf,
      permissions: [],
      permissionsLoaded: false,
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Sesión expirada',
      });
    }

    if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError') {
      return res.status(401).json({ success: false, message: 'Token inválido' });
    }

    return next(err);
  }
};

const authMiddleware = createAuthMiddleware();

export default authMiddleware;
