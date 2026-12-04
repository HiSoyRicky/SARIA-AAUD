import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Inventory } from '../services/inventory.api';
import {
  createMovementRequestSequence,
  movementHistoryStateReducer,
  runLatestMovementRequest,
} from '../../shared/movementHistoryState';

const INITIAL_QUERY = {
  search: '',
  actor: '',
  action: '',
  from: '',
  to: '',
  currentPage: 1,
};

export default function useInventoryMovements() {
  const [rows, setRows] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [actorInput, setActorInput] = useState('');
  const [query, dispatchQuery] = useReducer(movementHistoryStateReducer, INITIAL_QUERY);
  const { search, actor, action, from, to, currentPage } = query;
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const requestSequence = useRef(null);

  if (requestSequence.current === null) {
    requestSequence.current = createMovementRequestSequence();
  }

  const setCurrentPage = useCallback(
    (value) => dispatchQuery({ type: 'page', value }),
    []
  );
  const setFilter = useCallback(
    (key, value) => dispatchQuery({ type: 'filter', key, value }),
    []
  );
  const setAction = useCallback((value) => setFilter('action', value), [setFilter]);
  const setFrom = useCallback((value) => setFilter('from', value), [setFilter]);
  const setTo = useCallback((value) => setFilter('to', value), [setFilter]);

  const loadHistory = useCallback(
    () =>
      runLatestMovementRequest({
        sequence: requestSequence.current,
        request: () =>
          Inventory.fetchMovementHistory({
            page: currentPage,
            limit: 10,
            search,
            actor,
            action,
            from,
            to,
          }),
        onStart: () => setLoading(true),
        onSuccess: (response) => {
          setRows(Array.isArray(response?.data) ? response.data : []);
          setTotalPages(Math.max(Number(response?.totalPages) || 1, 1));
          setTotal(Number(response?.total) || 0);
        },
        onError: (error) => {
          console.error('Error cargando historial de equipos:', error);
          setRows([]);
          setTotalPages(1);
          setTotal(0);
        },
        onFinally: () => setLoading(false),
      }),
    [action, actor, currentPage, from, search, to]
  );

  useEffect(() => {
    void loadHistory();
    return () => requestSequence.current.invalidate();
  }, [loadHistory]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      dispatchQuery({ type: 'filter', key: 'search', value: searchInput.trim() });
    }, 600);

    return () => clearTimeout(timeoutId);
  }, [searchInput]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      dispatchQuery({ type: 'filter', key: 'actor', value: actorInput.trim() });
    }, 400);

    return () => clearTimeout(timeoutId);
  }, [actorInput]);

  const clearFilters = () => {
    setSearchInput('');
    setActorInput('');
    dispatchQuery({
      type: 'clear',
      values: { search: '', actor: '', action: '', from: '', to: '' },
    });
  };

  return {
    rows,
    searchInput,
    setSearchInput,
    actorInput,
    setActorInput,
    action,
    setAction,
    from,
    setFrom,
    to,
    setTo,
    currentPage,
    setCurrentPage,
    totalPages,
    total,
    loading,
    clearFilters,
  };
}
