import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createMovementRequestSequence,
  movementHistoryStateReducer,
  runLatestMovementRequest,
} from '../src/modules/inventory/shared/movementHistoryState.js';

function deferred() {
  let resolve;
  const promise = new Promise((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}

test('un cambio de filtro desde una página posterior produce una sola consulta en página 1', async () => {
  const requests = [];
  const fetchPage = async (params) => {
    requests.push(params);
    return { data: [] };
  };
  const current = {
    currentPage: 4,
    search: 'laptop',
    actor: '',
    action: '',
    from: '',
    to: '',
  };
  const next = movementHistoryStateReducer(current, {
    type: 'filter',
    key: 'action',
    value: 'actualización',
  });

  const sequence = createMovementRequestSequence();
  const requestResult =
    next === current
      ? false
      : await runLatestMovementRequest({
          sequence,
          request: () =>
            fetchPage({ page: next.currentPage, action: next.action, search: next.search }),
          onSuccess: () => {},
        });

  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0], {
    page: 1,
    action: 'actualización',
    search: 'laptop',
  });
  assert.equal(requestResult, true);
});

test('la petición actual aplica su respuesta y una anterior tardía se descarta', async () => {
  const sequence = createMovementRequestSequence();
  const older = deferred();
  const newer = deferred();
  let visibleRows = [];
  let finishedRequests = 0;

  const olderRequest = runLatestMovementRequest({
    sequence,
    request: () => older.promise,
    onSuccess: (response) => {
      visibleRows = response.rows;
    },
    onFinally: () => {
      finishedRequests += 1;
    },
  });
  const newerRequest = runLatestMovementRequest({
    sequence,
    request: () => newer.promise,
    onSuccess: (response) => {
      visibleRows = response.rows;
    },
    onFinally: () => {
      finishedRequests += 1;
    },
  });

  newer.resolve({ rows: ['filtro actual'] });
  assert.equal(await newerRequest, true);
  older.resolve({ rows: ['filtro anterior'] });
  assert.equal(await olderRequest, false);

  assert.deepEqual(visibleRows, ['filtro actual']);
  assert.equal(finishedRequests, 1);
});

test('cleanup invalida la respuesta pendiente y evita aplicar estado o finalizarla', async () => {
  const sequence = createMovementRequestSequence();
  const request = deferred();
  let applied = 0;
  let failed = 0;
  let finalized = 0;

  const pendingRequest = runLatestMovementRequest({
    sequence,
    request: () => request.promise,
    onSuccess: () => {
      applied += 1;
    },
    onError: () => {
      failed += 1;
    },
    onFinally: () => {
      finalized += 1;
    },
  });

  sequence.invalidate();
  request.resolve({ rows: ['respuesta después de cleanup'] });

  assert.equal(await pendingRequest, false);
  assert.deepEqual({ applied, failed, finalized }, { applied: 0, failed: 0, finalized: 0 });
});
