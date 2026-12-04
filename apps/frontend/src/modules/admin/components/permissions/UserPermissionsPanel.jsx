import { MapPinned, RotateCcw, Search } from 'lucide-react';
import {
  getPermissionLabels,
  getUserOverrideValue,
  normalizeCode,
} from './permissionsModel';
import PermissionModuleList from './PermissionModuleList';

export default function UserPermissionsPanel({ state, handlers }) {
  const {
    filteredUsers,
    userSearch,
    selectedUserId,
    selectedUserMeta,
    loggedUserId,
    isProtected,
    saving,
    loadingUser,
    permissionSearch,
    userRolePermissionDisplaySet,
    userGrantSet,
    userDenySet,
    liveUserEffectiveSet,
    groupedPermissions,
    expandedModules,
  } = state;
  const {
    onUserSearchChange,
    onUserChange,
    onApplyPreset,
    onClearOverrides,
    onSave,
    onPermissionSearchChange,
    onToggleModule,
    onOverrideChange,
  } = handlers;

  return (
    <div className="space-y-4">
      <div className="rounded-lg border p-4">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="user-search" className="mb-1 block text-sm font-medium text-gray-700">
              Buscar usuario
            </label>
            <input
              type="text"
              id="user-search"
              value={userSearch}
              onChange={(event) => onUserSearchChange(event.target.value)}
              placeholder="Nombre, usuario o correo"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="user-select" className="mb-1 block text-sm font-medium text-gray-700">
              Usuario
            </label>
            <select
              id="user-select"
              value={
                filteredUsers.some((user) => Number(user.id) === Number(selectedUserId))
                  ? selectedUserId
                  : ''
              }
              onChange={(event) => onUserChange(Number(event.target.value))}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              {!filteredUsers.length && <option value="">No se encontraron usuarios</option>}
              {filteredUsers.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.nombre_completo || user.username} ({user.username})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-gray-600">
          <span>
            Usuario:{' '}
            <strong>
              {selectedUserMeta?.nombre_completo || selectedUserMeta?.username || 'N/D'}
            </strong>
          </span>
          <span>
            Rol: <strong>{selectedUserMeta?.role?.name || 'N/D'}</strong>
          </span>
          {Number(selectedUserId) === Number(loggedUserId) && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-700">
              Editando tu propio usuario
            </span>
          )}
        </div>

        {isProtected && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
            El usuario Administrador está protegido y no admite permisos personalizados.
          </div>
        )}

        <div className="mt-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onApplyPreset}
              disabled={saving || loadingUser || !selectedUserId || isProtected}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <MapPinned className="h-4 w-4" />
              Permitir solo reasignar el inventario
            </button>

            <button
              type="button"
              onClick={onClearOverrides}
              disabled={loadingUser || !selectedUserId || isProtected}
              className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RotateCcw className="h-4 w-4" />
              Restablecer a permisos del rol
            </button>

            <button
              type="button"
              onClick={onSave}
              disabled={saving || loadingUser || !selectedUserId || isProtected}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? 'Guardando...' : 'Guardar permisos del usuario'}
            </button>
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Este botón guarda inmediatamente la configuración y deniega la edición completa.
          </p>
        </div>
      </div>

      <div className="rounded-lg border p-4">
        <div className="mb-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-gray-100 px-3 py-1 text-gray-700">
            Heredado del rol: {userRolePermissionDisplaySet.size}
          </span>
          <span className="rounded-full bg-green-100 px-3 py-1 text-green-700">
            Overrides permitir: {userGrantSet.size}
          </span>
          <span className="rounded-full bg-red-100 px-3 py-1 text-red-700">
            Overrides denegar: {userDenySet.size}
          </span>
          <span className="rounded-full bg-blue-100 px-3 py-1 text-blue-700">
            Permisos efectivos: {liveUserEffectiveSet.size}
          </span>
        </div>

        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <label className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              value={permissionSearch}
              onChange={(event) => onPermissionSearchChange(event.target.value)}
              placeholder="Buscar permiso, módulo o acción"
              className="w-full rounded-lg border py-2 pl-9 pr-3 text-sm"
            />
          </label>
        </div>

        <PermissionModuleList
          groups={groupedPermissions}
          expandedModules={expandedModules}
          onToggleModule={onToggleModule}
          renderPermission={(permission, group) => {
            const code = normalizeCode(permission.code);
            const roleHasPermission = userRolePermissionDisplaySet.has(code);
            const effectiveHasPermission = liveUserEffectiveSet.has(code);
            const { label, description } = getPermissionLabels(group.module, permission.action);
            const overrideValue = getUserOverrideValue(code, userGrantSet, userDenySet);

            return (
              <div
                key={code}
                className="grid grid-cols-1 gap-2 rounded-md bg-white px-3 py-2 text-sm md:grid-cols-[1.4fr_0.9fr_1fr_0.9fr] md:items-center"
              >
                <div>
                  <div className="font-medium">{label}</div>
                  <div className="text-xs text-gray-500">{description}</div>
                </div>

                <div>
                  <span
                    className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                      roleHasPermission
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    Rol: {roleHasPermission ? 'Sí' : 'No'}
                  </span>
                </div>

                <div>
                  <select
                    value={overrideValue}
                    onChange={(event) => onOverrideChange(code, event.target.value)}
                    className="w-full rounded-md border px-2 py-1 text-xs"
                  >
                    <option value="inherit">Heredar</option>
                    <option value="allow">Permitir</option>
                    <option value="deny">Denegar</option>
                  </select>
                </div>

                <div>
                  <span
                    className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                      effectiveHasPermission
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    Efectivo: {effectiveHasPermission ? 'Sí' : 'No'}
                  </span>
                </div>
              </div>
            );
          }}
        />
      </div>
    </div>
  );
}
