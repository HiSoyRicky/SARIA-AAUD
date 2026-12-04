import { formatDateTime } from '../../../../shared/utils/formatDate.js';

export const SELECT_FILTER_KEYS = [
  'ubication_name',
  'department_name',
  'administrative_area_name',
  'device_name',
  'brand_name',
  'model_name',
  'status_name',
  'asset_type_name',
];

export function buildInventoryFilterOptions(data = {}) {
  return {
    ubication_name: (data.ubications || []).map((item) => item.name),
    department_name: (data.departments || []).map((item) => item.name),
    administrative_area_name: (data.administrative_areas || []).map((item) => item.name),
    user: data.users || [],
    device_name: (data.devices || []).map((item) => item.name),
    brand_name: [
      ...new Set([
        ...(data.brands || []).map((item) => item.name),
        ...(data.vehicle_brands || []).map((item) => item.name),
      ]),
    ],
    model_name: [
      ...new Set([
        ...(data.models || []).map((item) => item.name),
        ...(data.vehicle_models || []).map((item) => item.name),
      ]),
    ],
    status_name: (data.statuses || []).map((item) => item.name),
    asset_type_name: data.asset_types || [],
    asset_types: data.asset_types || [],
  };
}

export function getStaleInventoryFilterKeys(filters, options) {
  return SELECT_FILTER_KEYS.filter(
    (key) => filters[key] && !options[key].includes(filters[key])
  );
}

export function getTransferSummary(request) {
  const snapshot = request?.snapshot || {};
  const inventory = request?.inventory_snapshot || request?.preview_inventory || {};
  const tag = snapshot.tag || inventory.tag || '-';
  const deviceName = inventory.device_name || snapshot.device_name || 'Equipo';
  const origin = [
    snapshot.ubication_name || inventory.ubication_name,
    snapshot.department_name || inventory.department_name,
  ]
    .filter(Boolean)
    .join(' / ');
  const destination = [snapshot.ubication_destino_name, snapshot.department_destino_name]
    .filter(Boolean)
    .join(' / ');

  return {
    tag,
    deviceName,
    brandModel: [inventory.brand_name, inventory.model_name].filter(Boolean).join(' '),
    origin: origin || '-',
    destination: destination || '-',
    requestedAt: formatDateTime(request?.requested_at, '-'),
    userRecibe: snapshot.userRecibe || snapshot.userName || inventory.user || '-',
  };
}
