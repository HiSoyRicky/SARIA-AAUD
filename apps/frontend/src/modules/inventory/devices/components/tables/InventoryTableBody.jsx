import ActionButton from '../../../../../shared/components/ui/ActionButton';

function renderInventoryCell({
  column,
  item,
  statusClasses,
  tdClass,
  assetTypeCellClass,
  assetTypeLabel,
  canEditInventory,
  onView,
  onEdit,
  onPrint,
}) {
  if (column.type === 'asset-type') {
    return (
      <td key={column.key} className={assetTypeCellClass}>
        {assetTypeLabel(item)}
      </td>
    );
  }

  if (column.type === 'real-estate') {
    return (
      <td key={column.key} className={tdClass}>
        {item.real_estate_details?.[column.field] ?? '—'}
      </td>
    );
  }

  if (column.type === 'vehicle') {
    return (
      <td key={column.key} className={tdClass}>
        {item.vehicle_details?.[column.field] || '—'}
      </td>
    );
  }

  if (column.type === 'actions') {
    return (
      <td key={column.key} className={tdClass}>
        <div className="flex h-full items-center justify-center gap-2">
          <ActionButton
            type="view"
            title="Ver detalles del equipo"
            onClick={() => item && onView(item)}
          />

          {canEditInventory && (
            <ActionButton
              type="edit"
              title="Editar equipo"
              onClick={() => item && onEdit(item)}
            />
          )}

          <ActionButton
            type="print"
            title="Imprimir equipo"
            onClick={() => item && onPrint(item)}
          />
        </div>
      </td>
    );
  }

  const className = column.key === 'tag' ? `${tdClass} ${statusClasses.text}` : tdClass;
  const value = item[column.key];
  const displayValue = column.emptyValue === '' ? value : value || column.emptyValue || '—';

  return (
    <td key={column.key} className={className}>
      {displayValue}
    </td>
  );
}

export default function InventoryTableBody({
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
}) {
  return (
    <tbody className="divide-y divide-slate-100 bg-white">
      {loading ? (
        Array.from({ length: 6 }, (_, rowIndex) => (
          <tr key={`skeleton-${rowIndex}`} aria-hidden="true">
            <td colSpan={visibleColumns.length} className="px-4 py-4">
              <div
                className="grid items-center gap-4"
                style={{
                  gridTemplateColumns: `repeat(${visibleColumns.length}, minmax(0, 1fr))`,
                }}
              >
                {visibleColumns.map((column, columnIndex) => (
                  <div
                    key={column.key}
                    className={
                      `h-4 animate-pulse rounded bg-slate-200 motion-reduce:animate-none ${
                        (rowIndex + columnIndex) % 3 === 0 ? 'w-2/3' : 'w-full'
                      }`
                    }
                  />
                ))}
              </div>
            </td>
          </tr>
        ))
      ) : paginatedItems.length === 0 ? (
        <tr>
          <td
            colSpan={visibleColumns.length}
            className="px-6 py-12 text-center text-sm text-slate-500"
          >
            No hay {isAssetScope ? 'bienes' : 'dispositivos'} para mostrar.
          </td>
        </tr>
      ) : (
        paginatedItems.map((item) => {
          const statusClasses = getStatusClasses(item.status_name);

          return (
            <tr key={item.id} className={statusClasses.row}>
              {visibleColumns.map((column) =>
                renderInventoryCell({
                  column,
                  item,
                  statusClasses,
                  tdClass,
                  assetTypeCellClass,
                  assetTypeLabel,
                  canEditInventory,
                  onView,
                  onEdit,
                  onPrint,
                })
              )}
            </tr>
          );
        })
      )}
    </tbody>
  );
}
