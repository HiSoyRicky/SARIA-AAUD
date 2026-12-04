// inventory.service.js

import { mapInventoryResponse } from './inventory.dto.js';
import * as repository from './inventory.repository.js';

export const getAll = async (query, scope = {}) => {
  const rawSearch = typeof query?.search === 'string' ? query.search.trim() : '';
  const search = rawSearch || undefined;
  const filters = {
    tag: query?.tag?.trim(),
    serie: query?.serie?.trim(),
    description: query?.description?.trim(),
    user: query?.user?.trim(),
    ip: query?.ip?.trim(),
    device: query?.device?.trim(),
    brand: query?.brand?.trim(),
    model: query?.model?.trim(),
    ubication: query?.ubication?.trim(),
    department: query?.department?.trim(),
    status: query?.status?.trim(),
    condition: query?.condition?.trim(),
    classification: query?.classification?.trim(),
    asset_type: query?.asset_type?.trim(),
    extension: query?.extension?.trim(),
    administrative_area: query?.administrative_area?.trim(),
  };

  if (query?.page !== undefined || query?.limit !== undefined) {
    const pagination = resolveInventoryPagination(query);
    const result = await repository.findPage({ search, filters, scope, ...pagination });

    return {
      data: mapInventoryResponse(result.data),
      page: pagination.page,
      limit: pagination.take,
      offset: pagination.skip,
      total: result.total,
      totalPages: Math.max(Math.ceil(result.total / pagination.take), 1),
      stats: result.stats,
    };
  }

  const inventory = await repository.findAll(search, filters, scope);
  return mapInventoryResponse(inventory);
};

export const getAdministrativeAreas = async () => repository.findAdministrativeAreas();

export const getInventoryFilterOptions = async (filters = {}, scope = {}, search) =>
  repository.findInventoryFilterOptions(filters, scope, search);

export const getClassificationRules = async (options = {}) => {
  const findActiveRules = options.findActiveRules ?? repository.findActiveAssetClassificationRules;
  const rules = await findActiveRules();
  const activeRules = rules.filter((rule) => rule?.active === true && rule.administrative_area_id != null);

  return activeRules.map((rule) => ({
    id: rule.id,
    device: rule.device
      ? {
          id: rule.device.id,
          name: rule.device.name,
        }
      : null,
    active: rule.active,
    is_default: rule.is_default,
    classification: rule.classification
      ? {
          id: rule.classification.id,
          code_new: rule.classification.code_new,
          description: rule.classification.description,
          active: rule.classification.active,
          is_assignable: rule.classification.is_assignable,
        }
      : null,
    asset_type: rule.asset_type
      ? {
          id: rule.asset_type.id,
          code: rule.asset_type.code,
          name: rule.asset_type.name,
          active: rule.asset_type.active,
        }
      : null,
    extension: rule.extension
      ? {
          id: rule.extension.id,
          code: rule.extension.code,
          name: rule.extension.name,
          active: rule.extension.active,
        }
      : null,
    administrative_area: rule.administrative_area
      ? {
          id: rule.administrative_area.id,
          name: rule.administrative_area.name,
        }
      : null,
    label: rule.classification
      ? `${rule.classification.code_new} — ${rule.classification.description}`
      : null,
  }));
};

export function resolveInventoryPagination(query = {}) {
  const page = Number(query.page);
  const requestedLimit = Number(query.limit);
  const normalizedPage = Number.isInteger(page) && page > 0 ? page : 1;
  const take =
    Number.isInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, 200)
      : 25;

  return {
    page: normalizedPage,
    skip: (normalizedPage - 1) * take,
    take,
  };
}

export { create } from './services/inventory-create.service.js';
