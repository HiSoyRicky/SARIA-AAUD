export default function InventoryTableHeader({
  visibleColumns,
  thClass,
  tdClass,
  assetTypeCellClass,
  filterClass,
  filters,
  handleFilterChange,
  assetTypeOptions,
  options,
}) {
  return (
    <thead className="bg-slate-50">
      <tr>
        {visibleColumns.map((column) => {
          if (column.type === 'skeleton') {
            return (
              <th key={column.key} className={thClass} aria-hidden="true">
                <div className="h-4 animate-pulse rounded bg-slate-200 motion-reduce:animate-none" />
              </th>
            );
          }

          if (column.type === 'asset-type') {
            return (
              <th key={column.key} className={assetTypeCellClass}>
                <div className="flex flex-col gap-1">
                  <span>{column.label}</span>
                  <select
                    value={filters.asset_type_name}
                    onChange={(event) => handleFilterChange('asset_type_name', event.target.value)}
                    className={filterClass}
                  >
                    <option value="">Todos</option>
                    {assetTypeOptions.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
              </th>
            );
          }

          if (column.type === 'filter') {
            const select = (
              <select
                value={filters[column.filterKey]}
                onChange={(event) => handleFilterChange(column.filterKey, event.target.value)}
                className={filterClass}
              >
                <option value="">Todos</option>
                {(options[column.filterKey] || []).map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            );

            return (
              <th key={column.key} className={tdClass}>
                {['ubication_name', 'department_name'].includes(column.key) ? (
                  <>
                    <span>{column.label}</span>
                    {select}
                  </>
                ) : (
                  <div className="flex flex-col gap-1">
                    <span>{column.label}</span>
                    {select}
                  </div>
                )}
              </th>
            );
          }

          return (
            <th key={column.key} className={thClass}>
              {column.label}
            </th>
          );
        })}
      </tr>
    </thead>
  );
}
