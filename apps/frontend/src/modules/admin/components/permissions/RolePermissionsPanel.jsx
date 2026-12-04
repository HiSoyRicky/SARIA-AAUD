import { Search, ShieldCheck } from 'lucide-react';
import { getPermissionLabels, normalizeCode } from './permissionsModel';
import PermissionModuleList from './PermissionModuleList';

export default function RolePermissionsPanel({ state, handlers }) {
  const {
    roles,
    selectedRoleId,
    selectedRoleName,
    loadingRole,
    saving,
    isProtected,
    permissionSearch,
    groupedPermissions,
    expandedModules,
    rolePermissionDisplaySet,
  } = state;
  const { onRoleChange, onSave, onSearchChange, onToggleModule, onTogglePermission } = handlers;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-lg border p-4">
        <div className="min-w-0 flex-1 sm:min-w-[260px]">
          <label htmlFor="roleSelect" className="mb-1 block text-sm font-medium text-gray-700">
            Rol
          </label>

          <select
            id="roleSelect"
            value={selectedRoleId || ''}
            onChange={(event) => onRoleChange(Number(event.target.value))}
            className="w-full rounded-lg border px-3 py-2 text-sm"
          >
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onSave}
          disabled={saving || loadingRole || !selectedRoleId || isProtected}
          title={
            isProtected
              ? 'El rol Administrador siempre conserva todos los permisos'
              : undefined
          }
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {saving ? 'Guardando...' : 'Guardar permisos del rol'}
        </button>
      </div>

      <div className="rounded-lg border p-4">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
          <ShieldCheck className="h-4 w-4" />
          Rol seleccionado: {selectedRoleName || 'N/D'}
        </div>

        {isProtected && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
            El rol Administrador está protegido: siempre conserva todos los permisos y no puede
            modificarse.
          </div>
        )}

        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <label className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
            <input
              value={permissionSearch}
              onChange={(event) => onSearchChange(event.target.value)}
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
            const checkboxId = `permission-${code}`;
            const checked = rolePermissionDisplaySet.has(code);
            const { label, description } = getPermissionLabels(group.module, permission.action);

            return (
              <div
                key={code}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-md bg-white px-3 py-2 text-sm"
              >
                <label htmlFor={checkboxId} className="flex-1 cursor-pointer">
                  <span className="block font-medium">{label}</span>
                  <span className="block text-xs text-gray-500">{description}</span>
                </label>

                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={checked}
                  disabled={isProtected}
                  onChange={() => onTogglePermission(code)}
                  className="h-4 w-4"
                />
              </div>
            );
          }}
        />
      </div>
    </div>
  );
}
