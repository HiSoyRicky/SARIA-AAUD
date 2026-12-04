import Pagination from '../../../../../shared/components/ui/Pagination';

export default function InventoryTablePagination({
  currentPage,
  totalPages,
  onPageChange,
  onPageSizeChange,
  pageSize,
  showPageSize,
}) {
  return (
    <div className="border-t border-slate-200 bg-slate-50 px-4 py-3">
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={onPageChange}
      />
      {showPageSize && onPageSizeChange && (
        <label className="mt-3 flex items-center justify-center gap-2 text-xs text-slate-600">
          Registros por página
          <select
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="rounded border border-slate-300 bg-white px-2 py-1"
          >
            {[10, 20, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
