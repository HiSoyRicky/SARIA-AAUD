import { ArrowLeft, Download, FileText, PackageMinus, PackagePlus, SlidersHorizontal } from 'lucide-react';
import PropTypes from 'prop-types';

export default function TonerMovementSummary({ summary, metrics, exporting, loading, onExport, onBack }) {
  return (
    <section className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-200 bg-slate-50 px-5 py-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <FileText size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-950">Historial global de tóner</h1>
            <p className="text-sm text-slate-500">{summary}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExport}
            disabled={exporting || loading}
            className={`inline-flex h-10 items-center gap-2 rounded-md px-4 text-sm font-semibold text-white transition ${
              exporting || loading
                ? 'cursor-not-allowed bg-emerald-400'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            <Download size={16} />
            {exporting ? 'Exportando...' : 'Exportar'}
          </button>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <ArrowLeft size={16} />
            Volver
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px bg-slate-200 lg:grid-cols-4">
        <div className="bg-white px-5 py-4 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase text-slate-500">
            <SlidersHorizontal size={15} />
            Total
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-950">{metrics.total}</div>
        </div>
        <div className="bg-white px-5 py-4 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase text-emerald-600">
            <PackagePlus size={15} />
            Entradas
          </div>
          <div className="mt-2 text-3xl font-bold text-emerald-600">{metrics.IN}</div>
        </div>
        <div className="bg-white px-5 py-4 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase text-rose-600">
            <PackageMinus size={15} />
            Salidas
          </div>
          <div className="mt-2 text-3xl font-bold text-rose-600">{metrics.OUT}</div>
        </div>
        <div className="bg-white px-5 py-4 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase text-amber-600">
            <SlidersHorizontal size={15} />
            Ajustes
          </div>
          <div className="mt-2 text-3xl font-bold text-amber-600">{metrics.ADJUSTMENT}</div>
        </div>
      </div>
    </section>
  );
}

TonerMovementSummary.propTypes = {
  summary: PropTypes.string.isRequired,
  metrics: PropTypes.shape({
    total: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    IN: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    OUT: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
    ADJUSTMENT: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  }).isRequired,
  exporting: PropTypes.bool.isRequired,
  loading: PropTypes.bool.isRequired,
  onExport: PropTypes.func.isRequired,
  onBack: PropTypes.func.isRequired,
};
