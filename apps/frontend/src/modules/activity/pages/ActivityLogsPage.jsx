// ActivityLogsPage.jsx

import { useCallback, useEffect, useMemo, useState } from 'react';
import Pagination from '../../../shared/components/ui/Pagination';
import { Activity } from '../services/activity.api';
import ActivityLogHeader from '../components/ActivityLogHeader';
import ActivityLogSummary from '../components/ActivityLogSummary';
import FilterBar from '../components/ActivityLogFilters';
import { LogTable } from '../components/ActivityLogTable';
import {
  DEFAULT_FILTERS,
  buildQueryParams,
  formatNumber,
  getTotal,
  getTotalPages,
  normalizeLogs,
} from '../utils/activityLogData';

export default function ActivityLogsPage() {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [stats, setStats] = useState({
    total: 0,
    creates: null,
    updates: null,
    deletes: null,
  });

  const hasFilters = useMemo(
    () => Object.values(filters).some((value) => String(value).trim() !== ''),
    [filters]
  );

  const loadLogs = useCallback(
    async ({ silent = false } = {}) => {
      try {
        if (silent) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError('');

        const response = await Activity.fetchLogs(buildQueryParams(filters, currentPage));

        const responseTotal = getTotal(response);

        setLogs(normalizeLogs(response));
        setTotal(responseTotal);
        setTotalPages(getTotalPages(response));

        /*
         * IMPORTANTE:
         * El backend debe devolver:
         *
         * summary: {
         *   CREATE: 123,
         *   UPDATE: 456,
         *   DELETE: 20
         * }
         */
        setStats({
          total: responseTotal,
          creates: response?.summary?.CREATE ?? null,
          updates: response?.summary?.UPDATE ?? null,
          deletes: response?.summary?.DELETE ?? null,
        });
      } catch (requestError) {
        console.error('Error al cargar historial:', requestError);

        setError(
          requestError?.response?.data?.message || 'No se pudo cargar el historial de actividad.'
        );

        setLogs([]);
        setTotal(0);
        setTotalPages(1);
        setStats({
          total: 0,
          creates: 0,
          updates: 0,
          deletes: 0,
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filters, currentPage]
  );

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleFilterChange = useCallback((field, value) => {
    setFilters((previous) => ({
      ...previous,
      [field]: value,
    }));

    setCurrentPage(1);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setCurrentPage(1);
  }, []);

  const handleQuickDate = useCallback((range) => {
    const now = new Date();

    const formatInputDate = (date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');

      return `${year}-${month}-${day}`;
    };

    const today = new Date(now);
    let from = new Date(now);

    if (range === '7days') {
      from.setDate(from.getDate() - 6);
    }

    if (range === '30days') {
      from.setDate(from.getDate() - 29);
    }

    if (range === 'month') {
      from = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    setFilters((previous) => ({
      ...previous,
      from: formatInputDate(from),
      to: formatInputDate(today),
    }));

    setCurrentPage(1);
  }, []);

  const handlePageChange = useCallback((page) => {
    setCurrentPage(page);

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }, []);

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <ActivityLogHeader
        loading={loading}
        refreshing={refreshing}
        onRefresh={() => loadLogs({ silent: true })}
      />

      {/* Statistics */}
      <ActivityLogSummary stats={stats} />

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <span className="font-bold">!</span>

          <div>
            <p className="font-semibold">No se pudo cargar el historial</p>

            <p className="mt-0.5 text-xs text-rose-600">{error}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <FilterBar
        filters={filters}
        total={total}
        hasFilters={hasFilters}
        onChange={handleFilterChange}
        onClear={clearFilters}
        onQuickDate={handleQuickDate}
      />

      {/* Result header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-slate-800">Actividad registrada</p>

          <p className="text-xs text-slate-400">{formatNumber(total)} registros encontrados</p>
        </div>

        <p className="text-xs text-slate-400">
          Página {currentPage} de {totalPages}
        </p>
      </div>

      {/* Table */}
      <LogTable logs={logs} loading={loading} />

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex justify-center pt-1">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </div>
      )}
    </div>
  );
}
