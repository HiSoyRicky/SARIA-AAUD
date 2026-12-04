import { prisma } from '../../config/prisma.js';
import { runWithActivityLoggingSuppressed } from '../../common/services/activityLogger.js';
import AppError from '../../common/utils/AppError.js';
import {
  sameInventoryAuditState,
  writeInventoryAuditEvent,
} from './services/inventory-audit.service.js';
import { includeRelations } from './inventory.repository.queries.js';

let inventoryLocationNullableCache = null;

export const areInventoryLocationFieldsNullable = async () => {
  if (inventoryLocationNullableCache !== null) {
    return inventoryLocationNullableCache;
  }

  const rows = await prisma.$queryRawUnsafe(`
    SELECT BOOL_AND(is_nullable = 'YES') AS all_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'bd_inventory'
      AND column_name IN ('id_ubication', 'id_department');
  `);

  const value = rows?.[0]?.all_nullable;
  inventoryLocationNullableCache = value === true || value === 't' || value === 'true';

  return inventoryLocationNullableCache;
};

export const withTransaction = async (callback) => prisma.$transaction(callback);

export const createWithTechnology = async ({ inventoryData, technologyData, vehicleData, realEstateData, propertyData, userId }) => {
  return runWithActivityLoggingSuppressed(
    ['inventory_items', 'inventory_item_devices', 'inventory_item_vehicles', 'inventory_item_properties', 'inventory_item_real_estate'],
    () => prisma.$transaction(async (tx) => {
      const inventory = await tx.inventory_items.create({
        data: inventoryData,
      });

      if (technologyData) {
        await tx.inventory_item_devices.create({
          data: {
            ...technologyData,
            item_id: inventory.id,
          },
        });
      }

      if (vehicleData) {
        await tx.inventory_item_vehicles.create({
          data: { ...vehicleData, item_id: inventory.id },
        });
      }

      if (realEstateData) {
        await tx.inventory_item_real_estate.create({
          data: { ...realEstateData, item_id: inventory.id },
        });
      }

      if (propertyData) {
        await tx.inventory_item_properties.create({
          data: { ...propertyData, item_id: inventory.id },
        });
      }

      const created = await tx.inventory_items.findUnique({
        where: { id: inventory.id },
        include: includeRelations,
      });
      await writeInventoryAuditEvent(tx, {
        action: 'CREATE',
        newRecord: created,
        userId,
        source: 'inventory.create',
      });

      return created;
    })
  );
};

export const updateWithTechnology = async ({
  id,
  inventoryData,
  technologyData,
  vehicleData,
  realEstateData,
  propertyData,
  updateTechnology = true,
  expectedInventory,
  userId,
}) => {
  return runWithActivityLoggingSuppressed(
    ['inventory_items', 'inventory_item_devices', 'inventory_item_vehicles', 'inventory_item_real_estate', 'inventory_item_properties'],
    () => prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "inventory_items" WHERE id = ${Number(id)} FOR UPDATE`;

      const current = await tx.inventory_items.findUnique({
        where: { id: Number(id) },
        include: includeRelations,
      });

      if (!current) {
        throw new AppError('Equipo no encontrado', 404);
      }

      if (expectedInventory && !sameInventoryAuditState(current, expectedInventory)) {
        throw new AppError(
          'El equipo cambió mientras se editaba. Recarga los datos y vuelve a intentarlo.',
          409,
          'INVENTORY_CONCURRENT_UPDATE'
        );
      }

      const changedInventoryData = Object.fromEntries(
        Object.entries(inventoryData).filter(([field, value]) => {
          if (field === 'updated_by') return false;
          return JSON.stringify(current[field] ?? null) !== JSON.stringify(value ?? null);
        })
      );

      const technologyChanged =
        updateTechnology &&
        technologyData &&
        ['id_device', 'id_brand', 'id_model', 'ip'].some(
          (field) =>
            JSON.stringify(current.device_details?.[field] ?? current[field] ?? null) !==
            JSON.stringify(technologyData[field] ?? null)
        );

      if (Object.keys(changedInventoryData).length || technologyChanged || vehicleData || realEstateData || propertyData) {
        await tx.inventory_items.update({
          where: { id: Number(id) },
          data: { ...changedInventoryData, updated_by: userId ?? null },
        });
      }

      if (technologyData) {
        await tx.inventory_item_devices.upsert({
          where: { item_id: Number(id) },
          create: {
            ...technologyData,
            item_id: Number(id),
          },
          update: technologyData,
        });
      } else if (updateTechnology) {
        await tx.inventory_item_devices.deleteMany({
          where: { item_id: Number(id) },
        });
      }

      if (vehicleData) {
        await tx.inventory_item_vehicles.upsert({
          where: { item_id: Number(id) },
          create: { ...vehicleData, item_id: Number(id) },
          update: vehicleData,
        });
      }

      if (realEstateData) {
        await tx.inventory_item_real_estate.upsert({
          where: { item_id: Number(id) },
          create: { ...realEstateData, item_id: Number(id) },
          update: realEstateData,
        });
      }

      if (propertyData) {
        await tx.inventory_item_properties.upsert({
          where: { item_id: Number(id) },
          create: { ...propertyData, item_id: Number(id) },
          update: propertyData,
        });
      }

      const updated = await tx.inventory_items.findUnique({
        where: { id: Number(id) },
        include: includeRelations,
      });

      if (!sameInventoryAuditState(current, updated)) {
        await writeInventoryAuditEvent(tx, {
          action: 'UPDATE',
          oldRecord: current,
          newRecord: updated,
          userId,
          source: 'inventory.update',
        });
      }

      return updated;
    })
  );
};
