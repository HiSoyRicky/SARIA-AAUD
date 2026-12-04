import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useNotifications } from '../../../../app/providers/NotificationContext';
import { exportTonerMovementsToExcel } from '../../../../shared/utils/exportExcel';
import { Toners } from '../services/toners.api';
import { buildMovementMetrics, EMPTY_METRICS } from './tonerMovementsModel';
import {
  createMovementRequestSequence,
  movementHistoryStateReducer,
  runLatestMovementRequest,
} from '../../shared/movementHistoryState';

const INITIAL_QUERY = {
  search: '',
  movementType: '',
  from: '',
  to: '',
  currentPage: 1,
};

export default function useTonerMovements() {
  const [movements, setMovements] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [query, dispatchQuery] = useReducer(movementHistoryStateReducer, INITIAL_QUERY);
  const { search, movementType, from, to, currentPage } = query;
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [metrics, setMetrics] = useState(EMPTY_METRICS);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const { addNotification } = useNotifications();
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
  const setMovementType = useCallback(
    (value) => setFilter('movementType', value),
    [setFilter]
  );
  const setFrom = useCallback((value) => setFilter('from', value), [setFilter]);
  const setTo = useCallback((value) => setFilter('to', value), [setFilter]);

  const loadMovements = useCallback(
    () =>
      runLatestMovementRequest({
        sequence: requestSequence.current,
        request: () =>
          Toners.fetchMovements({
            page: currentPage,
            search,
            movement_type: movementType,
            from,
            to,
          }),
        onStart: () => {
          setLoading(true);
          setErrorMessage('');
        },
        onSuccess: (res) => {
          setMovements(Array.isArray(res?.data) ? res.data : []);
          setTotalPages(Math.max(Number(res?.totalPages) || 1, 1));
          setTotal(Number(res?.total) || 0);
          setMetrics(buildMovementMetrics(res?.summary, res?.total));
        },
        onError: (error) => {
          console.error('Error cargando historial de tóner:', error);
          setMovements([]);
          setTotalPages(1);
          setTotal(0);
          setMetrics(EMPTY_METRICS);
          setErrorMessage('No se pudo cargar el historial de movimientos.');
        },
        onFinally: () => setLoading(false),
      }),
    [currentPage, from, movementType, search, to]
  );

  const fetchAllMovements = async () => {
    const firstPage = await Toners.fetchMovements({
      page: 1,
      limit: 100,
      search,
      movement_type: movementType,
      from,
      to,
    });

    const pageCount = Number(firstPage?.totalPages || 1);
    const allMovements = Array.isArray(firstPage?.data) ? [...firstPage.data] : [];

    for (let page = 2; page <= pageCount; page += 1) {
      const response = await Toners.fetchMovements({
        page,
        limit: 100,
        search,
        movement_type: movementType,
        from,
        to,
      });

      if (Array.isArray(response?.data)) {
        allMovements.push(...response.data);
      }
    }

    return allMovements;
  };

  useEffect(() => {
    void loadMovements();
    return () => requestSequence.current.invalidate();
  }, [loadMovements]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      dispatchQuery({ type: 'filter', key: 'search', value: searchInput.trim() });
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchInput]);

  const clearFilters = () => {
    setSearchInput('');
    dispatchQuery({
      type: 'clear',
      values: { search: '', movementType: '', from: '', to: '' },
    });
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const allMovements = await fetchAllMovements();

      if (allMovements.length === 0) {
        addNotification('No hay movimientos para exportar ❌', 'error');
        return;
      }

      await exportTonerMovementsToExcel(allMovements);
      addNotification('Historial de tóneres exportado ✅', 'success');
    } catch (error) {
      console.error('Error exportando historial de tóner:', error);
      addNotification('No se pudo exportar el historial ❌', 'error');
    } finally {
      setExporting(false);
    }
  };

  return {
    movements,
    searchInput,
    setSearchInput,
    movementType,
    setMovementType,
    from,
    setFrom,
    to,
    setTo,
    currentPage,
    setCurrentPage,
    totalPages,
    total,
    metrics,
    loading,
    exporting,
    errorMessage,
    hasFilters: Boolean(search || movementType || from || to),
    clearFilters,
    handleExport,
  };
}
