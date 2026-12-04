import { prisma } from '../../config/prisma.js';
import { PERMISSION_ACTION_LABELS, PERMISSION_MODULE_LABELS } from './activity.resolver.constants.js';

const CACHE_TTL = 60_000; // 1 minuto

export function createResolutionTableLoader(loadTables, { ttlMs = CACHE_TTL, now = Date.now } = {}) {
  let cachedTables;
  let cachedAt = 0;
  let hasCachedTables = false;
  let pending = null;

  return function getCachedResolutionTables() {
    if (hasCachedTables && now() - cachedAt < ttlMs) {
      return Promise.resolve(cachedTables);
    }

    if (pending) return pending;

    const next = Promise.resolve()
      .then(loadTables)
      .then((tables) => {
        cachedTables = tables;
        cachedAt = now();
        hasCachedTables = true;
        return tables;
      });

    pending = next;
    const clearPending = () => {
      if (pending === next) pending = null;
    };
    next.then(clearPending, clearPending);

    return next;
  };
}

async function loadResolutionTables() {

  const [
    statuses,
    departments,
    ubications,
    users,
    categories,
    devices,
    brands,
    models,
    roles,
    permissions,
    inventories,
    toners,
    incidents,
    classifications,
    assetTypes,
    extensions,
    administrativeAreas,
    conditions,
    classificationRules,
    vehicleCatalog,
  ] = await Promise.all([
    prisma.status.findMany({ select: { id: true, name: true } }),
    prisma.departments.findMany({ select: { id: true, name: true } }),
    prisma.ubications.findMany({ select: { id: true, name: true } }),
    prisma.users.findMany({ select: { id: true, nombre_completo: true } }),
    prisma.categories.findMany({ select: { id: true, name: true } }),
    prisma.devices.findMany({ select: { id: true, name: true } }),
    prisma.brands.findMany({ select: { id: true, name: true } }),
    prisma.models.findMany({ select: { id: true, name: true } }),
    prisma.roles.findMany({ select: { id: true, name: true } }),
    prisma.permissions.findMany({ select: { id: true, module: true, action: true } }),
    prisma.bd_inventory.findMany({
      select: {
        id: true,
        tag: true,
        serie: true,
        user: true,
        description: true,
        asset_classification_rule: {
          include: {
            classification: { select: { code_new: true, description: true } },
            asset_type: { select: { code: true, name: true } },
            extension: { select: { code: true, name: true } },
          },
        },
        id_device: true,
        id_brand: true,
        id_model: true,
        inventory_devices: {
          select: {
            id_device: true,
            id_brand: true,
            id_model: true,
            device: { select: { name: true } },
            brand: { select: { name: true } },
            model: { select: { name: true } },
          },
        },
      },
    }),
    prisma.toners.findMany({
      select: {
        id: true,
        color: true,
        toner_model: true,
        models: { select: { name: true } },
      },
    }),
    prisma.bd_incidents.findMany({
      select: {
        id: true,
        ticket_number: true,
        reporter_name: true,
        description: true,
      },
    }),
    prisma.inventory_asset_classifications.findMany({ select: { id: true, code_new: true, description: true } }),
    prisma.inventory_asset_types.findMany({ select: { id: true, name: true } }),
    prisma.inventory_asset_extensions.findMany({ select: { id: true, name: true } }),
    prisma.inventory_administrative_areas.findMany({ select: { id: true, name: true } }),
    prisma.inventory_conditions.findMany({ select: { id: true, name: true } }),
    prisma.inventory_asset_classification_rules.findMany({ select: { id: true, classification: { select: { code_new: true, description: true } }, device: { select: { name: true } } } }),
    prisma.inventory_vehicle_catalog.findMany({ select: { id: true, model_year: true, vehicle_type: true, brand: { select: { name: true } }, model: { select: { name: true } } } }),
  ]);

  return buildResolutionTables({
    statuses,
    departments,
    ubications,
    users,
    categories,
    devices,
    brands,
    models,
    roles,
    permissions,
    inventories,
    toners,
    incidents,
    classifications,
    assetTypes,
    extensions,
    administrativeAreas,
    conditions,
    classificationRules,
    vehicleCatalog,
  });
}

const getCachedResolutionTables = createResolutionTableLoader(loadResolutionTables);

export function getResolutionTables() {
  return getCachedResolutionTables();
}


export function buildResolutionTables({
  statuses,
  departments,
  ubications,
  users,
  categories,
  devices,
  brands,
  models,
  roles,
  permissions,
  inventories,
  toners,
  incidents,
  classifications,
  assetTypes,
  extensions,
  administrativeAreas,
  conditions,
  classificationRules,
  vehicleCatalog,
}) {
  const usersById = Object.fromEntries(users.map((r) => [r.id, r.nombre_completo]));
  const rolesById = Object.fromEntries(roles.map((r) => [r.id, r.name]));
  const modelsById = Object.fromEntries(models.map((r) => [r.id, r.name]));
  const brandsById = Object.fromEntries(brands.map((r) => [r.id, r.name]));
  const devicesById = Object.fromEntries(devices.map((r) => [r.id, r.name]));
  const permissionsById = Object.fromEntries(
    permissions.map((r) => [
      r.id,
      `${PERMISSION_MODULE_LABELS[r.module] || r.module} / ${
        PERMISSION_ACTION_LABELS[r.action] || r.action
      }`,
    ])
  );
  const inventoryById = Object.fromEntries(
    inventories.map((r) => [
      r.id,
      [
        r.tag,
        r.description,
        r.serie && `Serie ${r.serie}`,
        r.user && `Asignado a ${r.user}`,
        r.asset_classification_rule?.classification?.description,
        r.asset_classification_rule?.asset_type?.name,
        r.inventory_devices?.device?.name || devicesById[r.id_device],
        r.inventory_devices?.brand?.name || brandsById[r.id_brand],
        r.inventory_devices?.model?.name || modelsById[r.id_model],
      ]
        .filter(Boolean)
        .join(' · '),
    ])
  );
  const tonersById = Object.fromEntries(
    toners.map((r) => [
      r.id,
      [r.toner_model || 'Tóner', r.color, r.models?.name && `para ${r.models.name}`]
        .filter(Boolean)
        .join(' · '),
    ])
  );
  const incidentsById = Object.fromEntries(
    incidents.map((r) => [
      r.id,
      [r.ticket_number && `Ticket #${r.ticket_number}`, r.reporter_name, r.description]
        .filter(Boolean)
        .join(' · '),
    ])
  );

  return {
    id_status: Object.fromEntries(statuses.map((r) => [r.id, r.name])),
    id_department: Object.fromEntries(departments.map((r) => [r.id, r.name])),
    department_id: Object.fromEntries(departments.map((r) => [r.id, r.name])),
    id_ubication: Object.fromEntries(ubications.map((r) => [r.id, r.name])),
    ubication_id: Object.fromEntries(ubications.map((r) => [r.id, r.name])),
    id_user: usersById,
    id_technician: usersById,
    id_category: Object.fromEntries(categories.map((r) => [r.id, r.name])),
    id_device: devicesById,
    device_id: devicesById,
    classification_id: Object.fromEntries(classifications.map((r) => [r.id, `${r.code_new} · ${r.description}`])),
    asset_type_id: Object.fromEntries(assetTypes.map((r) => [r.id, r.name])),
    extension_id: Object.fromEntries(extensions.map((r) => [r.id, r.name])),
    administrative_area_id: Object.fromEntries(administrativeAreas.map((r) => [r.id, r.name])),
    id_administrative_area: Object.fromEntries(administrativeAreas.map((r) => [r.id, r.name])),
    id_condition: Object.fromEntries(conditions.map((r) => [r.id, r.name])),
    asset_classification_rule_id: Object.fromEntries(classificationRules.map((r) => [r.id, [r.device?.name, r.classification.code_new, r.classification.description].filter(Boolean).join(' · ')])),
    vehicle_catalog_id: Object.fromEntries(vehicleCatalog.map((r) => [r.id, [r.brand.name, r.model.name, r.model_year, r.vehicle_type].filter(Boolean).join(' · ')])),
    id_brand: brandsById,
    id_model: modelsById,
    id_printer_model: modelsById,
    id_role: rolesById,
    id_rol: rolesById,
    requester_id: usersById,
    approver_id: usersById,
    created_by: usersById,
    updated_by: usersById,
    document_uploaded_by: usersById,
    id_permission: permissionsById,
    id_inventory: inventoryById,
    id_toner: tonersById,
    id_incident: incidentsById,
    record: {
      BD_INVENTORY: inventoryById,
      bd_inventory: inventoryById,
      INVENTORY_DEVICES: inventoryById,
      inventory_devices: inventoryById,
      BD_INCIDENTS: incidentsById,
      bd_incidents: incidentsById,
      TONERS: tonersById,
      toners: tonersById,
      TONER_MOVEMENTS: null,
      toner_movements: null,
      USERS: usersById,
      users: usersById,
      ROLES: rolesById,
      roles: rolesById,
      PERMISSIONS: permissionsById,
      permissions: permissionsById,
    },
  };
}
