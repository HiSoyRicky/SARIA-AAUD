import assert from 'node:assert/strict';
import test from 'node:test';
import api from '../src/shared/api/apiClient.js';
import {
  invalidateSessionRequest,
  isCurrentSessionRequest,
  requestSession,
} from '../src/app/providers/sessionRequest.js';

test('deduplica comprobaciones concurrentes de sesión y permite reintentar tras error', async () => {
  const originalGet = api.get;

  try {
    let resolveRequest;
    let calls = 0;
    api.get = () => {
      calls += 1;
      return new Promise((resolve) => {
        resolveRequest = resolve;
      });
    };

    const first = requestSession();
    const duplicate = requestSession();
    assert.strictEqual(duplicate, first);
    assert.equal(isCurrentSessionRequest(first), true);
    assert.equal(calls, 1);

    resolveRequest({ data: { usuario: { id: 1 } } });
    await first.promise;
    await Promise.resolve();

    let retryCalls = 0;
    api.get = () => {
      retryCalls += 1;
      return retryCalls === 1
        ? Promise.reject(new Error('session unavailable'))
        : Promise.resolve({ data: { usuario: { id: 1 } } });
    };

    await assert.rejects(requestSession().promise, /session unavailable/);
    await requestSession().promise;
    assert.equal(retryCalls, 2);

    let resolveStale;
    let resolveCurrent;
    api.get = () => new Promise((resolve) => {
      if (!resolveStale) resolveStale = resolve;
      else resolveCurrent = resolve;
    });

    const staleRequest = requestSession();
    invalidateSessionRequest();
    assert.equal(isCurrentSessionRequest(staleRequest), false);

    const currentRequest = requestSession();
    assert.notStrictEqual(currentRequest, staleRequest);
    assert.equal(isCurrentSessionRequest(currentRequest), true);

    resolveStale({ data: { usuario: { id: 1 } } });
    resolveCurrent({ data: { usuario: { id: 2 } } });
    await Promise.all([staleRequest.promise, currentRequest.promise]);
    assert.equal(isCurrentSessionRequest(staleRequest), false);
    assert.equal(isCurrentSessionRequest(currentRequest), true);

    const loginRequests = [];
    api.get = () => new Promise((resolve) => loginRequests.push(resolve));

    invalidateSessionRequest();
    const requestStartedDuringLogin = requestSession();
    invalidateSessionRequest();
    const requestStartedAfterLogin = requestSession();
    assert.notStrictEqual(requestStartedDuringLogin, requestStartedAfterLogin);
    assert.equal(isCurrentSessionRequest(requestStartedDuringLogin), false);
    assert.equal(isCurrentSessionRequest(requestStartedAfterLogin), true);

    loginRequests[0]({ data: { usuario: { id: 1 } } });
    loginRequests[1]({ data: { usuario: { id: 2 } } });
    await Promise.all([requestStartedDuringLogin.promise, requestStartedAfterLogin.promise]);
  } finally {
    api.get = originalGet;
  }
});
