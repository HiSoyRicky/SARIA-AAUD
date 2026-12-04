import { Check, Edit3, Filter, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { filterAndSortRules } from './classificationRulesModel';

const EMPTY_FILTERS = {
  scope: '',
  device: '',
  assetType: '',
  extension: '',
  area: '',
  classification: '',
  active: '',
  default: '',
};

export default function ClassificationRulesTable({
  rules,
  devices,
  catalogs,
  loading,
  canUpdate,
  onEdit,
}) {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [deviceSearch, setDeviceSearch] = useState('');

  const filteredRules = useMemo(
    () => filterAndSortRules(rules, filters, deviceSearch),
    [rules, filters, deviceSearch]
  );

  const filterOptions = [
    [
      'scope',
      'Tipo',
      [
        ['DEVICE', 'Específica'],
        ['GENERIC', 'Genérica'],
      ],
    ],
    ['device', 'Device', devices.map((item) => [item.id, item.name])],
    ['assetType', 'Asset Type', catalogs.assetTypes.map((item) => [item.id, item.code])],
    ['extension', 'Extension', catalogs.extensions.map((item) => [item.id, item.code])],
    ['area', 'Área', catalogs.areas.map((item) => [item.id, item.name])],
    [
      'classification',
      'Clasificación',
      catalogs.classifications.map((item) => [item.id, item.code_new]),
    ],
    [
      'active',
      'Estado',
      [
        ['true', 'Activa'],
        ['false', 'Inactiva'],
      ],
    ],
    [
      'default',
      'Default',
      [
        ['true', 'Sí'],
        ['false', 'No'],
      ],
    ],
  ];

  return (
    <>
      <div className="rounded-lg border border-slate-200 bg-white p-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Filter className="h-4 w-4" /> Filtros
          </div>
          <label className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={deviceSearch}
              onChange={(event) => setDeviceSearch(event.target.value)}
              placeholder="Buscar reglas por equipo..."
              aria-label="Buscar reglas por equipo"
              className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-9 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
            {deviceSearch && (
              <button
                type="button"
                onClick={() => setDeviceSearch('')}
                aria-label="Limpiar búsqueda de equipo"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-8">
          {filterOptions.map(([key, label, options]) => (
            <select
              key={key}
              value={filters[key]}
              onChange={(event) =>
                setFilters((current) => ({ ...current, [key]: event.target.value }))
              }
              className="rounded-md border border-slate-300 bg-white px-2 py-2 text-sm"
              aria-label={label}
            >
              <option value="">{label}</option>
              {options.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="min-w-[1100px] w-full text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase text-slate-600">
            <tr>
              {[
                'Tipo',
                'Device',
                'Asset Type',
                'Extension',
                'Área administrativa',
                'Código patrimonial',
                'Clasificación',
                'Default',
                'Estado',
                'Acciones',
              ].map((heading) => (
                <th key={heading} className="px-3 py-3 font-semibold">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="10" className="px-3 py-8 text-center text-slate-500">
                  Cargando reglas...
                </td>
              </tr>
            ) : filteredRules.length === 0 ? (
              <tr>
                <td colSpan="10" className="px-3 py-8 text-center text-slate-500">
                  No hay reglas para los filtros seleccionados.
                </td>
              </tr>
            ) : (
              filteredRules.map((rule) => {
                const specific =
                  (rule.scope || (rule.device_id ? 'DEVICE' : 'GENERIC')) === 'DEVICE';
                return (
                  <tr key={rule.id} className="border-t border-slate-200 align-top">
                    <td className="px-3 py-3">
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-semibold ${specific ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'}`}
                      >
                        {specific ? 'Específica' : 'Genérica'}
                      </span>
                    </td>
                    <td className="px-3 py-3">{rule.device?.name || '—'}</td>
                    <td className="px-3 py-3">{rule.asset_type?.code || '—'}</td>
                    <td className="px-3 py-3">{rule.extension?.code || '—'}</td>
                    <td className="px-3 py-3">
                      {rule.administrative_area?.name || 'Sin área asignada'}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs">
                      {rule.classification?.code_new || '—'}
                    </td>
                    <td className="max-w-[220px] px-3 py-3">
                      {rule.classification?.description || '—'}
                    </td>
                    <td className="px-3 py-3">
                      {rule.is_default ? <Check className="h-4 w-4 text-emerald-600" /> : '—'}
                    </td>
                    <td className="px-3 py-3">
                      {rule.active ? (
                        <span className="text-emerald-700">Activa</span>
                      ) : (
                        <span className="text-slate-500">Inactiva</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex gap-2">
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => onEdit(rule)}
                            className="rounded-md border border-slate-300 p-2 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                            title="Editar"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
