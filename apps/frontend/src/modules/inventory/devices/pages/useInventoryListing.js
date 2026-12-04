import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import api from '../../../../shared/api/apiClient';
import { Inventory } from '../services/inventory.api';
import { buildInventoryFilterOptions, getStaleInventoryFilterKeys } from './inventoryPageModel';

export default function useInventoryListing() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [inventoryPage, setInventoryPage] = useState(1);
  const [inventoryLimit, setInventoryLimit] = useState(20);
  const [inventoryMeta, setInventoryMeta] = useState({ total: 0, totalPages: 1 });
  const [inventoryFilters, setInventoryFilters] = useState({
    ubication_name: '',
    department_name: '',
    administrative_area_name: '',
    user: '',
    device_name: '',
    brand_name: '',
    model_name: '',
    status_name: '',
    asset_type_name: '',
  });
  const [departments, setDepartments] = useState([]);
  const [administrativeAreas, setAdministrativeAreas] = useState([]);
  const [filterOptions, setFilterOptions] = useState({});
  const [devices, setDevices] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const deviceRequest = useRef(0);

  const loadDevices = useCallback(async (searchTerm = '') => {
    const requestId = ++deviceRequest.current;
    setInventoryLoading(true);
    try {
      const queryFilters = {
        ubication: inventoryFilters.ubication_name,
        department: inventoryFilters.department_name,
        administrative_area: inventoryFilters.administrative_area_name,
        user: inventoryFilters.user,
        device: inventoryFilters.device_name,
        brand: inventoryFilters.brand_name,
        model: inventoryFilters.model_name,
        status: inventoryFilters.status_name,
        asset_type: inventoryFilters.asset_type_name,
      };
      const response = await Inventory.fetchDevices(searchTerm, {
        page: inventoryPage,
        limit: inventoryLimit,
        ...queryFilters,
      });
      if (requestId !== deviceRequest.current) return;
      const data = Array.isArray(response) ? response : response?.data || [];
      setDevices(data);
      setInventoryMeta({
        total: Number(response?.total) || data.length,
        totalPages: Number(response?.totalPages) || 1,
        stats: response?.stats || null,
      });
    } catch (error) {
      if (requestId !== deviceRequest.current) return;
      console.error('Error al obtener dispositivos:', error);
      toast.error('No se pudo cargar el inventario');
    } finally {
      if (requestId === deviceRequest.current) setInventoryLoading(false);
    }
  }, [inventoryFilters, inventoryLimit, inventoryPage]);

  useEffect(() => {
    if (search === debouncedSearch) return undefined;
    const timer = setTimeout(() => {
      setInventoryPage(1);
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  useEffect(() => {
    if (search !== debouncedSearch) return undefined;
    void loadDevices(debouncedSearch);
    return () => { deviceRequest.current += 1; };
  }, [search, debouncedSearch, loadDevices]);

  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const res = await api.get('/api/departments');
        setDepartments(Array.isArray(res.data) ? res.data : []);
      } catch (error) {
        console.error('Error cargando departamentos:', error);
      }
    };
    void fetchDepartments();
  }, []);

  useEffect(() => {
    if (search !== debouncedSearch) return undefined;
    let cancelled = false;
    const filtersAtRequest = {
      ubication_name: inventoryFilters.ubication_name,
      department_name: inventoryFilters.department_name,
      administrative_area_name: inventoryFilters.administrative_area_name,
      user: inventoryFilters.user,
      device_name: inventoryFilters.device_name,
      brand_name: inventoryFilters.brand_name,
      model_name: inventoryFilters.model_name,
      status_name: inventoryFilters.status_name,
      asset_type_name: inventoryFilters.asset_type_name,
    };
    const fetchFilterOptions = async () => {
      try {
        const data = await Inventory.fetchFilterOptions({
          search: debouncedSearch,
          ubication: filtersAtRequest.ubication_name,
          department: filtersAtRequest.department_name,
          administrative_area: filtersAtRequest.administrative_area_name,
          user: filtersAtRequest.user,
          device: filtersAtRequest.device_name,
          brand: filtersAtRequest.brand_name,
          model: filtersAtRequest.model_name,
          status: filtersAtRequest.status_name,
          asset_type: filtersAtRequest.asset_type_name,
        });
        if (cancelled) return;

        const nextOptions = buildInventoryFilterOptions(data);
        setFilterOptions(nextOptions);
        setAdministrativeAreas(data.administrative_areas || []);

        const staleKeys = getStaleInventoryFilterKeys(filtersAtRequest, nextOptions);
        if (staleKeys.length) {
          setInventoryPage(1);
          setInventoryFilters((prev) => {
            const cleared = staleKeys.filter((key) => prev[key] === filtersAtRequest[key]);
            return cleared.length
              ? { ...prev, ...Object.fromEntries(cleared.map((key) => [key, ''])) }
              : prev;
          });
        }
      } catch (error) {
        if (cancelled) return;
        console.error('Error al obtener opciones de filtro:', error);
      }
    };

    void fetchFilterOptions();
    return () => { cancelled = true; };
  }, [
    search,
    debouncedSearch,
    inventoryFilters.ubication_name,
    inventoryFilters.department_name,
    inventoryFilters.administrative_area_name,
    inventoryFilters.user,
    inventoryFilters.device_name,
    inventoryFilters.brand_name,
    inventoryFilters.model_name,
    inventoryFilters.status_name,
    inventoryFilters.asset_type_name,
  ]);

  return {
    search,
    setSearch,
    debouncedSearch,
    inventoryPage,
    setInventoryPage,
    inventoryLimit,
    setInventoryLimit,
    inventoryMeta,
    inventoryFilters,
    setInventoryFilters,
    departments,
    administrativeAreas,
    filterOptions,
    devices,
    setDevices,
    inventoryLoading,
    loadDevices,
  };
}
