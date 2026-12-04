// InventoryMovementsPage.jsx

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import TransferPrint from '../../../../shared/components/Print/DeviceTransferPrint';
import { formatDateToDDMMYYYY } from '../../../../shared/utils/formatDate';
import InventoryMovementFilters from './InventoryMovementFilters';
import InventoryMovementsTable from './InventoryMovementsTable';
import { buildTransferPreviewDevice } from './inventoryMovementsModel';
import useInventoryMovements from './useInventoryMovements';

export default function InventoryMovementsPage() {
  const navigate = useNavigate();
  const {
    rows,
    searchInput,
    setSearchInput,
    actorInput,
    setActorInput,
    action,
    setAction,
    from,
    setFrom,
    to,
    setTo,
    currentPage,
    setCurrentPage,
    totalPages,
    loading,
    clearFilters,
  } = useInventoryMovements();
  const [previewRow, setPreviewRow] = useState(null);
  const [pendingPrint, setPendingPrint] = useState(false);
  const printRef = useRef(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: 'Traslado de equipo',
    onAfterPrint: () => {
      setPreviewRow(null);
      setPendingPrint(false);
    },
  });

  const previewDevice = useMemo(() => {
    if (!previewRow) return null;
    return buildTransferPreviewDevice(previewRow);
  }, [previewRow]);

  useEffect(() => {
    if (!pendingPrint || !previewRow || !previewDevice) return;

    setPendingPrint(false);
    handlePrint();
  }, [handlePrint, pendingPrint, previewDevice, previewRow]);

  const printRow = (row) => {
    setPreviewRow(row);
    setPendingPrint(true);
  };

  return (
    <div className="p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Historial de equipos</h1>
        </div>

        <button
          type="button"
          onClick={() => navigate('/inventario/equipos')}
          className="px-3 py-2 text-sm text-gray-700 bg-gray-200 rounded hover:bg-gray-300"
        >
          Volver a Equipos
        </button>
      </div>

      <InventoryMovementFilters
        searchInput={searchInput}
        setSearchInput={setSearchInput}
        actorInput={actorInput}
        setActorInput={setActorInput}
        action={action}
        setAction={setAction}
        from={from}
        setFrom={setFrom}
        to={to}
        setTo={setTo}
        clearFilters={clearFilters}
      />

      <InventoryMovementsTable
        rows={rows}
        loading={loading}
        currentPage={currentPage}
        totalPages={totalPages}
        onPageChange={setCurrentPage}
        onPrint={printRow}
      />

      {previewRow && previewDevice && (
        <div className="fixed left-[-10000px] top-0" aria-hidden="true">
          <TransferPrint
            ref={printRef}
            device={previewDevice}
            fecha={
              previewRow?.moved_at
                ? formatDateToDDMMYYYY(previewRow.moved_at, '-')
                : formatDateToDDMMYYYY(new Date(), '-')
            }
            setDevice={() => {}}
            departments={[]}
          />
        </div>
      )}
    </div>
  );
}
