import api from '../../shared/api/apiClient.js';

let authGeneration = 0;
let pendingSessionRequest = null;

export function invalidateSessionRequest() {
  authGeneration += 1;
  pendingSessionRequest = null;
}

export function isCurrentSessionRequest(request) {
  return request?.generation === authGeneration;
}

export function requestSession() {
  if (pendingSessionRequest?.generation === authGeneration) return pendingSessionRequest;

  const request = {
    generation: authGeneration,
    promise: api.get('/api/auth/session', {
      timeout: 10000,
      skipSessionExpiryRedirect: true,
    }),
  };
  pendingSessionRequest = request;

  request.promise.then(
    () => {
      if (pendingSessionRequest === request) pendingSessionRequest = null;
    },
    () => {
      if (pendingSessionRequest === request) pendingSessionRequest = null;
    }
  );

  return request;
}
