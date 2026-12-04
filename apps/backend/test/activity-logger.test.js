import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activityContext,
  getPrismaWithActivityLogger,
  isActivityLoggingSuppressed,
  runWithActivityLoggingTransaction,
  runWithActivityLoggingSuppressed,
} from '../src/common/services/activityLogger.js';

test('suprime solo los modelos indicados y conserva el contexto confiable', async () => {
  const requestContext = { userId: 17, ipAddress: '127.0.0.1' };
  const observed = await activityContext.run(requestContext, () =>
    runWithActivityLoggingSuppressed(['bd_inventory'], async () => ({
      userId: activityContext.getStore().userId,
      inventorySuppressed: isActivityLoggingSuppressed('bd_inventory'),
      devicesSuppressed: isActivityLoggingSuppressed('inventory_devices'),
    }))
  );

  assert.deepEqual(observed, {
    userId: 17,
    inventorySuppressed: true,
    devicesSuppressed: false,
  });
  assert.equal(activityContext.getStore(), undefined);
});

test('combina ámbitos de supresión anidados sin modificar el ámbito padre', async () => {
  await runWithActivityLoggingSuppressed(['bd_inventory'], async () => {
    await runWithActivityLoggingSuppressed(['inventory_devices'], async () => {
      assert.equal(isActivityLoggingSuppressed('bd_inventory'), true);
      assert.equal(isActivityLoggingSuppressed('inventory_devices'), true);
    });

    assert.equal(isActivityLoggingSuppressed('bd_inventory'), true);
    assert.equal(isActivityLoggingSuppressed('inventory_devices'), false);
  });
});

test('usa el cliente transaccional para lecturas y escritura de auditoría', async () => {
  const calls = { rootReads: 0, transactionReads: 0, rootAudits: 0, transactionAudits: 0 };
  const root = {
    warehouseMovement: {
      findFirst: async () => {
        calls.rootReads += 1;
        return { id: 9, quantity: 1 };
      },
    },
    activity_logs: {
      create: async () => { calls.rootAudits += 1; },
    },
    $extends({ query }) {
      return {
        run: (operation) => query.$allModels.$allOperations(operation),
      };
    },
  };
  const transaction = {
    warehouseMovement: {
      findFirst: async () => {
        calls.transactionReads += 1;
        return { id: 9, quantity: calls.transactionReads === 1 ? 1 : 2 };
      },
    },
    activity_logs: {
      create: async () => { calls.transactionAudits += 1; },
    },
  };
  const client = getPrismaWithActivityLogger(root);

  await runWithActivityLoggingTransaction(transaction, () =>
    client.run({
      model: 'warehouseMovement',
      operation: 'update',
      args: { where: { id: 9 }, data: { quantity: 2 } },
      query: async () => ({ id: 9, quantity: 2 }),
    })
  );

  assert.deepEqual(calls, {
    rootReads: 0,
    transactionReads: 2,
    rootAudits: 0,
    transactionAudits: 1,
  });
});

test('propaga fallos de auditoría dentro de transacciones', async () => {
  const root = {
    activity_logs: { create: async () => assert.fail('no debe usar el cliente raíz') },
    $extends({ query }) {
      return {
        run: (operation) => query.$allModels.$allOperations(operation),
      };
    },
  };
  const transaction = {
    activity_logs: {
      create: async () => { throw new Error('audit insert failed'); },
    },
  };
  const client = getPrismaWithActivityLogger(root);

  await assert.rejects(
    runWithActivityLoggingTransaction(transaction, () =>
      client.run({
        model: 'warehouseMovement',
        operation: 'create',
        args: { data: { idempotency_key: 'qa', quantity: 1 } },
        query: async () => ({ id: 10 }),
      })
    ),
    /audit insert failed/
  );
});
