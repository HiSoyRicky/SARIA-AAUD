// TonerMovementsPage.jsx

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import TonerDeliveryPrint from '../../../../shared/components/Print/TonerDeliveryPrint';
import TonerMovementFilters from './TonerMovementFilters';
import TonerMovementsTable from './TonerMovementsTable';
import TonerMovementSummary from './TonerMovementSummary';
import { formatPrintDate } from './tonerMovementsModel';
import useTonerMovements from './useTonerMovements';

function TonerMovementsPage() {
  const {
    movements,
    searchInput,
    setSearchInput,
    movementType,
    setMovementType,
    from,
    setFrom,
    to,
    setTo,
    currentPage,
    setCurrentPage,
    totalPages,
    total,
    metrics,
    loading,
    exporting,
    errorMessage,
    hasFilters,
    clearFilters,
    handleExport,
  } = useTonerMovements();
  const [previewMovement, setPreviewMovement] = useState(null);
  const [pendingPrint, setPendingPrint] = useState(false);

  const navigate = useNavigate();
  const printRef = useRef(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: 'Entrega de tóner',
    onAfterPrint: () => {
      setPreviewMovement(null);
      setPendingPrint(false);
    },
  });

  const summary = useMemo(() => {
    return `${total} movimiento${total === 1 ? '' : 's'} encontrado${total === 1 ? '' : 's'}`;
  }, [total]);

  useEffect(() => {
    if (!pendingPrint || !previewMovement) return;

    setPendingPrint(false);
    handlePrint();
  }, [handlePrint, pendingPrint, previewMovement]);

  const printMovement = (movement) => {
    setPreviewMovement(movement);
    setPendingPrint(true);
  };

  return (
    <div className="w-full space-y-5">
      <TonerMovementSummary
        summary={summary}
        metrics={metrics}
        exporting={exporting}
        loading={loading}
        onExport={handleExport}
        onBack={() => navigate('/inventario/toners')}
      />

      <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
        <TonerMovementFilters
          searchInput={searchInput}
          setSearchInput={setSearchInput}
          movementType={movementType}
          setMovementType={setMovementType}
          from={from}
          setFrom={setFrom}
          to={to}
          setTo={setTo}
          hasFilters={hasFilters}
          clearFilters={clearFilters}
        />
        <TonerMovementsTable
          errorMessage={errorMessage}
          loading={loading}
          movements={movements}
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          onPrint={printMovement}
        />
      </section>

      {previewMovement && (
        <div className="fixed left-[-10000px] top-0" aria-hidden="true">
          <TonerDeliveryPrint
            ref={printRef}
            movement={previewMovement}
            fecha={formatPrintDate(previewMovement.created_at)}
          />
        </div>
      )}
    </div>
  );
}

export default TonerMovementsPage;
