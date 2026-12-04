// auth.controller.js

import * as service from './auth.service.js';
import { logger } from '../../common/logger.js';
import { clearSessionCookie, setSessionCookie } from '../../common/utils/sessionCookie.js';

function handleAuthError(req, res, error, fallbackMessage, event = 'auth.request') {
  if (error?.statusCode) {
    if (error.statusCode === 401) {
      req.log?.warn({ event: `${event}.rejected`, ip: req.ip }, 'Solicitud de autenticación rechazada');
    }
    return res.status(error.statusCode).json({ error: error.message });
  }

  logger.error({ err: error, event: 'auth.request.failed' }, 'Falló una operación de autenticación');
  return res.status(500).json({ error: fallbackMessage });
}

export const register = async (req, res) => {
  return res.status(403).json({
    error: 'El registro público está deshabilitado. Solicite la creación de su cuenta a un administrador.',
  });
};

export const login = async (req, res) => {
  try {
    const data = await service.login(req.body);
    setSessionCookie(res, data.token);
    req.log?.info({ event: 'auth.login.succeeded', userId: data.usuario.id }, 'Inicio de sesión correcto');
    return res.json({ mensaje: 'Login exitoso', usuario: data.usuario, csrfToken: data.csrfToken });
  } catch (error) {
    return handleAuthError(req, res, error, 'Error del servidor', 'auth.login');
  }
};

export const getSession = async (req, res) => {
  try {
    return res.json(await service.getSession(req.user));
  } catch (error) {
    return handleAuthError(req, res, error, 'Error cargando la sesión', 'auth.session');
  }
};

export const logout = (req, res) => {
  clearSessionCookie(res);
  req.log?.info({ event: 'auth.logout', userId: req.user?.id }, 'Sesión cerrada');
  return res.status(204).end();
};

export const changeOwnPassword = async (req, res) => {
  try {
    const result = await service.changeOwnPassword(req.user, req.body);
    return res.json(result);
  } catch (error) {
    return handleAuthError(req, res, error, 'No se pudo cambiar la contraseña', 'auth.password_change');
  }
};
