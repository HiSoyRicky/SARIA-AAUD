import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import {
  exportWarehouseMovementsToExcel,
  exportWarehouseStockToExcel,
} from '../../../shared/utils/exportExcel';
import Warehouse from '../services/warehouse.api';

export default function useWarehousePage({ historyOnly, hasPermission }) {
  const [stock, setStock] = useState([]);
  const [stockAlerts, setStockAlerts] = useState(null);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const alertsInitialized = useRef(false);
  const [movements, setMovements] = useState([]);
  const [ubications, setUbications] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stockSearch, setStockSearch] = useState('');
  const [historySearch, setHistorySearch] = useState('');
  const [stockPage, setStockPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [stockMeta, setStockMeta] = useState({ total: 0, totalPages: 1 });
  const [historyMeta, setHistoryMeta] = useState({ total: 0, totalPages: 1 });
  const [movementTypeFilter, setMovementTypeFilter] = useState('');
  const [historyFrom, setHistoryFrom] = useState('');
  const [historyTo, setHistoryTo] = useState('');
  const [historyUbication, setHistoryUbication] = useState('');
  const [historyDepartment, setHistoryDepartment] = useState('');
  const loadRequest = useRef(0);

  const load = useCallback(async ({ showAlerts = false } = {}) => {
    const requestId = ++loadRequest.current;
    setLoading(true);
    try {
      const requests = [];
      if (!historyOnly && hasPermission('warehouse_stock.read')) {
        requests.unshift(Warehouse.fetchStock({ search: stockSearch, page: stockPage, limit: 25 }));
      }
      if (historyOnly && hasPermission('warehouse_movements.read')) {
        requests.splice(
          0,
          0,
          Warehouse.fetchMovements({
            search: historySearch,
            movement_type: movementTypeFilter,
            ubication_id: historyUbication || undefined,
            department_id: historyDepartment || undefined,
            from: historyFrom,
            to: historyTo,
            page: historyPage,
            limit: 25,
          })
        );
      }
      const alertsRequest = !historyOnly && hasPermission('warehouse_stock.read')
        ? Warehouse.fetchStockAlerts()
            .then((alerts) => ({ alerts }))
            .catch((error) => ({ error }))
        : null;
      const responses = await Promise.all(requests);
      if (requestId !== loadRequest.current) return;
      const hasStockResponse = !historyOnly && hasPermission('warehouse_stock.read');
      const stockData = hasStockResponse ? responses[0] : null;
      const offset = hasStockResponse ? 1 : 0;
      const hasMovementResponse = historyOnly && hasPermission('warehouse_movements.read');
      const movementData = hasMovementResponse ? responses[offset] : null;
      setStock(stockData?.data || []);
      setStockMeta({ total: stockData?.total || 0, totalPages: stockData?.totalPages || 1 });
      if (alertsRequest) {
        void alertsRequest.then(({ alerts, error }) => {
          if (requestId !== loadRequest.current) return;
          if (error) {
            setStockAlerts(null);
            toast.error('No se pudieron cargar las alertas de existencias');
            return;
          }
          setStockAlerts(alerts);
          if ((!alertsInitialized.current || showAlerts) && alerts.length) setAlertsOpen(true);
          alertsInitialized.current = true;
        });
      }
      setMovements(movementData?.data || []);
      setHistoryMeta({
        total: movementData?.total || 0,
        totalPages: movementData?.totalPages || 1,
      });
      if (movementData && historyPage > movementData.totalPages) {
        setHistoryPage(movementData.totalPages || 1);
      }
    } catch (error) {
      if (requestId !== loadRequest.current) return;
      toast.error(error.response?.data?.message || 'No se pudo cargar Almacén');
    } finally {
      if (requestId === loadRequest.current) setLoading(false);
    }
  }, [
    hasPermission,
    historyDepartment,
    historyFrom,
    historyOnly,
    historyPage,
    historySearch,
    historyTo,
    historyUbication,
    movementTypeFilter,
    stockPage,
    stockSearch,
  ]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([Warehouse.fetchUbications(), Warehouse.fetchDepartments()])
      .then(([locations, departmentsData]) => {
        if (cancelled) return;
        setUbications(Array.isArray(locations) ? locations : []);
        setDepartments(Array.isArray(departmentsData) ? departmentsData : []);
      })
      .catch(() => { if (!cancelled) toast.error('No se pudieron cargar las ubicaciones y departamentos'); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 250);
    return () => { clearTimeout(timer); loadRequest.current += 1; };
  }, [load]);

  useEffect(() => {
    setStockPage(1);
  }, [stockSearch]);
  useEffect(() => {
    setHistoryPage(1);
  }, [
    historySearch,
    movementTypeFilter,
    historyFrom,
    historyTo,
    historyUbication,
    historyDepartment,
  ]);

  useEffect(() => {
    setHistoryDepartment('');
  }, [historyUbication]);

  const fetchAllPages = async (fetchPage, filters) => {
    const firstPage = await fetchPage({ ...filters, page: 1, limit: 200 });
    const rows = [...(firstPage?.data || [])];
    for (let page = 2; page <= (firstPage?.totalPages || 1); page += 1) {
      const result = await fetchPage({ ...filters, page, limit: 200 });
      rows.push(...(result?.data || []));
    }
    return rows;
  };

  const exportStock = async () => {
    try {
      await exportWarehouseStockToExcel(
        await fetchAllPages(Warehouse.fetchStock, { search: stockSearch })
      );
    } catch {
      toast.error('No se pudieron exportar las existencias');
    }
  };

  const exportMovements = async () => {
    try {
      const groups = await fetchAllPages(Warehouse.fetchMovements, {
        search: historySearch,
        movement_type: movementTypeFilter,
        ubication_id: historyUbication || undefined,
        department_id: historyDepartment || undefined,
        from: historyFrom,
        to: historyTo,
      });
      await exportWarehouseMovementsToExcel(
        groups.flatMap((movement) => movement.group_items || [movement])
      );
    } catch {
      toast.error('No se pudieron exportar los movimientos');
    }
  };

  return {
    alertsOpen,
    departments,
    exportMovements,
    exportStock,
    historyDepartment,
    historyFrom,
    historyMeta,
    historyPage,
    historySearch,
    historyTo,
    historyUbication,
    loading,
    load,
    movementTypeFilter,
    movements,
    setAlertsOpen,
    setHistoryDepartment,
    setHistoryFrom,
    setHistoryPage,
    setHistorySearch,
    setHistoryTo,
    setHistoryUbication,
    setMovementTypeFilter,
    setStockPage,
    setStockSearch,
    stock,
    stockAlerts,
    stockMeta,
    stockPage,
    stockSearch,
    ubications,
  };
}
