import { prisma } from '../../config/prisma.js';
import { Prisma } from '@prisma/client';

function escapeLikeTerm(value) {
  const escape = String.fromCodePoint(92);
  return `%${String(value).replace(/[\\%_]/g, (character) => escape + character)}%`;
}

export function buildInventoryMovementFilters({
  action,
  from,
  to,
  inventoryId,
  actor,
  search,
  technologyOnly = false,
}) {
  // Los eventos manuales usan el ID central; el logger anterior usa el ID legacy.
  const itemId = Prisma.sql`CASE
    WHEN al.entity_type = 'BD_INVENTORY' AND al.source IN
      ('inventory.create', 'inventory.update', 'inventory.classification-sync', 'inventory_transfer_requests.approve')
      THEN al.entity_id
    WHEN al.source IS NULL THEN (
      SELECT lim.item_id FROM legacy_inventory_map lim WHERE lim.bd_inventory_id = al.entity_id
    )
    ELSE NULL
  END`;
  const baseConditions = [
    Prisma.sql`al.entity_type IN ('BD_INVENTORY', 'INVENTORY_DEVICES')`,
    Prisma.sql`${itemId} IS NOT NULL`,
  ];

  if (technologyOnly) {
    baseConditions.push(
      Prisma.sql`${itemId} IN (
        SELECT ii.id
        FROM inventory_items ii
        LEFT JOIN inventory_asset_classification_rules r ON r.id = ii.asset_classification_rule_id
        LEFT JOIN inventory_asset_extensions e ON e.id = r.extension_id
        WHERE ii.asset_classification_rule_id IS NULL OR e.code = 'DEVICES'
      )`
    );
  }

  if (inventoryId) baseConditions.push(Prisma.sql`${itemId} = ${inventoryId}`);
  if (action) baseConditions.push(Prisma.sql`al.action = ${action}::"ActivityAction"`);
  if (from) baseConditions.push(Prisma.sql`al.created_at >= ${from}`);
  if (to) baseConditions.push(Prisma.sql`al.created_at <= ${to}`);
  if (actor) {
    baseConditions.push(
      Prisma.sql`u.nombre_completo ILIKE ${escapeLikeTerm(actor)} ESCAPE E'\\\\'`
    );
  }

  const base = Prisma.join(baseConditions, ' AND ');
  const searchTerm = search ? escapeLikeTerm(search) : null;
  const searchScoped = searchTerm
    ? Prisma.sql`(
        scoped.entity_id::text ILIKE ${searchTerm} ESCAPE E'\\\\'
        OR COALESCE(scoped.old_values::text, '') ILIKE ${searchTerm} ESCAPE E'\\\\'
        OR COALESCE(scoped.new_values::text, '') ILIKE ${searchTerm} ESCAPE E'\\\\'
        OR COALESCE(scoped.actor_name, '') ILIKE ${searchTerm} ESCAPE E'\\\\'
      )`
    : Prisma.sql`TRUE`;
  const searchCount = searchTerm
    ? Prisma.sql`(
        (${itemId})::text ILIKE ${searchTerm} ESCAPE E'\\\\'
        OR COALESCE(al.old_values::text, '') ILIKE ${searchTerm} ESCAPE E'\\\\'
        OR COALESCE(al.new_values::text, '') ILIKE ${searchTerm} ESCAPE E'\\\\'
        OR COALESCE(u.nombre_completo, '') ILIKE ${searchTerm} ESCAPE E'\\\\'
      )`
    : Prisma.sql`TRUE`;

  return { base, searchScoped, searchCount, itemId };
}

export function buildInventoryMovementPageQuery(filters, limit, skip) {
  return Prisma.sql`
    WITH scoped AS (
      SELECT
        al.id,
        al.entity_type,
        ${filters.itemId} AS entity_id,
        al.action,
        al.old_values,
        al.new_values,
        al.user_id,
        al.ip_address,
        al.user_agent,
        al.source,
        al.created_at,
        u.id AS actor_id,
        u.nombre_completo AS actor_name,
        LEAD(al.created_at) OVER (
          PARTITION BY ${filters.itemId}
          ORDER BY al.created_at DESC, al.id DESC
        ) AS previous_movement_at
      FROM "activity_logs" al
      LEFT JOIN "users" u ON u.id = al.user_id
      WHERE ${filters.base}
    )
    SELECT *
    FROM scoped
    WHERE ${filters.searchScoped}
    ORDER BY created_at DESC, id DESC
    LIMIT ${limit} OFFSET ${skip}
  `;
}

export function getInventoryMovementPageMetadata(page, limit, total) {
  const totalPages = Math.max(Math.ceil(total / limit), 1);
  return { page: Math.min(page, totalPages), totalPages };
}

export const findInventoryMovementLogs = async ({
  action,
  from,
  to,
  inventoryId,
  actor,
  search,
  page,
  limit,
  technologyOnly,
}) => {
  const filters = buildInventoryMovementFilters({
    action,
    from,
    to,
    inventoryId,
    actor,
    search,
    technologyOnly,
  });

  return prisma.$transaction(
    async (tx) => {
      const [countRow] = await tx.$queryRaw(Prisma.sql`
        SELECT COUNT(*)::bigint AS total
        FROM "activity_logs" al
        LEFT JOIN "users" u ON u.id = al.user_id
        WHERE ${filters.base} AND ${filters.searchCount}
      `);

      const total = Number(countRow?.total || 0);
      const { page: safePage, totalPages } = getInventoryMovementPageMetadata(
        page,
        limit,
        total
      );
      const skip = (safePage - 1) * limit;
      const data = await tx.$queryRaw(buildInventoryMovementPageQuery(filters, limit, skip));

      return {
        data: data.map((row) => ({
          ...row,
          user: row.actor_id
            ? { id: row.actor_id, nombre_completo: row.actor_name }
            : null,
        })),
        total,
        page: safePage,
        totalPages,
      };
    },
    { isolationLevel: 'RepeatableRead' }
  );
};
