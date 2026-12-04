// IncidentsMonitorPage.jsx

import { useEffect, useState } from 'react';
import { formatDateWithWeekday, formatTime } from '../../../shared/utils/formatDate';
import IncidentsTechnicianChart from '../components/IncidentsTechnicianChart.jsx';
import IncidentTable from '../components/tables/IncidentTable';
import { Incidents } from '../services/incidents.api';

export default function IncidentsMonitorPage() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [time, setTime] = useState(new Date());

  const loadData = async () => {
    try {
      const data = await Incidents.fetchAll();
      setIncidents(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // Reloj
  useEffect(() => {
    const clock = setInterval(() => {
      setTime(new Date());
    }, 1000);

    return () => clearInterval(clock);
  }, []);

  // Actualización automática
  useEffect(() => {
    loadData();

    const interval = setInterval(() => {
      loadData();
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-white to-slate-200 p-4 sm:p-8">
      {/* HEADER */}
      <div className="flex flex-col items-start justify-between gap-4 mb-8 md:flex-row md:items-center">
        <div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-800">
            Monitor de Incidencias
          </h1>

          <p className="mt-2 text-lg text-slate-500">Sistema de Monitoreo de Incidencias</p>
        </div>

        <div className="min-w-0 text-left md:text-right">
          <div className="text-3xl sm:text-5xl font-bold text-slate-800">
            {formatTime(time, '-')}
          </div>

          <div className="text-lg text-slate-500">{formatDateWithWeekday(time, '-')}</div>

          <div className="flex items-center justify-start gap-2 mt-3 md:justify-end">
            <span className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></span>

            <span className="font-medium text-green-600">Actualización en tiempo real</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-lg p-3 sm:p-6 mb-8 border border-slate-200">
        <IncidentsTechnicianChart incidents={incidents} loading={loading} />
      </div>

      {/* TABLA */}
      <div className="bg-white rounded-3xl shadow-lg border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-4 border-b">
          <h2 className="text-2xl font-bold text-slate-700">Listado de Incidencias</h2>

          <span className="text-slate-500">{incidents.length} registros</span>
        </div>

        <div className="p-3 sm:p-5 overflow-auto max-h-[650px]">
          <IncidentTable
            incidents={incidents}
            visibleColumns={{
              email: false,
              actions: false,
            }}
          />
        </div>
      </div>
    </div>
  );
}
