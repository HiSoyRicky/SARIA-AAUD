import { prisma } from '../../config/prisma.js';

export const findAssetClassificationRuleById = async (id) => {
  return prisma.inventory_asset_classification_rules.findUnique({
    where: { id: Number(id) },
    include: {
      device: { select: { id: true, name: true } },
      classification: true,
      asset_type: true,
      extension: true,
      administrative_area: true,
    },
  });
};

export const findActiveAssetClassificationRules = async () => {
  return prisma.inventory_asset_classification_rules.findMany({
    where: { active: true },
    include: {
      classification: {
        select: {
          id: true,
          code_new: true,
          description: true,
          active: true,
          is_assignable: true,
        },
      },
      device: {
        select: {
          id: true,
          name: true,
        },
      },
      asset_type: {
        select: {
          id: true,
          code: true,
          name: true,
          active: true,
        },
      },
      extension: {
        select: {
          id: true,
          code: true,
          name: true,
          active: true,
        },
      },
      administrative_area: {
        select: {
          id: true,
          name: true,
        },
      },
    },
    orderBy: [{ classification: { code_new: 'asc' } }, { id: 'asc' }],
  });
};

export const findVehicleCatalogById = async (id) => prisma.inventory_vehicle_catalog.findUnique({
  where: { id: Number(id) },
  include: { brand: { select: { id: true, name: true } }, model: { select: { id: true, name: true, id_brand: true } } },
});

export const findAssetClassificationRulesByIds = async (ids = []) => {
  if (!ids.length) return [];

  return prisma.inventory_asset_classification_rules.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      classification: { select: { code_new: true, description: true } },
      asset_type: { select: { code: true, name: true } },
      extension: { select: { code: true, name: true } },
    },
  });
};

export const findAssetsForClassificationPreview = async () => {
  return prisma.bd_inventory.findMany({
    orderBy: { id: 'asc' },
    select: {
      id: true,
      tag: true,
      asset_classification_rule: {
        include: {
          classification: true,
          asset_type: true,
          extension: true,
        },
      },
    },
  });
};

export const findItemsForClassificationSync = async (
  { deviceIds = null, ruleIds = [], genericScopes = [] } = {},
  db = prisma
) => {
  const filters = [];

  if (deviceIds?.length) {
    filters.push({ device_details: { is: { id_device: { in: deviceIds } } } });
  }
  if (ruleIds.length) {
    filters.push({ asset_classification_rule_id: { in: ruleIds } });
  }
  for (const scope of genericScopes) {
    filters.push({
      asset_type_id: scope.assetTypeId,
      extension_id: scope.extensionId,
    });
  }

  const where =
    deviceIds === null && filters.length === 0
      ? {}
      : filters.length === 1
        ? filters[0]
        : { OR: filters };

  return db.inventory_items.findMany({
    where,
    include: { device_details: true },
    orderBy: { id: 'asc' },
  });
};

export const findUbicationById = async (id) => {
  return prisma.ubications.findUnique({ where: { id: Number(id) } });
};

export const findDepartmentById = async (id) => {
  return prisma.departments.findUnique({ where: { id: Number(id) } });
};

export const findDeviceById = async (id) => {
  return prisma.devices.findUnique({ where: { id: Number(id) } });
};

export const findBrandById = async (id) => {
  return prisma.brands.findUnique({ where: { id: Number(id) } });
};

export const findModelById = async (id) => {
  return prisma.models.findUnique({ where: { id: Number(id) } });
};

export const findStatusById = async (id) => {
  return prisma.status.findUnique({ where: { id: Number(id) } });
};

export const findConditionById = async (id) => {
  return prisma.inventory_conditions.findUnique({ where: { id: Number(id) } });
};

export const findAdministrativeAreaById = async (id) => {
  return prisma.inventory_administrative_areas.findUnique({ where: { id: Number(id) } });
};

export const findAssetTypeById = async (id) =>
  prisma.inventory_asset_types.findUnique({ where: { id: Number(id) } });

export const findAssetExtensionById = async (id) =>
  prisma.inventory_asset_extensions.findUnique({ where: { id: Number(id) } });

export const findAdministrativeAreas = async () => {
  return prisma.inventory_administrative_areas.findMany({
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  });
};

export const findUbicationsByIds = async (ids = []) => {
  if (!ids.length) return [];

  return prisma.ubications.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
};

export const findDepartmentsByIds = async (ids = []) => {
  if (!ids.length) return [];

  return prisma.departments.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
};

export const findStatusesByIds = async (ids = []) => {
  if (!ids.length) return [];

  return prisma.status.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
};

export const findDevicesByIds = async (ids = []) => {
  if (!ids.length) return [];

  return prisma.devices.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
};

export const findBrandsByIds = async (ids = []) => {
  if (!ids.length) return [];

  return prisma.brands.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
};

export const findModelsByIds = async (ids = []) => {
  if (!ids.length) return [];

  return prisma.models.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
};

export const findConditionsByIds = async (ids = []) => {
  if (!ids.length) return [];

  return prisma.inventory_conditions.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
};

export const findAdministrativeAreasByIds = async (ids = []) => {
  if (!ids.length) return [];

  return prisma.inventory_administrative_areas.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
};

export const findCurrentInventoryByIds = async (ids = []) => {
  if (!ids.length) return [];

  return prisma.inventory_items.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      asset_classification_rule: {
        include: {
          classification: true,
          asset_type: true,
          extension: true,
        },
      },
      ubications: { select: { name: true } },
      departments: { select: { name: true } },
      administrative_area: { select: { name: true } },
      status: { select: { name: true } },
      device_details: {
        include: {
          device: { select: { name: true } },
          brand: { select: { name: true } },
          model: { select: { name: true } },
        },
      },
    },
  });
};
