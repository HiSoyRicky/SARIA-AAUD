import { ArrowLeft, Headset, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

import IncidentForm from '../components/forms/IncidentForm';
import { Incidents } from '../services/incidents.api';

const APP_NAME = 'SARIA';

const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : null;

const CURRENT_YEAR = new Date().getFullYear();

function CreateIncidentPage() {
  const handleCreateIncident = async (payload) => {
    return Incidents.create(payload, { isPublic: true });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-slate-100">
      {/* Encabezado institucional */}
      <header className="shrink-0 bg-gradient-to-r from-slate-950 via-blue-950 to-blue-900 text-white shadow-sm">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10">
              <ShieldCheck size={22} className="text-blue-100" />
            </div>

            <div>
              <p className="text-base font-bold tracking-wider">{APP_NAME}</p>

              <p className="text-[11px] text-blue-200/70">Portal institucional</p>
            </div>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-blue-100 transition hover:bg-white/10"
          >
            <ArrowLeft size={16} />

            <span className="hidden sm:inline">Volver al inicio</span>

            <span className="sm:hidden">Volver</span>
          </Link>
        </div>
      </header>

      {/* Contenido principal */}
      <main className="flex-1 px-4 py-4 sm:px-6 sm:py-5">
        <div className="mx-auto w-full max-w-5xl">
          {/* Encabezado de la página */}
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-blue-100 text-blue-700">
              <Headset size={25} />
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-blue-700">
                Mesa de ayuda
              </p>

              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                Reportar incidencia
              </h1>

              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                Solicita asistencia al equipo de soporte técnico.
              </p>
            </div>
          </div>

          {/* Formulario */}
          <IncidentForm onSubmit={handleCreateIncident} />
        </div>
      </main>

      {/* Footer institucional */}
      <footer className="shrink-0 border-t border-white/10 bg-gradient-to-r from-slate-950 via-blue-950 to-blue-900">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-4 py-4 sm:flex-row sm:px-6">
          {/* Información institucional */}
          <div className="space-y-1.5 text-center sm:text-left">
            <p className="text-xs text-slate-300">
              © {CURRENT_YEAR} Autoridad de Aseo Urbano y Domiciliario
            </p>

            <div className="flex items-center justify-center gap-2 sm:justify-start">
              <span className="text-[11px] font-medium text-blue-200/70">{APP_NAME} - AAUD</span>

              {APP_VERSION && (
                <>
                  <span className="text-white/20">·</span>

                  <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-blue-200">
                    v{APP_VERSION}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Mesa de ayuda */}
          <div className="flex items-center gap-3">
            <Headset size={24} strokeWidth={1.7} className="shrink-0 text-blue-300" />

            <div>
              <p className="text-xs font-medium text-slate-100">Mesa de ayuda</p>

              <p className="mt-0.5 text-[11px] text-blue-200/70">Unidad de Informática</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default CreateIncidentPage;
