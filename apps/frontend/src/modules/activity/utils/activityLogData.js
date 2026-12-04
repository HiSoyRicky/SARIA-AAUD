import { formatDateTime } from '../../../shared/utils/formatDate';

export const PAGE_SIZE = 25;

export const ENTITY_OPTIONS = [
  { value: '', label: 'Todas las entidades' },
  { value: 'BD_INCIDENTS', label: 'Incidencias' },
  { value: 'BD_INVENTORY', label: 'Inventario' },
  { value: 'TONER_MOVEMENTS', label: 'Movimientos de tóner' },
  { value: 'TONERS', label: 'Tóners' },
  { value: 'TONER_STOCK', label: 'Stock de tóner' },
  { value: 'USERS', label: 'Usuarios' },
  { value: 'DEPARTMENTS', label: 'Departamentos' },
  { value: 'MODELS', label: 'Modelos' },
  { value: 'BRANDS', label: 'Marcas' },
  { value: 'CATEGORIES', label: 'Categorías' },
  { value: 'DEVICES', label: 'Tipos de equipo' },
  { value: 'STATUS', label: 'Estados' },
  { value: 'UBICATIONS', label: 'Ubicaciones' },
  { value: 'ROLES', label: 'Roles' },
  { value: 'PERMISSIONS', label: 'Permisos' },
  { value: 'ROLE_PERMISSIONS', label: 'Permisos de rol' },
  { value: 'USER_PERMISSIONS', label: 'Permisos de usuario' },
  { value: 'INVENTORY_TRANSFER_REQUESTS', label: 'Solicitudes de traslado' },
  { value: 'INVENTORY_DEVICES', label: 'Datos tecnológicos del inventario' },
  { value: 'INVENTORY_ASSET_TYPES', label: 'Tipos generales de activo' },
  { value: 'INVENTORY_ASSET_EXTENSIONS', label: 'Extensiones de activo' },
  { value: 'INVENTORY_ASSET_CLASSIFICATIONS', label: 'Clasificaciones patrimoniales' },
  { value: 'INVENTORY_ASSET_CLASSIFICATION_MAPPINGS', label: 'Conversiones de clasificación' },
  { value: 'INVENTORY_ASSET_CLASSIFICATION_RULES', label: 'Reglas de clasificación patrimonial' },
  { value: 'CREATION_REQUESTS', label: 'Solicitudes de creación' },
  { value: 'WAREHOUSEITEM', label: 'Artículos de almacén' },
  { value: 'WAREHOUSESTOCK', label: 'Existencias de almacén' },
  { value: 'WAREHOUSEMOVEMENT', label: 'Movimientos de almacén' },
  { value: 'INVENTORY_ITEMS', label: 'Activos' },
  { value: 'INVENTORY_ITEM_DEVICES', label: 'Datos técnicos de activos' },
  { value: 'INVENTORY_ITEM_VEHICLES', label: 'Datos de vehículos' },
  { value: 'INVENTORY_ITEM_PROPERTIES', label: 'Datos de propiedades' },
  { value: 'INVENTORY_ITEM_REAL_ESTATE', label: 'Datos de terrenos' },
  { value: 'INVENTORY_VEHICLE_CATALOG', label: 'Catálogo de vehículos' },
  { value: 'INVENTORY_CONDITIONS', label: 'Condiciones de activos' },
  { value: 'INVENTORY_ADMINISTRATIVE_AREAS', label: 'Áreas administradoras' },
  { value: 'INVENTORY_PRODUCT_CATALOG', label: 'Catálogo de bienes' },
  { value: 'INVENTORY_PRODUCT_SYNONYMS', label: 'Sinónimos de bienes' },
  { value: 'INCIDENT_NOTIFICATION_RECIPIENTS', label: 'Destinatarios de notificaciones' },
];

export const ACTION_OPTIONS = [
  { value: '', label: 'Todas las acciones' },
  { value: 'CREATE', label: 'Creaciones' },
  { value: 'UPDATE', label: 'Actualizaciones' },
  { value: 'DELETE', label: 'Eliminaciones' },
  { value: 'ASSIGN', label: 'Asignaciones' },
  { value: 'STATUS_CHANGE', label: 'Cambios de estado' },
  { value: 'LOGIN', label: 'Inicios de sesión' },
  { value: 'LOGOUT', label: 'Cierres de sesión' },
];

export const ACTION_CONFIG = {
  CREATE: {
    label: 'Crear',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: '+',
  },
  UPDATE: {
    label: 'Actualizar',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: '↻',
  },
  DELETE: {
    label: 'Eliminar',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: '×',
  },
  ASSIGN: {
    label: 'Asignar',
    className: 'bg-violet-50 text-violet-700 border-violet-200',
    icon: '→',
  },
  STATUS_CHANGE: {
    label: 'Estado',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: '●',
  },
  LOGIN: {
    label: 'Inicio sesión',
    className: 'bg-sky-50 text-sky-700 border-sky-200',
    icon: '↪',
  },
  LOGOUT: {
    label: 'Cierre sesión',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
    icon: '↩',
  },
};

export const ENTITY_LABELS = {
  BD_INCIDENTS: 'Incidencias',
  BD_INVENTORY: 'Inventario',
  TONER_MOVEMENTS: 'Movimientos de tóner',
  TONERS: 'Tóners',
  TONER_STOCK: 'Stock de tóner',
  USERS: 'Usuarios',
  DEPARTMENTS: 'Departamentos',
  MODELS: 'Modelos',
  BRANDS: 'Marcas',
  CATEGORIES: 'Categorías',
  DEVICES: 'Tipos de equipo',
  STATUS: 'Estados',
  UBICATIONS: 'Ubicaciones',
  ROLES: 'Roles',
  PERMISSIONS: 'Permisos',
  ROLE_PERMISSIONS: 'Permisos de rol',
  USER_PERMISSIONS: 'Permisos de usuario',
  INVENTORY_TRANSFER_REQUESTS: 'Solicitudes de traslado',
  bd_incidents: 'Incidencias',
  bd_inventory: 'Inventario',
  toner_movements: 'Movimientos de tóner',
  toners: 'Tóners',
  toner_stock: 'Stock de tóner',
  users: 'Usuarios',
  departments: 'Departamentos',
  models: 'Modelos',
  brands: 'Marcas',
  categories: 'Categorías',
  devices: 'Tipos de equipo',
  status: 'Estados',
  ubications: 'Ubicaciones',
  roles: 'Roles',
  permissions: 'Permisos',
  role_permissions: 'Permisos de rol',
  user_permissions: 'Permisos de usuario',
  inventory_transfer_requests: 'Solicitudes de traslado',
};

export const DEFAULT_FILTERS = {
  entityType: '',
  action: '',
  userName: '',
  from: '',
  to: '',
};

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

export function formatDate(value) {
  if (!value) return '-';

  return formatDateTime(value, '-');
}

export function formatValue(value) {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return '[objeto]';
    }
  }

  return String(value);
}

export function getEntityLabel(entityType, entityLabel) {
  if (entityLabel) return entityLabel;

  return ENTITY_LABELS[entityType] || ENTITY_OPTIONS.find((option) => option.value === entityType)?.label || entityType || '—';
}

export function getActionConfig(action) {
  return (
    ACTION_CONFIG[action] || {
      label: action || 'Desconocida',
      className: 'bg-slate-100 text-slate-600 border-slate-200',
      icon: '•',
    }
  );
}

export function normalizeLogs(response) {
  return Array.isArray(response?.data) ? response.data : [];
}

export function getTotal(response) {
  return Number(response?.total) || 0;
}

export function getTotalPages(response) {
  return Math.max(Number(response?.totalPages) || 1, 1);
}

export function buildQueryParams(filters, page) {
  const params = {
    page,
    limit: PAGE_SIZE,
  };

  if (filters.entityType) params.entityType = filters.entityType;
  if (filters.action) params.action = filters.action;
  if (filters.userName) params.userName = filters.userName.trim();
  if (filters.from) params.from = filters.from;
  if (filters.to) params.to = filters.to;

  return params;
}

export function formatNumber(value) {
  if (value === null || value === undefined) return '—';

  return new Intl.NumberFormat('es-PA').format(Number(value) || 0);
}

export function getDiff(log) {
  if (Array.isArray(log?.diff)) {
    return log.diff;
  }

  return [];
}

// ─────────────────────────────────────────────────────────────────────────────
// Icons
// ─────────────────────────────────────────────────────────────────────────────
