// activityLogger.js

import { AsyncLocalStorage } from 'node:async_hooks';
import { logger } from '../logger.js';

export const activityContext = new AsyncLocalStorage();
const activityTransactionClient = new AsyncLocalStorage();

export function runWithActivityLoggingTransaction(client, callback) {
  return activityTransactionClient.run(client, callback);
}

export function runWithActivityLoggingSuppressed(models, callback) {
  const current = activityContext.getStore() || {};
  const suppressedModels = new Set([
    ...(current.suppressedModels || []),
    ...models,
  ]);

  return activityContext.run({ ...current, suppressedModels }, callback);
}

export function isActivityLoggingSuppressed(model, context = activityContext.getStore()) {
  return context?.suppressedModels?.has(model) ?? false;
}

const ACTIONS = {
  create: 'CREATE',
  createMany: 'CREATE',
  createManyAndReturn: 'CREATE',
  update: 'UPDATE',
  updateMany: 'UPDATE',
  updateManyAndReturn: 'UPDATE',
  delete: 'DELETE',
  deleteMany: 'DELETE',
};

const ENTITY_MAP = {
  bd_inventory: 'BD_INVENTORY',
  inventory_devices: 'INVENTORY_DEVICES',
  bd_incidents: 'BD_INCIDENTS',
  users: 'USERS',
  departments: 'DEPARTMENTS',
  ubications: 'UBICATIONS',
  status: 'STATUS',
  categories: 'CATEGORIES',
  devices: 'DEVICES',
  brands: 'BRANDS',
  models: 'MODELS',
  roles: 'ROLES',
  permissions: 'PERMISSIONS',
  role_permissions: 'ROLE_PERMISSIONS',
  user_permissions: 'USER_PERMISSIONS',
  toner_movements: 'TONER_MOVEMENTS',
  toners: 'TONERS',
  toner_stock: 'TONER_STOCK',
  inventory_transfer_requests: 'INVENTORY_TRANSFER_REQUESTS',
  inventory_asset_types: 'INVENTORY_ASSET_TYPES',
  inventory_asset_extensions: 'INVENTORY_ASSET_EXTENSIONS',
  inventory_asset_classifications: 'INVENTORY_ASSET_CLASSIFICATIONS',
  inventory_asset_classification_mappings: 'INVENTORY_ASSET_CLASSIFICATION_MAPPINGS',
  inventory_asset_classification_rules: 'INVENTORY_ASSET_CLASSIFICATION_RULES',
};

const MANY_OPERATIONS = new Set([
  'createMany',
  'createManyAndReturn',
  'updateMany',
  'updateManyAndReturn',
  'deleteMany',
]);

const SENSITIVE_FIELD_PATTERN = /(password|passwd|secret|token|authorization|cookie|api[_-]?key)/i;

export function redactSensitiveValues(value) {
  if (Array.isArray(value)) {
    return value.map(redactSensitiveValues);
  }

  if (!value || typeof value !== 'object' || value instanceof Date) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, nestedValue]) => [
      key,
      SENSITIVE_FIELD_PATTERN.test(key) ? '[REDACTED]' : redactSensitiveValues(nestedValue),
    ])
  );
}

function toSafeJson(value) {
  if (value === undefined) {
    return null;
  }

  try {
    return JSON.parse(
      JSON.stringify(redactSensitiveValues(value), (_, nestedValue) => {
        if (typeof nestedValue === 'bigint') {
          return nestedValue.toString();
        }

        if (nestedValue instanceof Date) {
          return nestedValue.toISOString();
        }

        return nestedValue;
      })
    );
  } catch {
    return null;
  }
}

function resolveAction(operation, oldValues) {
  if (operation === 'upsert') {
    return oldValues ? 'UPDATE' : 'CREATE';
  }

  return ACTIONS[operation] ?? null;
}

function getEntityId({ model, operation, result, args }) {
  if (model === 'inventory_devices') {
    return args?.data?.id_inventory ?? args?.where?.id_inventory ?? result?.id_inventory ?? null;
  }

  if (result?.id !== undefined && result?.id !== null) {
    return result.id;
  }

  if (MANY_OPERATIONS.has(operation)) {
    return null;
  }

  if (typeof args?.where?.id === 'number') {
    return args.where.id;
  }

  return null;
}

function getNewValues({ operation, args, oldValues }) {
  if (operation === 'delete' || operation === 'deleteMany') {
    return null;
  }

  if (operation === 'upsert') {
    return oldValues ? (args?.update ?? null) : (args?.create ?? null);
  }

  return args?.data ?? null;
}

async function fetchOldValues({ prisma, model, operation, args }) {
  const repository = prisma[model];

  if (!repository) {
    return null;
  }

  if (operation === 'upsert') {
    return repository.findUnique({ where: args?.where });
  }

  const shouldFetchSingle = operation === 'update' || operation === 'delete';
  const shouldFetchMany = operation === 'updateMany' || operation === 'deleteMany';

  if (shouldFetchSingle) {
    return repository.findFirst({
      where: args?.where,
    });
  }

  if (shouldFetchMany) {
    if (!args?.where) {
      return null;
    }

    return repository.findMany({
      where: args.where,
    });
  }

  return null;
}

export function getPrismaWithActivityLogger(prisma) {
  return prisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          if (!model || model === 'activity_logs') {
            return query(args);
          }

          if (isActivityLoggingSuppressed(model)) {
            return query(args);
          }

          const transactionClient = activityTransactionClient.getStore();
          const auditPrisma = transactionClient ?? prisma;
          let oldValues = null;

          try {
            oldValues = await fetchOldValues({ prisma: auditPrisma, model, operation, args });
          } catch (e) {
            logger.warn(
              { model, errorName: e?.name || 'Error', errorCode: e?.code || null },
              'No se pudo recuperar el valor previo para la bitácora'
            );
            if (transactionClient) throw e;
          }

          const action = resolveAction(operation, oldValues);
          const result = await query(args);

          if (!action) {
            return result;
          }

          let newValues = null;

          if (action === 'UPDATE' && result?.id) {
            try {
              const repository = auditPrisma[model];
              newValues = await repository.findFirst({ where: { id: result.id } });
            } catch (error) {
              if (transactionClient) throw error;
              // fallback al delta si falla
              newValues = getNewValues({ operation, args, oldValues });
            }
          } else {
            newValues = getNewValues({ operation, args, oldValues });
          }

          const ctx = activityContext.getStore();

          try {
            await auditPrisma.activity_logs.create({
              data: {
                entity_type: ENTITY_MAP[model] || model,
                entity_id: getEntityId({ model, operation, result, args }),
                action,
                old_values: toSafeJson(oldValues),
                new_values: toSafeJson(newValues),
                user_id: ctx?.userId ?? null,
                ip_address: ctx?.ipAddress ?? null,
                user_agent: ctx?.userAgent ?? null,
              },
            });
          } catch (err) {
            logger.error(
              { model, action, errorName: err?.name || 'Error', errorCode: err?.code || null },
              'No se pudo guardar la bitácora de actividad'
            );
            if (transactionClient) throw err;
          }

          return result;
        },
      },
    },
  });
}
