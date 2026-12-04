import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { setAuthSessionActive, setCsrfToken } from '../../shared/api/apiClient';
import {
  invalidateSessionRequest,
  isCurrentSessionRequest,
  requestSession,
} from './sessionRequest.js';

const AuthContext = createContext(null);

function normalizeRoleName(roleName) {
  return String(roleName || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function resolveUserType(roleName) {
  const normalized = normalizeRoleName(roleName);
  if (normalized.includes('admin')) return 'admin';
  if (normalized.includes('tecnico')) return 'tecnico';
  if (normalized.includes('consultor')) return 'consultor';
  if (normalized.includes('trabajador')) return 'trabajador';
  return 'custom';
}

function normalizePermissionCodes(codes = []) {
  return [
    ...new Set(
      (Array.isArray(codes) ? codes : [])
        .map((code) => String(code || '').trim().toLowerCase())
        .filter(Boolean)
    ),
  ];
}

function hasPermissionCode(requiredPermission, grantedPermissions = []) {
  const required = String(requiredPermission || '').trim().toLowerCase();
  if (!required) return true;

  const granted = new Set(normalizePermissionCodes(grantedPermissions));
  if (granted.has('*.*')) return true;

  const separatorIndex = required.lastIndexOf('.');
  if (separatorIndex <= 0 || separatorIndex === required.length - 1) return false;

  const module = required.slice(0, separatorIndex);
  const action = required.slice(separatorIndex + 1);
  return granted.has(required) || granted.has(`${module}.*`) || granted.has(`*.${action}`);
}

export const AuthProvider = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userType, setUserType] = useState(null);
  const [roleName, setRoleName] = useState(null);
  const [loggedUserName, setLoggedUserName] = useState(null);
  const [loggedUserId, setLoggedUserId] = useState(null);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [permissions, setPermissions] = useState([]);
  const [permissionsLoading, setPermissionsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState(null);

  const clearAuthState = useCallback(() => {
    invalidateSessionRequest();
    setAuthSessionActive(false);
    setCsrfToken(null);
    setIsAuthenticated(false);
    setUserType(null);
    setRoleName(null);
    setLoggedUserName(null);
    setLoggedUserId(null);
    setUsername(null);
    setMustChangePassword(false);
    setPermissions([]);
    setPermissionsLoading(false);
  }, []);

  const applySession = useCallback((payload) => {
    const usuario = payload?.usuario || payload?.user;
    const csrfToken = payload?.csrfToken;

    if (!usuario || typeof csrfToken !== 'string' || !csrfToken) {
      throw new Error('La respuesta de sesión no es válida.');
    }

    const resolvedUsername =
      usuario.username || usuario.usuario || usuario.correo || usuario.email || '';
    const resolvedRoleName = usuario.role_name || usuario.role || null;
    const resolvedPermissions = normalizePermissionCodes(
      payload.permissions ?? usuario.permissions ?? []
    );

    setCsrfToken(csrfToken);
    setAuthSessionActive(true);
    setIsAuthenticated(true);
    setUserType(resolveUserType(resolvedRoleName));
    setRoleName(resolvedRoleName);
    setLoggedUserName(usuario.nombre_completo || resolvedUsername);
    setLoggedUserId(usuario.id ?? null);
    setUsername(resolvedUsername);
    setMustChangePassword(Boolean(usuario.must_change_password ?? usuario.mustChangePassword));
    setPermissions(resolvedPermissions);
    setPermissionsLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadSession = async () => {
      const sessionRequest = requestSession();
      try {
        const response = await sessionRequest.promise;
        if (!cancelled && isCurrentSessionRequest(sessionRequest)) applySession(response.data);
      } catch {
        if (!cancelled && isCurrentSessionRequest(sessionRequest)) clearAuthState();
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadSession();
    return () => {
      cancelled = true;
    };
  }, [applySession, clearAuthState]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;

    let cancelled = false;
    const refreshOnFocus = async () => {
      const sessionRequest = requestSession();
      try {
        const response = await sessionRequest.promise;
        if (!cancelled && isCurrentSessionRequest(sessionRequest)) applySession(response.data);
      } catch (error) {
        if (
          !cancelled &&
          isCurrentSessionRequest(sessionRequest) &&
          error.response?.status === 401
        ) {
          clearAuthState();
        }
      }
    };

    window.addEventListener('focus', refreshOnFocus);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', refreshOnFocus);
    };
  }, [isAuthenticated, applySession, clearAuthState]);

  const login = useCallback(async (loginIdentifier, password) => {
    invalidateSessionRequest();

    try {
      const response = await api.post(
        '/api/auth/login',
        { username: loginIdentifier, password },
        { timeout: 10000, skipSessionExpiryRedirect: true }
      );
      invalidateSessionRequest();
      applySession(response.data);

      return {
        success: true,
        userType: resolveUserType(response.data?.usuario?.role_name),
        mustChangePassword: Boolean(
          response.data?.usuario?.must_change_password ??
            response.data?.usuario?.mustChangePassword
        ),
      };
    } catch (error) {
      clearAuthState();

      if (error.response?.status === 429) {
        throw new Error('Demasiados intentos fallidos. Por favor, inténtalo de nuevo más tarde.');
      }

      if (error.response?.status === 401) {
        throw new Error('Credenciales inválidas. Por favor, verifica tus datos.');
      }

      throw new Error(error.response?.data?.error || error.message || 'Error al iniciar sesión.');
    }
  }, [applySession, clearAuthState]);

  const logout = useCallback(async () => {
    invalidateSessionRequest();

    try {
      await api.post('/api/auth/logout', {}, {
        timeout: 10000,
        skipSessionExpiryRedirect: true,
      });
    } catch (error) {
      if (error.response?.status !== 401) return false;
    }

    clearAuthState();
    return true;
  }, [clearAuthState]);

  const contextValue = useMemo(
    () => ({
      isAuthenticated,
      userType,
      roleName,
      loggedUserName,
      loggedUserId,
      username,
      mustChangePassword,
      permissions,
      permissionsLoading,
      hasPermission: (permissionCode) => hasPermissionCode(permissionCode, permissions),
      hasAnyPermission: (permissionCodes = []) =>
        permissionCodes.some((permissionCode) => hasPermissionCode(permissionCode, permissions)),
      loading,
      login,
      logout,
    }),
    [
      isAuthenticated,
      userType,
      roleName,
      loggedUserName,
      loggedUserId,
      username,
      mustChangePassword,
      permissions,
      permissionsLoading,
      loading,
      login,
      logout,
    ]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
export { AuthContext };
