const MODULE_LABELS = {
  'admin.panel': 'Panel de Administración',
  incidents: 'Incidencias',
  inventory: 'Inventario',
  inventory_assets: 'Bienes patrimoniales',
  inventory_classification_rules: 'Reglas de clasificación',
  inventory_transfers: 'Traslados',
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
  warehouse_items: 'Insumos de almacén',
  warehouse_stock: 'Existencias de almacén',
  warehouse_movements: 'Movimientos de almacén',
  notification_settings: 'Notificaciones',
};

const PERMISSION_LABEL_OVERRIDES = {
  'admin.panel.read': {
    label: 'Ver',
    description: 'Permite acceder al Panel de Administración.',
  },
};

const ACTION_DETAILS = {
  read: ['Ver', 'Permite consultar registros del módulo.'],
  create: ['Crear', 'Permite registrar nuevos elementos.'],
  update: ['Editar completamente', 'Permite modificar todos los campos disponibles.'],
  delete: ['Eliminar', 'Permite eliminar registros.'],
  update_password: ['Cambiar contraseñas', 'Permite actualizar contraseñas de usuarios.'],
  assign: ['Asignar permisos', 'Permite cambiar permisos de roles y usuarios.'],
  update_location: ['Editar ubicación', 'Permite cambiar únicamente la ubicación del equipo.'],
  update_department: [
    'Editar departamento',
    'Permite cambiar únicamente el departamento del equipo.',
  ],
  update_assignee: [
    'Editar usuario asignado',
    'Permite cambiar únicamente el usuario responsable del equipo.',
  ],
};

export const LIMITED_INVENTORY_PERMISSIONS = [
  'inventory.update_location',
  'inventory.update_department',
  'inventory.update_assignee',
];

export function getErrorMessage(error) {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    'Error inesperado'
  );
}

export function normalizeCode(code) {
  return String(code || '')
    .trim()
    .toLowerCase();
}

export function setFromList(list = []) {
  return new Set(list.map((item) => normalizeCode(item)).filter(Boolean));
}

function formatLabel(value) {
  return String(value || '')
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export function getModuleLabel(moduleName) {
  return MODULE_LABELS[moduleName] || formatLabel(moduleName);
}

function compareSpanishLabels(left, right) {
  return left.localeCompare(right, 'es', { sensitivity: 'base' });
}

function getActionDetail(actionName, moduleName) {
  if (moduleName === 'incidents' && actionName === 'assign') {
    return ['Asignar técnico', 'Permite asignar o reasignar incidencias a técnicos.'];
  }

  return (
    ACTION_DETAILS[actionName] || [
      formatLabel(actionName),
      'Controla esta acción dentro del módulo.',
    ]
  );
}

export function getPermissionLabels(moduleName, actionName) {
  const [defaultLabel, defaultDescription] = getActionDetail(actionName, moduleName);
  const override = PERMISSION_LABEL_OVERRIDES[normalizeCode(`${moduleName}.${actionName}`)];

  return {
    label: override?.label || defaultLabel,
    description: override?.description || defaultDescription,
  };
}

export function toSortedArray(setValue) {
  return [...setValue].sort((a, b) => a.localeCompare(b));
}

export function buildUserPermissionPayload(grants, denies) {
  return {
    grants: toSortedArray(grants),
    denies: toSortedArray(denies),
  };
}

export function buildLimitedInventoryPreset(grants, denies) {
  const nextGrants = new Set(grants);
  LIMITED_INVENTORY_PERMISSIONS.forEach((code) => nextGrants.add(code));
  nextGrants.delete('inventory.update');

  const nextDenies = new Set(denies);
  LIMITED_INVENTORY_PERMISSIONS.forEach((code) => nextDenies.delete(code));
  nextDenies.add('inventory.update');

  return buildUserPermissionPayload(nextGrants, nextDenies);
}

export function isAdministratorRoleName(name) {
  const normalized = String(name || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  return normalized === 'administrador' || normalized === 'admin';
}

export function groupPermissions(permissionsCatalog, permissionSearch) {
  const groups = new Map();

  permissionsCatalog.forEach((permission) => {
    const key = permission.module;
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(permission);
  });

  const term = permissionSearch.trim().toLowerCase();
  return [...groups.entries()]
    .map(([module, permissions]) => ({
      module,
      permissions: [...permissions]
        .filter((permission) => {
          if (!term) return true;
          const { label, description } = getPermissionLabels(module, permission.action);
          const haystack =
            `${module} ${getModuleLabel(module)} ${permission.action} ${label} ${description}`.toLowerCase();
          return haystack.includes(term);
        })
        .sort((a, b) =>
          compareSpanishLabels(
            getPermissionLabels(module, a.action).label,
            getPermissionLabels(module, b.action).label
          )
        ),
    }))
    .filter((group) => group.permissions.length)
    .sort((a, b) => compareSpanishLabels(getModuleLabel(a.module), getModuleLabel(b.module)));
}

export function getEffectivePermissionSet(rolePermissions, grants, denies) {
  const effective = new Set(rolePermissions);
  grants.forEach((code) => effective.add(code));
  denies.forEach((code) => effective.delete(code));
  return effective;
}

function splitPermissionCode(code) {
  const separatorIndex = code.lastIndexOf('.');
  if (separatorIndex <= 0 || separatorIndex === code.length - 1) return null;

  return [code.slice(0, separatorIndex), code.slice(separatorIndex + 1)];
}

function permissionPatternMatches(pattern, permissionCode) {
  if (pattern === '*.*') return true;

  const [patternModule, patternAction] = splitPermissionCode(pattern) || [];
  const [permissionModule, permissionAction] = splitPermissionCode(permissionCode) || [];
  if (!patternModule || !patternAction || !permissionModule || !permissionAction) return false;

  return (
    (patternModule === '*' || patternModule === permissionModule) &&
    (patternAction === '*' || patternAction === permissionAction)
  );
}

export function expandPermissionCodesForCatalog(codes, permissionsCatalog) {
  const patterns = [...codes].map(normalizeCode).filter(Boolean);
  const expanded = new Set();

  permissionsCatalog.forEach((permission) => {
    const code = normalizeCode(permission.code || `${permission.module}.${permission.action}`);
    if (patterns.some((pattern) => permissionPatternMatches(pattern, code))) {
      expanded.add(code);
    }
  });

  return expanded;
}

export function getEffectivePermissionDisplaySet(rolePermissions, grants, denies, permissionsCatalog) {
  const effectiveCodes = getEffectivePermissionSet(
    new Set([...rolePermissions].map(normalizeCode).filter(Boolean)),
    new Set([...grants].map(normalizeCode).filter(Boolean)),
    new Set([...denies].map(normalizeCode).filter(Boolean))
  );

  return expandPermissionCodesForCatalog(effectiveCodes, permissionsCatalog);
}

export function getUserOverrideValue(code, grants, denies) {
  if (denies.has(code)) return 'deny';
  if (grants.has(code)) return 'allow';
  return 'inherit';
}

export function filterPermissionUsers(users, userSearch) {
  const term = userSearch.trim().toLowerCase();
  if (!term) return users;

  return users.filter((user) => {
    const fullName = String(user.nombre_completo || '').toLowerCase();
    const username = String(user.username || '').toLowerCase();
    const email = String(user.email || '').toLowerCase();
    return fullName.includes(term) || username.includes(term) || email.includes(term);
  });
}
