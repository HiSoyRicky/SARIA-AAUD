import LogoGobNal from '@/assets/images/LogoSARIA.webp';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Headset,
  LoaderCircle,
  LockKeyhole,
  LogIn,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import useAuth from '../../../shared/hooks/useAuth';

const APP_NAME = 'SARIA';

const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : null;

const CURRENT_YEAR = new Date().getFullYear();

function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loginMode, setLoginMode] = useState('guest');
  const [retryAfter, setRetryAfter] = useState(0);
  const [showPassword, setShowPassword] = useState(false);

  const { login, isAuthenticated, mustChangePassword } = useAuth();

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const isLoginMode = loginMode === 'login';
  const isBlocked = isLoginMode && retryAfter > 0;

  // Recuperar y actualizar el bloqueo de autenticación.
  useEffect(() => {
    const updateRetryAfter = () => {
      const blockedUntil = Number(localStorage.getItem('loginBlockedUntil') || 0);

      const remaining = Math.max(0, Math.ceil((blockedUntil - Date.now()) / 1000));

      setRetryAfter(remaining);

      if (remaining === 0) {
        localStorage.removeItem('loginBlockedUntil');
      }
    };

    updateRetryAfter();

    const timer = setInterval(updateRetryAfter, 1000);

    return () => clearInterval(timer);
  }, []);

  // Gestionar sesiones expiradas.
  const sessionExpired = searchParams.get('expired') === 'true';

  useEffect(() => {
    if (sessionExpired) {
      setLoginMode('login');
      setError('Tu sesión expiró por inactividad. Inicia sesión nuevamente para continuar.');

      setSearchParams(
        (previous) => {
          const params = new URLSearchParams(previous);
          params.delete('expired');
          return params;
        },
        { replace: true }
      );
    }
  }, [sessionExpired, setSearchParams]);

  // Cambiar modalidad de acceso.
  const handleModeChange = (mode) => {
    if (loading || mode === loginMode) return;

    setLoginMode(mode);
    setError('');
    setUsername('');
    setPassword('');
    setShowPassword(false);
  };

  // Gestionar autenticación o acceso público.
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    if (!isLoginMode) {
      navigate('/crear-incidencia');
      return;
    }

    if (retryAfter > 0) return;

    setError('');
    setLoading(true);

    try {
      await login(username, password);

      localStorage.removeItem('loginBlockedUntil');
      setRetryAfter(0);
    } catch (err) {
      const responseData = err.response?.data;

      const wait = Math.max(
        0,
        Math.ceil(Number(err.retryAfter ?? responseData?.retryAfter ?? 0) || 0)
      );

      if (wait > 0) {
        localStorage.setItem('loginBlockedUntil', String(Date.now() + wait * 1000));

        setRetryAfter(wait);
      }

      setError(
        responseData?.error || err.message || 'Error al iniciar sesión. Verifica tus credenciales.'
      );
    } finally {
      setLoading(false);
    }
  };

  const formatRetryTime = () => {
    const minutes = Math.floor(retryAfter / 60);
    const seconds = String(retryAfter % 60).padStart(2, '0');

    return `${minutes}:${seconds}`;
  };

  if (isAuthenticated) {
    return <Navigate to={mustChangePassword ? '/cambiar-contraseña' : '/dashboard'} replace />;
  }

  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-blue-900">
      {/* Elementos decorativos del fondo */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-40 -top-40 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl" />

        <div className="absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-blue-400/10 blur-3xl" />

        <div
          className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage:
              'linear-gradient(#ffffff 1px, transparent 1px), linear-gradient(90deg, #ffffff 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      {/* Contenido principal */}
      <section className="relative z-10 flex flex-1 items-center justify-center px-4 py-4 sm:py-8 [@media(max-height:800px)]:py-3">
        <div className="w-full max-w-md overflow-hidden rounded-2xl border border-white/20 bg-white shadow-2xl shadow-black/20">
          {/* Identidad institucional */}
          <div className="px-6 py-4 sm:pb-6 sm:pt-8 [@media(max-height:800px)]:py-3">
            <img
              src={LogoGobNal}
              alt="Autoridad de Aseo Urbano y Domiciliario"
              className="mx-auto h-36 w-auto max-w-full object-contain"
            />
          </div>

          <div className="px-6 sm:px-8">
            <div className="border-t border-slate-100" />
          </div>

          {/* Selector de modalidad */}
          <div className="px-6 pt-4 sm:pt-6 [@media(max-height:800px)]:pt-3">
            <div
              role="group"
              aria-label="Modalidad de acceso"
              className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
            >
              <button
                type="button"
                disabled={loading}
                aria-pressed={!isLoginMode}
                onClick={() => handleModeChange('guest')}
                className={`flex items-center justify-center gap-2 rounded-lg px-2 py-3 text-xs font-semibold transition-all sm:text-sm ${
                  !isLoginMode
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Headset size={17} />
                Reportar incidencia
              </button>

              <button
                type="button"
                disabled={loading}
                aria-pressed={isLoginMode}
                onClick={() => handleModeChange('login')}
                className={`flex items-center justify-center gap-2 rounded-lg px-2 py-3 text-xs font-semibold transition-all sm:text-sm ${
                  isLoginMode
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <LogIn size={17} />
                Iniciar sesión
              </button>
            </div>
          </div>

          {/* Formulario principal */}
          <form onSubmit={handleSubmit} className="space-y-4 px-6 pb-7 pt-6 sm:px-8">
            {isLoginMode ? (
              <>
                {/* Acceso autenticado */}
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Bienvenido de nuevo</h2>

                  <p className="mt-1 text-sm text-slate-500">
                    Ingresa tus credenciales para acceder al sistema.
                  </p>
                </div>

                {/* Usuario */}
                <div>
                  <label
                    htmlFor="username"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Usuario
                  </label>

                  <div className="relative">
                    <UserRound
                      size={18}
                      aria-hidden="true"
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      type="text"
                      id="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Ingresa tu usuario"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      disabled={loading || isBlocked}
                      required
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* Contraseña */}
                <div>
                  <label
                    htmlFor="password"
                    className="mb-2 block text-sm font-medium text-slate-700"
                  >
                    Contraseña
                  </label>

                  <div className="relative">
                    <LockKeyhole
                      size={18}
                      aria-hidden="true"
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />

                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Ingresa tu contraseña"
                      autoComplete="current-password"
                      disabled={loading || isBlocked}
                      required
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 py-3 pl-11 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 disabled:opacity-60"
                    />

                    <button
                      type="button"
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((visible) => !visible)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Acceso público */}
                <div>
                  <h2 className="text-xl font-bold text-slate-900">¿Necesitas asistencia?</h2>

                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Reporta una incidencia y recibe atención del equipo de soporte técnico.
                  </p>
                </div>

                {/* Información de soporte */}
                <div className="flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                    <Headset size={23} />
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-slate-800">Mesa de ayuda</h3>

                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      No necesitas una cuenta para reportar una incidencia.
                    </p>
                  </div>
                </div>
              </>
            )}

            {/* Mensajes de error */}
            {isLoginMode && error && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                <AlertCircle size={19} className="mt-0.5 shrink-0" />

                <p className="leading-relaxed">{error}</p>
              </div>
            )}

            {/* Bloqueo temporal */}
            {isBlocked && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800"
              >
                <LockKeyhole size={18} className="mt-0.5 shrink-0" />

                <div>
                  <p className="font-semibold">Acceso temporalmente bloqueado</p>

                  <p className="mt-1 text-xs">Vuelve a intentarlo en {formatRetryTime()}.</p>
                </div>
              </div>
            )}

            {/* Botón principal */}
            <button
              type="submit"
              disabled={loading || isBlocked}
              className="group flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/30 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-400 disabled:shadow-none"
            >
              {loading ? (
                <>
                  <LoaderCircle size={19} className="animate-spin" />
                  Iniciando sesión...
                </>
              ) : isBlocked ? (
                <>
                  <LockKeyhole size={18} />
                  Espera {formatRetryTime()}
                </>
              ) : (
                <>
                  {isLoginMode ? <LogIn size={18} /> : <Headset size={18} />}

                  {isLoginMode ? 'Iniciar sesión' : 'Reportar incidencia'}
                </>
              )}
            </button>
          </form>

          {/* Footer de la tarjeta */}
          <div className="flex items-center justify-center gap-2 border-t border-slate-100 bg-slate-50 px-4 py-4">
            <ShieldCheck size={15} className="text-slate-400" />

            <span className="text-xs text-slate-500">Plataforma de gestión institucional</span>
          </div>
        </div>
      </section>

      {/* Footer general */}
      <footer className="relative z-10 px-4 pb-6 pt-4 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-blue-100/80">
          <span>
            © {CURRENT_YEAR} {APP_NAME} - AAUD
          </span>

          {APP_VERSION && (
            <>
              <span className="text-blue-300/50">-</span>

              <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-blue-200">
                v{APP_VERSION}
              </span>
            </>
          )}
        </div>

        <p className="mt-2 text-xs text-blue-200/50">Unidad de Informática</p>
      </footer>
    </main>
  );
}

export default LoginPage;
