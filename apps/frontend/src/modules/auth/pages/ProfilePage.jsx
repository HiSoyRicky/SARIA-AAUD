// ProfilePage.jsx

import { Check, ChevronDown, KeyRound, Shield, ShieldCheck, User } from 'lucide-react';
import { useState } from 'react';
import useAuth from '../../../shared/hooks/useAuth';
import ChangePasswordForm from '../forms/ChangePasswordForm';

const PERMISSION_MODULE_LABELS = {
  'admin.panel': 'Panel de Administración',
  incidents: 'Incidencias',
  inventory: 'Inventario',
  inventory_assets: 'Bienes patrimoniales',
  inventory_classification_rules: 'Reglas de clasificación',
  inventory_transfers: 'Traslados',
  creation_requests: 'Solicitudes de creación',
  toner_movements: 'Movimientos de tóner',
  toners: 'Tóneres',
  users: 'Usuarios',
  roles: 'Roles',
  brands: 'Marcas',
  devices: 'Equipos',
  models: 'Modelos',
  departments: 'Departamentos',
  ubications: 'Ubicaciones',
  status: 'Estados',
  permissions: 'Permisos',
  notification_settings: 'Notificaciones',
  warehouse_items: 'Insumos de almacén',
  warehouse_stock: 'Existencias de almacén',
  warehouse_movements: 'Movimientos de almacén',
};

const PERMISSION_ACTION_LABELS = {
  read: 'Consultar',
  read_own: 'Consultar sus registros',
  read_all: 'Consultar todos los registros',
  create: 'Crear',
  update: 'Editar',
  delete: 'Eliminar',
  assign: 'Asignar',
  review: 'Revisar',
  manage_all: 'Gestionar todos',
  update_password: 'Cambiar contraseñas',
  update_observation: 'Editar observaciones',
  update_location: 'Editar ubicación',
  update_department: 'Editar departamento',
  update_assignee: 'Cambiar responsable',
  update_condition: 'Editar condición',
  update_administrative_area: 'Editar área administrativa',
};

function humanizePermissionCode(value) {
  return String(value || '')
    .replaceAll('.', ' ')
    .replaceAll('_', ' ')
    .replaceAll('*', 'todos')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase('es'));
}

function getPermissionGroup(permissionCode) {
  const normalized = String(permissionCode || '')
    .trim()
    .toLowerCase();
  if (!normalized) return null;

  const separatorIndex = normalized.lastIndexOf('.');
  if (separatorIndex <= 0 || separatorIndex === normalized.length - 1) {
    return {
      moduleCode: 'other',
      moduleLabel: 'Otros accesos',
      actionLabel: humanizePermissionCode(normalized),
    };
  }

  const moduleCode = normalized.slice(0, separatorIndex);
  const actionCode = normalized.slice(separatorIndex + 1);
  const moduleLabel =
    moduleCode === '*'
      ? 'Todos los módulos'
      : PERMISSION_MODULE_LABELS[moduleCode] || humanizePermissionCode(moduleCode);
  const actionLabel =
    normalized === '*.*'
      ? 'Acceso completo'
      : actionCode === '*'
        ? 'Todas las acciones'
        : PERMISSION_ACTION_LABELS[actionCode] || humanizePermissionCode(actionCode);

  return { moduleCode, moduleLabel, actionLabel };
}

function groupPermissions(permissionCodes = []) {
  const groups = new Map();

  for (const permissionCode of new Set(Array.isArray(permissionCodes) ? permissionCodes : [])) {
    const permission = getPermissionGroup(permissionCode);
    if (!permission) continue;

    if (!groups.has(permission.moduleCode)) {
      groups.set(permission.moduleCode, {
        moduleCode: permission.moduleCode,
        moduleLabel: permission.moduleLabel,
        actions: new Map(),
      });
    }

    groups.get(permission.moduleCode).actions.set(String(permissionCode), permission.actionLabel);
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      actions: [...group.actions.entries()]
        .map(([code, label]) => ({ code, label }))
        .sort((left, right) => left.label.localeCompare(right.label, 'es')),
    }))
    .sort((left, right) => left.moduleLabel.localeCompare(right.moduleLabel, 'es'));
}

function ProfilePage() {
  const { loggedUserName, roleName, logout, username, permissions } = useAuth();
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const permissionGroups = groupPermissions(permissions);

  const roleLabel = roleName || 'Usuario';

  const initials = loggedUserName
    ? loggedUserName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
    : '?';

  return (
    <div className="max-w-2xl px-4 py-8 mx-auto">
      {/* Tarjeta principal */}
      <div className="p-6 bg-white shadow-md rounded-2xl">
        {/* Encabezado */}
        <div className="flex items-center gap-4 mb-6">
          <div className="flex items-center justify-center text-xl font-bold text-blue-700 border border-blue-100 rounded-full w-14 h-14 bg-blue-50">
            {initials}
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-semibold text-gray-800">
              <User className="w-5 h-5 text-blue-600" />
              Mi perfil
            </h2>
            <p className="text-sm text-gray-500">Información de tu cuenta en SARIA - AAUD.</p>
          </div>
        </div>

        {/* Info de usuario */}
        <div className="grid gap-4 mb-6 md:grid-cols-2">
          <div className="p-3 border rounded-xl bg-gray-50">
            <p className="text-xs font-medium text-gray-500 uppercase">Nombre completo</p>
            <p className="mt-1 text-sm font-semibold text-gray-800">{loggedUserName}</p>
          </div>

          <div className="p-3 border rounded-xl bg-gray-50">
            <p className="text-xs font-medium text-gray-500 uppercase">Usuario</p>
            <p className="mt-1 text-sm font-semibold text-gray-800">{username || '—'}</p>
          </div>

          <div className="p-3 border rounded-xl bg-gray-50">
            <p className="text-xs font-medium text-gray-500 uppercase">Rol</p>
            <div className="inline-flex items-center gap-2 mt-1">
              <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-blue-700 rounded-full bg-blue-50">
                <Shield className="w-3 h-3" />
                {roleLabel}
              </span>
            </div>
          </div>
        </div>

        <section
          className="pt-5 mt-2 border-t border-gray-200"
          aria-labelledby="my-permissions-heading"
        >
          <div className="flex items-start gap-3 mb-4">
            <ShieldCheck className="w-5 h-5 mt-0.5 text-blue-600" aria-hidden="true" />
            <div>
              <h3 id="my-permissions-heading" className="text-base font-semibold text-gray-800">
                Mis permisos
              </h3>
              <p className="mt-1 text-sm text-gray-500">
                Módulos y acciones habilitados para tu cuenta.
              </p>
            </div>
          </div>

          {permissionGroups.length === 0 ? (
            <p className="p-4 text-sm text-gray-600 border rounded-xl bg-gray-50">
              No hay permisos asignados para mostrar.
            </p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {permissionGroups.map((group) => (
                <section
                  key={group.moduleCode}
                  className="p-4 border border-gray-200 rounded-xl bg-gray-50"
                  aria-label={group.moduleLabel}
                >
                  <h4 className="mb-3 text-sm font-semibold text-gray-800">{group.moduleLabel}</h4>
                  <ul className="space-y-2">
                    {group.actions.map((action) => (
                      <li
                        key={action.code}
                        className="flex items-start gap-2 text-sm text-gray-700"
                      >
                        <Check
                          className="w-4 h-4 mt-0.5 text-emerald-600 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{action.label}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </section>

        {/* Sección cambio de contraseña */}
        <div className="pt-4 mt-2 border-t border-gray-200">
          <button
            type="button"
            onClick={() => setShowPasswordForm((prev) => !prev)}
            className="flex items-center justify-between w-full px-3 py-2 text-sm font-medium text-left text-blue-700 transition-colors rounded-lg hover:bg-blue-50"
          >
            <span className="flex items-center gap-2">
              <KeyRound className="w-4 h-4" />
              Cambiar contraseña
            </span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${
                showPasswordForm ? 'rotate-180' : 'rotate-0'
              }`}
            />
          </button>

          {showPasswordForm && (
            <div className="mt-3 animate-fadeIn">
              <ChangePasswordForm onLogout={logout} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;
