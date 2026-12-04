import { ChevronDown, ChevronRight } from 'lucide-react';
import { getModuleLabel } from './permissionsModel';

export default function PermissionModuleList({
  groups,
  expandedModules,
  onToggleModule,
  renderPermission,
}) {
  return (
    <div className="space-y-3">
      {groups.map((group) => (
        <article key={group.module} className="rounded-lg border bg-gray-50 p-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleModule(group.module)}
              className="flex flex-1 items-center gap-2 text-left text-sm font-semibold text-gray-800"
            >
              {expandedModules.has(group.module) ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
              {getModuleLabel(group.module)}
              <span className="text-xs font-normal text-gray-500">
                ({group.permissions.length})
              </span>
            </button>
          </div>

          {expandedModules.has(group.module) && (
            <div className="mt-3 space-y-2">
              {group.permissions.map((permission) => renderPermission(permission, group))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
