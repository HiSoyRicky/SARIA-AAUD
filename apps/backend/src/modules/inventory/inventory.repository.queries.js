import { prisma } from '../../config/prisma.js';
import { TECHNOLOGY_SCOPE_WHERE } from './constants/inventory.constants.js';

export const includeRelations = {
  asset_classification_rule: {
    include: {
      device: { select: { id: true, name: true } },
      classification: true,
      asset_type: true,
      extension: true,
      administrative_area: { select: { id: true, name: true } },
    },
  },
  device_details: {
    include: {
      device: { select: { id: true, name: true } },
      brand: { select: { id: true, name: true } },
      model: { select: { id: true, name: true } },
    },
  },
  asset_type: true,
  extension: true,
  vehicle_details: true,
  property_details: true,
  real_estate_details: true,
  departments: { select: { id: true, name: true } },
  ubications: { select: { id: true, name: true } },
  status: { select: { id: true, name: true } },
  condition: { select: { id: true, name: true } },
  administrative_area: { select: { id: true, name: true } },
};

const inventoryOrderBy = [
  // El marbete siempre define el orden principal. Mantener el id al final
  // hace deterministas las páginas cuando todos los datos visibles coinciden.
  { tag: 'asc' },
  { asset_type: { name: 'asc' } },
  { asset_classification_rule: { asset_type: { name: 'asc' } } },
  { ubications: { name: 'asc' } },
  { departments: { name: 'asc' } },
  { administrative_area: { name: 'asc' } },
  { user: 'asc' },
  { device_details: { device: { name: 'asc' } } },
  { device_details: { brand: { name: 'asc' } } },
  { device_details: { model: { name: 'asc' } } },
  { device_details: { serie: 'asc' } },
  { description: 'asc' },
  { status: { name: 'asc' } },
  { id: 'asc' },
];

const compareInventoryText = (left, right) =>
  String(left ?? '').localeCompare(String(right ?? ''), 'es', {
    numeric: true,
    sensitivity: 'base',
  });

// El marbete siempre manda. Solo para marbetes repetidos se desempata por
// clasificación, tipo, ubicación y el resto de los datos del inventario.
const compareInventoryRows = (left, right) => {
  const tagComparison = compareInventoryText(left.tag, right.tag);
  if (tagComparison !== 0) return tagComparison;

  const leftHasClassification = Boolean(left.asset_classification_rule?.classification);
  const rightHasClassification = Boolean(right.asset_classification_rule?.classification);
  if (leftHasClassification !== rightHasClassification) return leftHasClassification ? -1 : 1;

  const leftType = left.asset_type?.name || left.asset_classification_rule?.asset_type?.name;
  const rightType = right.asset_type?.name || right.asset_classification_rule?.asset_type?.name;
  const fields = [
    [leftType, rightType],
    [left.ubications?.name, right.ubications?.name],
    [left.departments?.name, right.departments?.name],
    [left.administrative_area?.name, right.administrative_area?.name],
    [left.user, right.user],
    [left.device_details?.device?.name, right.device_details?.device?.name],
    [left.device_details?.brand?.name, right.device_details?.brand?.name],
    [left.device_details?.model?.name, right.device_details?.model?.name],
    [left.device_details?.serie, right.device_details?.serie],
    [left.description, right.description],
    [left.status?.name, right.status?.name],
  ];

  for (const [leftValue, rightValue] of fields) {
    const comparison = compareInventoryText(leftValue, rightValue);
    if (comparison !== 0) return comparison;
  }

  return left.id - right.id;
};

export function sortInventoryRows(rows) {
  return rows.sort(compareInventoryRows);
}

export function getInventoryPage(rows, skip, take) {
  return sortInventoryRows(rows).slice(skip, skip + take);
}

export function collectInventoryAssetTypeIds(rows) {
  return [...new Set(rows
    .map((row) => row.asset_classification_rule?.asset_type_id ?? row.asset_type_id)
    .filter(Number.isInteger))];
}

const TECHNOLOGY_ONLY_CONDITION = TECHNOLOGY_SCOPE_WHERE;

export function buildInventorySearchWhere(search, filters = {}, scope = {}) {
  const relationNameFilter = (relation, value) =>
    value ? { [relation]: { is: { name: { equals: value, mode: 'insensitive' } } } } : null;
  const filterConditions = [
    filters.tag && { tag: { contains: filters.tag, mode: 'insensitive' } },
    filters.serie && { device_details: { is: { serie: { contains: filters.serie, mode: 'insensitive' } } } },
    filters.description && { description: { contains: filters.description, mode: 'insensitive' } },
    filters.user && { user: { contains: filters.user, mode: 'insensitive' } },
    filters.ip && {
      device_details: { is: { ip: { contains: filters.ip, mode: 'insensitive' } } },
    },
    filters.device && {
      device_details: {
        is: { device: { is: { name: { equals: filters.device, mode: 'insensitive' } } } },
      },
    },
    filters.brand && {
      OR: [
        { device_details: { is: { brand: { is: { name: { equals: filters.brand, mode: 'insensitive' } } } } } },
        { vehicle_details: { is: { make: { equals: filters.brand, mode: 'insensitive' } } } },
      ],
    },
    filters.model && {
      OR: [
        { device_details: { is: { model: { is: { name: { equals: filters.model, mode: 'insensitive' } } } } } },
        { vehicle_details: { is: { model: { equals: filters.model, mode: 'insensitive' } } } },
      ],
    },
    relationNameFilter('departments', filters.department),
    relationNameFilter('ubications', filters.ubication),
    relationNameFilter('status', filters.status),
    relationNameFilter('condition', filters.condition),
    relationNameFilter('administrative_area', filters.administrative_area),
    filters.classification && {
      asset_classification_rule: {
        is: {
          classification: {
            is: { description: { equals: filters.classification, mode: 'insensitive' } },
          },
        },
      },
    },
    filters.asset_type && {
      OR: [
        {
          AND: [
            { asset_classification_rule_id: null },
            { asset_type: { is: { name: { equals: filters.asset_type, mode: 'insensitive' } } } },
          ],
        },
        {
          asset_classification_rule: {
            is: { asset_type: { is: { name: { equals: filters.asset_type, mode: 'insensitive' } } } },
          },
        },
        {
          asset_classification_rule: {
            is: { classification: { is: { description: { equals: filters.asset_type, mode: 'insensitive' } } } },
          },
        },
        ...(filters.asset_type === 'Terreno o inmueble' ? [{ real_estate_details: { isNot: null } }] : []),
      ],
    },
    filters.extension && {
      asset_classification_rule: {
        is: { extension: { is: { name: { equals: filters.extension, mode: 'insensitive' } } } },
      },
    },
  ].filter(Boolean);

  const searchConditions = search
    ? {
        OR: [
          { tag: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { user: { contains: search, mode: 'insensitive' } },
          { status: { is: { name: { contains: search, mode: 'insensitive' } } } },
          {
            condition: {
              is: { name: { contains: search, mode: 'insensitive' } },
            },
          },
          {
            asset_classification_rule: {
              is: {
                classification: {
                  is: { code_new: { contains: search, mode: 'insensitive' } },
                },
              },
            },
          },
          {
            asset_classification_rule: {
              is: {
                classification: {
                  is: { description: { contains: search, mode: 'insensitive' } },
                },
              },
            },
          },
          {
            asset_classification_rule: {
              is: {
                asset_type: { is: { name: { contains: search, mode: 'insensitive' } } },
              },
            },
          },
          {
            asset_classification_rule: {
              is: {
                extension: { is: { name: { contains: search, mode: 'insensitive' } } },
              },
            },
          },
          {
            device_details: {
              is: {
                OR: [
                  { ip: { contains: search, mode: 'insensitive' } },
                  { serie: { contains: search, mode: 'insensitive' } },
                ],
              },
            },
          },
          { observation: { contains: search, mode: 'insensitive' } },
          {
            device_details: {
              is: {
                device: { is: { name: { contains: search, mode: 'insensitive' } } },
              },
            },
          },
          {
            device_details: {
              is: {
                brand: { is: { name: { contains: search, mode: 'insensitive' } } },
              },
            },
          },
          {
            device_details: {
              is: {
                model: { is: { name: { contains: search, mode: 'insensitive' } } },
              },
            },
          },
          {
            vehicle_details: {
              is: {
                OR: [
                  { make: { contains: search, mode: 'insensitive' } },
                  { model: { contains: search, mode: 'insensitive' } },
                  { plate: { contains: search, mode: 'insensitive' } },
                  { engine: { contains: search, mode: 'insensitive' } },
                  { chassis: { contains: search, mode: 'insensitive' } },
                ],
              },
            },
          },
          {
            real_estate_details: {
              is: {
                OR: [
                  { cadastral_number: { contains: search, mode: 'insensitive' } },
                  { address: { contains: search, mode: 'insensitive' } },
                  { location_geo: { contains: search, mode: 'insensitive' } },
                ],
              },
            },
          },
          { departments: { is: { name: { contains: search, mode: 'insensitive' } } } },
          { ubications: { is: { name: { contains: search, mode: 'insensitive' } } } },
          { administrative_area: { is: { name: { contains: search, mode: 'insensitive' } } } },
        ],
      }
    : {};

  const conditions = scope?.technologyOnly
    ? [...filterConditions, TECHNOLOGY_ONLY_CONDITION]
    : filterConditions;

  return conditions.length ? { AND: [searchConditions, ...conditions] } : searchConditions;
}

export const findAll = async (search, filters = {}, scope = {}) => {
  const inventory = await prisma.inventory_items.findMany({
    where: buildInventorySearchWhere(search, filters, scope),
    include: includeRelations,
    orderBy: inventoryOrderBy,
  });
  return sortInventoryRows(inventory);
};

// Cada filtro de columna solo debe ofrecer valores que aun existan dado el resto
// de filtros ya aplicados (filtrado en cascada / "faceted search").
export const findInventoryFilterOptions = async (filters = {}, scope = {}, search) => {
  const buildWhereExcluding = (excludeKey) => {
    const rest = { ...filters };
    delete rest[excludeKey];
    return buildInventorySearchWhere(search, rest, scope);
  };

  const withAnd = (where, extra) => ({ AND: [where, extra] });

  const [
    locationRows,
    departmentRows,
    administrativeAreaRows,
    deviceRows,
    brandRows,
    modelRows,
    vehicleBrandRows,
    vehicleModelRows,
    statusRows,
    userRows,
    assetTypeRows,
  ] = await Promise.all([
    prisma.inventory_items.findMany({
      where: withAnd(buildWhereExcluding('ubication'), { id_ubication: { not: null } }),
      distinct: ['id_ubication'],
      select: { id_ubication: true },
    }),
    prisma.inventory_items.findMany({
      where: withAnd(buildWhereExcluding('department'), { id_department: { not: null } }),
      distinct: ['id_department'],
      select: { id_department: true },
    }),
    prisma.inventory_items.findMany({
      where: withAnd(buildWhereExcluding('administrative_area'), {
        id_administrative_area: { not: null },
      }),
      distinct: ['id_administrative_area'],
      select: { id_administrative_area: true },
    }),
    prisma.inventory_item_devices.findMany({
      where: { item: { is: buildWhereExcluding('device') } },
      distinct: ['id_device'],
      select: { id_device: true },
    }),
    prisma.inventory_item_devices.findMany({
      where: { item: { is: buildWhereExcluding('brand') }, id_brand: { not: null } },
      distinct: ['id_brand'],
      select: { id_brand: true },
    }),
    prisma.inventory_item_devices.findMany({
      where: { item: { is: buildWhereExcluding('model') }, id_model: { not: null } },
      distinct: ['id_model'],
      select: { id_model: true },
    }),
    prisma.inventory_item_vehicles.findMany({
      where: { item: { is: buildWhereExcluding('brand') }, make: { not: null } },
      distinct: ['make'],
      select: { make: true },
    }),
    prisma.inventory_item_vehicles.findMany({
      where: { item: { is: buildWhereExcluding('model') }, model: { not: null } },
      distinct: ['model'],
      select: { model: true },
    }),
    prisma.inventory_items.findMany({
      where: buildWhereExcluding('status'),
      distinct: ['id_status'],
      select: { id_status: true },
    }),
    prisma.inventory_items.findMany({
      where: withAnd(buildWhereExcluding('user'), { user: { not: null } }),
      distinct: ['user'],
      select: { user: true },
    }),
    prisma.inventory_items.findMany({
      where: buildWhereExcluding('asset_type'),
      select: {
        asset_type_id: true,
        asset_classification_rule: { select: { asset_type_id: true } },
      },
    }),
  ]);

  const [
    ubications,
    departments,
    administrativeAreas,
    devices,
    brands,
    models,
    statuses,
    assetTypes,
    classificationRows,
  ] = await Promise.all([
      prisma.ubications.findMany({
        where: { id: { in: locationRows.map((row) => row.id_ubication) } },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.departments.findMany({
        where: { id: { in: departmentRows.map((row) => row.id_department) } },
        select: { id: true, name: true, id_ubication: true },
        orderBy: { name: 'asc' },
      }),
      prisma.inventory_administrative_areas.findMany({
        where: { id: { in: administrativeAreaRows.map((row) => row.id_administrative_area) } },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.devices.findMany({
        where: { id: { in: deviceRows.map((row) => row.id_device) } },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.brands.findMany({
        where: { id: { in: brandRows.map((row) => row.id_brand) } },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.models.findMany({
        where: { id: { in: modelRows.map((row) => row.id_model) } },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.status.findMany({
        where: { id: { in: statusRows.map((row) => row.id_status) } },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.inventory_asset_types.findMany({
        where: {
          id: {
            in: collectInventoryAssetTypeIds(assetTypeRows),
          },
        },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      prisma.inventory_items.findMany({
        where: withAnd(buildWhereExcluding('asset_type'), {
          asset_classification_rule_id: { not: null },
        }),
        distinct: ['asset_classification_rule_id'],
        select: {
          asset_classification_rule: { select: { classification: { select: { description: true } } } },
        },
      }),
    ]);

  return {
    ubications,
    departments,
    administrative_areas: administrativeAreas,
    devices,
    brands,
    models,
    vehicle_brands: vehicleBrandRows.filter((row) => row.make).map((row) => ({ name: row.make })),
    vehicle_models: vehicleModelRows.filter((row) => row.model).map((row) => ({ name: row.model })),
    statuses,
    asset_types: [...new Set([
      ...assetTypes.map((assetType) => assetType.name),
      ...classificationRows.map((row) => row.asset_classification_rule?.classification?.description),
      ...(!scope?.technologyOnly ? ['Terreno o inmueble'] : []),
    ].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' })),
    users: userRows
      .map((row) => row.user)
      .filter(Boolean)
      .sort(),
  };
};

// Estadisticas globales para los KPIs del encabezado (no deben limitarse a la
// pagina actual cuando el listado usa paginacion en el servidor).
function buildInventoryStats(rows) {
  const DISCARD_STATUSES = new Set(['DESCARTADO', 'PARA DESCARTE', 'MAL ESTADO']);
  const REVIEW_STATUSES = new Set(['PARA DESCARTE', 'MAL ESTADO']);

  let active = 0;
  let warning = 0;
  const locations = new Set();
  const duplicateTags = new Map();
  const duplicateSeries = new Map();

  const itemSummary = (row) => ({
    id: row.id,
    tag: row.tag,
    serie: row.device_details?.serie || null,
    device: row.device_details?.device?.name || null,
    brand: row.device_details?.brand?.name || null,
    model: row.device_details?.model?.name || null,
    assetType:
      row.asset_type?.name || row.asset_classification_rule?.asset_type?.name || 'Sin clasificar',
    location: row.ubications?.name || null,
    department: row.departments?.name || null,
  });

  const addDuplicate = (map, key, value, row) => {
    if (!map.has(key)) map.set(key, { value, items: [] });
    map.get(key).items.push(itemSummary(row));
  };

  for (const row of rows) {
    const normalizedTag = String(row.tag || '').normalize('NFKC').trim();
    if (/^\d+$/.test(normalizedTag)) {
      const numericTag = normalizedTag;
      addDuplicate(duplicateTags, numericTag, numericTag, row);
    }
    const normalizedSerie = String(row.device_details?.serie || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .replace(/\s+/g, ' ')
      .toLocaleLowerCase('es');
    const comparableSerie = normalizedSerie.replace(/\s*\/\s*/g, '/');
    if (comparableSerie && !['s/s', 's s'].includes(comparableSerie)) {
      addDuplicate(duplicateSeries, normalizedSerie, row.device_details.serie.trim(), row);
    }
    const statusName = String(row.status?.name || '').toUpperCase();
    if (statusName && !DISCARD_STATUSES.has(statusName)) active += 1;
    if (REVIEW_STATUSES.has(statusName)) warning += 1;
    if (row.ubications?.name) locations.add(row.ubications.name);
  }

  return {
    total: rows.length,
    active,
    warning,
    locations: locations.size,
    duplicateTags: [...duplicateTags.values()]
      .filter((group) => group.items.length > 1)
      .map((group) => ({ ...group, count: group.items.length })),
    duplicateSeries: [...duplicateSeries.values()]
      .filter((group) => group.items.length > 1)
      .map((group) => ({ ...group, count: group.items.length })),
  };
}

export const findInventoryStats = async ({ search, filters, scope }) => {
  const where = buildInventorySearchWhere(search, filters, scope);
  const rows = await prisma.inventory_items.findMany({
    where,
    select: {
      id: true,
      tag: true,
      device_details: {
        select: {
          serie: true,
          device: { select: { name: true } },
          brand: { select: { name: true } },
          model: { select: { name: true } },
        },
      },
      asset_type: { select: { name: true } },
      asset_classification_rule: { select: { asset_type: { select: { name: true } } } },
      status: { select: { name: true } },
      ubications: { select: { name: true } },
      departments: { select: { name: true } },
    },
  });

  return buildInventoryStats(rows);
};

export const findPage = async ({ search, filters, scope, skip, take }, client = prisma) => {
  const where = buildInventorySearchWhere(search, filters, scope);
  return client.$transaction(async (db) => {
    const rows = await db.inventory_items.findMany({
      where,
      select: {
        id: true,
        tag: true,
        user: true,
        description: true,
        asset_type: { select: { name: true } },
        asset_classification_rule: {
          select: { classification: { select: { id: true } }, asset_type: { select: { name: true } } },
        },
        ubications: { select: { name: true } },
        departments: { select: { name: true } },
        administrative_area: { select: { name: true } },
        device_details: {
          select: {
            serie: true,
            device: { select: { name: true } },
            brand: { select: { name: true } },
            model: { select: { name: true } },
          },
        },
        status: { select: { name: true } },
      },
    });
    const stats = buildInventoryStats(rows);
    const page = getInventoryPage(rows, skip, take);
    const data = await db.inventory_items.findMany({
      where: { AND: [where, { id: { in: page.map((row) => row.id) } }] },
      include: includeRelations,
    });
    const byId = new Map(data.map((item) => [item.id, item]));
    return {
      data: page.map((row) => byId.get(row.id)).filter(Boolean),
      total: rows.length,
      stats,
    };
  });
};

export const findById = async (id) => {
  return prisma.inventory_items.findUnique({
    where: { id: Number(id) },
    include: includeRelations,
  });
};
