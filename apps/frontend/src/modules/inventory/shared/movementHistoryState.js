export function movementHistoryStateReducer(state, action) {
  if (action.type === 'page') {
    const nextPage =
      typeof action.value === 'function' ? action.value(state.currentPage) : action.value;
    return nextPage === state.currentPage ? state : { ...state, currentPage: nextPage };
  }

  if (action.type === 'filter') {
    const nextValue =
      typeof action.value === 'function' ? action.value(state[action.key]) : action.value;
    if (nextValue === state[action.key]) return state;

    return { ...state, [action.key]: nextValue, currentPage: 1 };
  }

  if (action.type === 'clear') {
    const values = action.values || {};
    const hasChangedFilter = Object.entries(values).some(([key, value]) => state[key] !== value);
    if (!hasChangedFilter && state.currentPage === 1) return state;

    return { ...state, ...values, currentPage: 1 };
  }

  return state;
}

export function createMovementRequestSequence() {
  let currentSequence = 0;

  return {
    start: () => ++currentSequence,
    isCurrent: (sequence) => sequence === currentSequence,
    invalidate: () => {
      currentSequence += 1;
    },
  };
}

export async function runLatestMovementRequest({
  sequence,
  request,
  onStart,
  onSuccess,
  onError,
  onFinally,
}) {
  const requestId = sequence.start();

  try {
    onStart?.();
    const response = await request();
    if (!sequence.isCurrent(requestId)) return false;

    onSuccess?.(response);
    return true;
  } catch (error) {
    if (!sequence.isCurrent(requestId)) return false;

    onError?.(error);
    return false;
  } finally {
    if (sequence.isCurrent(requestId)) onFinally?.();
  }
}
