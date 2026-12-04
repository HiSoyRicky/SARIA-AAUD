const VEHICLE_COLUMN_FIELDS = {
  vehicle_model_year: 'model_year',
  vehicle_plate: 'plate',
  vehicle_type: 'vehicle_type',
  vehicle_fuel: 'fuel_type',
};

export function hasInventoryColumnData(inventory, key) {
  const valueFor = (item) => {
    if (key.startsWith('vehicle_')) {
      const vehicleKey = VEHICLE_COLUMN_FIELDS[key] || key.replace('vehicle_', '');
      return item.vehicle_details?.[vehicleKey];
    }
    return item[key];
  };

  return inventory.some((item) => {
    const value = valueFor(item);
    return value !== null && value !== undefined && String(value).trim() !== '';
  });
}

export function buildVisibleInventoryColumns({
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
}) {
  if (loading && filteredInventory.length === 0) {
    return Array.from({ length: skeletonColumnCount }, (_, index) => ({
      key: `skeleton-${index}`,
      type: 'skeleton',
    }));
  }

  const columns = [];
  const addTextColumn = (key, label, extra = {}) => {
    columns.push({ key, type: 'text', label, ...extra });
  };
  const addFilterColumn = (key, label) => {
    columns.push({
      key,
      type: 'filter',
      label,
      filterKey: key,
      emptyValue: ['ubication_name', 'department_name'].includes(key) ? '-' : '—',
    });
  };

  if (isColumnVisible('tag')) addTextColumn('tag', 'Marbete', { emptyValue: '' });
  if (isAssetScope) columns.push({ key: 'asset_type', type: 'asset-type', label: 'Tipo' });
  if (isColumnVisible('ubication_name')) addFilterColumn('ubication_name', 'Ubicación');
  if (isColumnVisible('department_name')) addFilterColumn('department_name', 'Departamento');
  if (isColumnVisible('user')) addTextColumn('user', 'Usuario', { emptyValue: '-' });
  if (showDeviceName) addFilterColumn('device_name', 'Activos');
  if (isColumnVisible('brand_name') || isVehicleFilter) {
    addFilterColumn('brand_name', 'Marca');
  }
  if (isColumnVisible('model_name') || isVehicleFilter) {
    addFilterColumn('model_name', 'Modelo');
  }
  if (showSerie) addTextColumn('serie', 'Serie', { emptyValue: '—' });
  if (showIpColumn && !isVehicleFilter) addTextColumn('ip', 'IP', { emptyValue: '—' });
  if (showVehicleField('vehicle_model_year')) {
    columns.push({
      key: 'vehicle_model_year',
      type: 'vehicle',
      field: 'model_year',
      label: 'Año',
    });
  }
  if (isVehicleFilter) {
    columns.push({
      key: 'vehicle_plate',
      type: 'vehicle',
      field: 'plate',
      label: 'Placa',
    });
  }
  if (showVehicleField('vehicle_type')) {
    columns.push({
      key: 'vehicle_type',
      type: 'vehicle',
      field: 'vehicle_type',
      label: 'Tipo de vehículo',
    });
  }
  if (showVehicleField('vehicle_fuel')) {
    columns.push({
      key: 'vehicle_fuel',
      type: 'vehicle',
      field: 'fuel_type',
      label: 'Combustible',
    });
  }
  realEstateFields.forEach(([field, label]) => {
    columns.push({
      key: `real_estate_${field}`,
      type: 'real-estate',
      field,
      label,
    });
  });
  columns.push({ key: 'actions', type: 'actions', label: 'Acciones' });

  return columns;
}

export function getInventoryStatusClasses(statusName) {
  const status = statusName?.toUpperCase() || '';

  if (status === 'DESCARTADO') {
    return {
      row: 'bg-red-50 transition hover:bg-red-100/70',
      text: 'text-red-600 font-bold',
    };
  }

  if (status === 'PARA DESCARTE') {
    return {
      row: 'bg-yellow-50 transition hover:bg-yellow-100/70',
      text: 'text-yellow-600 font-bold',
    };
  }

  if (status === 'MAL ESTADO') {
    return {
      row: 'bg-orange-50 transition hover:bg-orange-100/70',
      text: 'text-orange-600 font-bold',
    };
  }

  if (status === 'NUEVO') {
    return {
      row: 'bg-green-50 transition hover:bg-green-100/70',
      text: 'text-green-600 font-bold',
    };
  }

  return {
    row: 'transition hover:bg-slate-50',
    text: '',
  };
}

export function getInventoryAssetTypeLabel(item) {
  if (item.real_estate_details) return 'Terreno o inmueble';
  if (item.property_details)
    return item.classification?.description || item.asset_type?.name || 'Propiedad';
  return item.asset_type?.name || 'Sin clasificar';
}

export function getInventoryAssetTypeFilterValue(item) {
  return item.real_estate_details
    ? 'Terreno o inmueble'
    : item.property_details
      ? item.classification?.description || item.asset_type?.name || 'Propiedad'
      : item.asset_type_name;
}
