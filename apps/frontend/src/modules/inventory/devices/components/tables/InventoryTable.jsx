// InventoryTable.jsx

import React, { useMemo, useState } from 'react';
import useAuth from '../../../../../shared/hooks/useAuth';
import InventoryTableBody from './InventoryTableBody';
import InventoryTableHeader from './InventoryTableHeader';
import InventoryTablePagination from './InventoryTablePagination';
import {
  buildVisibleInventoryColumns,
  getInventoryAssetTypeFilterValue as assetTypeFilterValue,
  getInventoryAssetTypeLabel as assetTypeLabel,
  getInventoryStatusClasses as getStatusClasses,
  hasInventoryColumnData,
} from './inventoryTableModel';

function InventoryTable({
  inventory,
  scope = 'equipos',
  onPrint,
  onEdit,
  onView,
  search,
  onSummaryChange,
  onFilteredDataChange,
  serverPagination = false,
  currentPage: controlledPage,
  totalPages: controlledTotalPages,
  serverTotal,
  serverSummary,
  pageSize = 20,
  onPageChange,
  onPageSizeChange,
  serverFilters,
  onFiltersChange,
  filterOptions = {},
  loading = false,
}) {
  const itemsPerPage = serverPagination ? pageSize : 15;
  const [currentPage, setCurrentPage] = useState(1);
  const { hasAnyPermission } = useAuth();
  const canEditInventory = hasAnyPermission([
    'inventory.update',
    'inventory.update_location',
    'inventory.update_department',
    'inventory.update_assignee',
  ]);

  const tdClass =
    'border-x border-slate-100 px-4 py-3 text-center align-middle text-sm text-slate-700';
  const thClass =
    'border-x border-slate-100 px-4 py-3 text-center align-middle text-xs font-bold uppercase tracking-wide text-slate-500';
  const assetTypeCellClass = `${tdClass} w-36 min-w-36 max-w-36 break-words`;
  const filterClass =
    'mt-2 h-8 w-full rounded-md border border-slate-300 bg-white px-2 text-center text-xs font-medium normal-case tracking-normal text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
  const hasDataForColumn = (key) => hasInventoryColumnData(filteredInventory, key);
  const isColumnVisible = (key) => hasDataForColumn(key);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  // estado para filtros
  const [localFilters, setLocalFilters] = useState({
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

  // función para actualizar un filtro
  const handleFilterChange = (column, value) => {
    if (serverPagination && onFiltersChange) {
      onFiltersChange((prev) => ({
        ...prev,
        [column]: value,
        ...(column === 'ubication_name' ? { department_name: '' } : {}),
      }));
    } else {
      setLocalFilters((prev) => ({ ...prev, [column]: value }));
    }
    setCurrentPage(1);
  };

  const filters = serverPagination ? serverFilters || {} : localFilters;

  const getOptions = (key, currentValues) =>
    [
      ...new Set((serverPagination ? filterOptions[key] || [] : currentValues).filter(Boolean)),
    ].sort((a, b) => String(a).localeCompare(String(b), 'es', { sensitivity: 'base' }));

  // aplicar filtros antes de paginar
  const locallyFilteredInventory = inventory.filter((item) => {
    return Object.keys(filters).every((key) => {
      if (!filters[key]) return true;
      return String(item[key]) === String(filters[key]);
    });
  });

  const filteredInventory = serverPagination ? inventory : locallyFilteredInventory;

  const inventorySummary = useMemo(() => {
    // En modo servidor, "filteredInventory" solo contiene la p\u00e1gina actual,
    // por lo que los KPIs deben venir de un resumen global calculado en el backend.
    if (serverPagination && serverSummary) {
      return {
        total: Number(serverTotal) || 0,
        active: Number(serverSummary.active) || 0,
        warning: Number(serverSummary.warning) || 0,
        locations: Number(serverSummary.locations) || 0,
      };
    }

    const total = serverPagination ? Number(serverTotal) || 0 : filteredInventory.length;
    const active = filteredInventory.filter((item) => {
      const status = String(item.status_name || '').toUpperCase();
      return status && !['DESCARTADO', 'PARA DESCARTE', 'MAL ESTADO'].includes(status);
    }).length;
    const warning = filteredInventory.filter((item) => {
      const status = String(item.status_name || '').toUpperCase();
      return ['PARA DESCARTE', 'MAL ESTADO'].includes(status);
    }).length;
    const locations = new Set(filteredInventory.map((item) => item.ubication_name).filter(Boolean))
      .size;

    return { total, active, warning, locations };
  }, [filteredInventory, serverPagination, serverSummary, serverTotal]);

  React.useEffect(() => {
    if (typeof onSummaryChange === 'function') {
      onSummaryChange(inventorySummary);
    }
  }, [inventorySummary, onSummaryChange]);

  React.useEffect(() => {
    if (typeof onFilteredDataChange === 'function') {
      onFilteredDataChange(filteredInventory);
    }
  }, [filteredInventory, onFilteredDataChange]);

  // Crear opciones ordenadas alfabéticamente
  const options = {
    ubication_name: getOptions(
      'ubication_name',
      filteredInventory.map((i) => i.ubication_name)
    ),
    department_name: getOptions(
      'department_name',
      filteredInventory.map((i) => i.department_name)
    ),
    administrative_area_name: getOptions(
      'administrative_area_name',
      filteredInventory.map((i) => i.administrative_area_name)
    ),
    user: getOptions(
      'user',
      filteredInventory.map((i) => i.user)
    ),
    device_name: getOptions(
      'device_name',
      filteredInventory.map((i) => i.device_name)
    ),
    brand_name: getOptions(
      'brand_name',
      filteredInventory.map((i) => i.brand_name)
    ),
    model_name: getOptions(
      'model_name',
      filteredInventory.map((i) => i.model_name)
    ),
    status_name: getOptions(
      'status_name',
      filteredInventory.map((i) => i.status_name)
    ),
    asset_type_name: getOptions(
      'asset_type_name',
      filteredInventory.map((i) => i.asset_type_name)
    ),
  };

  const isAssetScope = scope === 'bienes';
  const isVehicleFilter =
    isAssetScope &&
    String(filters.asset_type_name || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase() === 'VEHICULO';
  const showIpColumn = isColumnVisible('ip');
  const showDeviceName = !isVehicleFilter && isColumnVisible('device_name');
  const showSerie = !isVehicleFilter && isColumnVisible('serie');
  const showVehicleField = (key) => isVehicleFilter && isColumnVisible(key);
  const selectedAssetType = String(filters.asset_type_name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const isRealEstateFilter =
    selectedAssetType === 'terreno o inmueble' ||
    selectedAssetType.includes('urbanizad') ||
    selectedAssetType.includes('inmueble');
  const realEstateFields = [
    ['cadastral_number', 'Número catastral'],
    ['area_m2', 'Área (m²)'],
    ['address', 'Dirección'],
    ['location_geo', 'Ubicación geográfica'],
  ].filter(([key]) =>
    isAssetScope && isRealEstateFilter &&
    filteredInventory.some((item) => {
      const value = item.real_estate_details?.[key];
      return value !== null && value !== undefined && String(value).trim() !== '';
    })
  );
  const assetTypeOptions = getOptions(
    'asset_type_name',
    serverPagination ? filterOptions.asset_types || [] : inventory.map(assetTypeFilterValue)
  );
  const skeletonColumnCount = isAssetScope ? 9 : 8;
  const visibleColumns = buildVisibleInventoryColumns({
    loading,
    filteredInventory,
    skeletonColumnCount,
    isColumnVisible,
    isAssetScope,
    isVehicleFilter,
    showDeviceName,
    showSerie,
    showIpColumn,
    showVehicleField,
    realEstateFields,
  });

  // ahora paginar sobre filteredInventory en vez de inventory
  const totalPages = serverPagination
    ? controlledTotalPages || 1
    : Math.ceil(filteredInventory.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const paginatedItems = serverPagination
    ? filteredInventory
    : filteredInventory.slice(startIndex, endIndex);

  const headerProps = {
    visibleColumns,
    thClass,
    tdClass,
    assetTypeCellClass,
    filterClass,
    filters,
    handleFilterChange,
    assetTypeOptions,
    options,
  };
  const bodyProps = {
    visibleColumns,
    tdClass,
    loading,
    paginatedItems,
    isAssetScope,
    assetTypeCellClass,
    assetTypeLabel,
    getStatusClasses,
    canEditInventory,
    onView,
    onEdit,
    onPrint,
  };

  return (
    <div className="relative w-full">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px] table-fixed border-collapse divide-y divide-slate-200">
          <InventoryTableHeader {...headerProps} />

          {/* Cuerpo de la tabla */}
          <InventoryTableBody {...bodyProps} />
        </table>
      </div>

      <InventoryTablePagination
        currentPage={serverPagination ? controlledPage : currentPage}
        totalPages={totalPages}
        onPageChange={(page) =>
          serverPagination && onPageChange ? onPageChange(page) : setCurrentPage(page)
        }
        onPageSizeChange={onPageSizeChange}
        pageSize={pageSize}
        showPageSize={serverPagination}
      />
    </div>
  );
}

export default InventoryTable;
