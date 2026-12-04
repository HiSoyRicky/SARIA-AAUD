// Footer.jsx

const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : null;

function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-white/10 bg-gradient-to-r from-slate-950 via-indigo-950 to-blue-900 text-white">
      <div className="container mx-auto px-4 py-4 text-center">
        <h3 className="text-lg font-extrabold tracking-wide">SARIA - AAUD</h3>

        <p className="mt-1 text-sm text-white/70">Autoridad de Aseo Urbano y Domiciliario</p>

        <nav className="mb-4 mt-3 space-x-4 text-sm">
          <a
            href="https://www.aaud.gob.pa/"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white/70 transition hover:text-white"
          >
            Página oficial
          </a>

          <span aria-hidden="true" className="text-gray-500">
            |
          </span>

          <a
            href="https://www.aaud.gob.pa/node/53"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white/70 transition hover:text-white"
          >
            Contacto
          </a>

          <span aria-hidden="true" className="text-gray-500">
            |
          </span>

          <a
            href="/"
            title="Ricardo Vargas - Desarrollador"
            className="text-white/70 transition hover:text-white"
          >
            Inicio
          </a>
        </nav>

        <div className="flex flex-wrap items-center justify-center gap-2 text-sm text-white/70">
          <p>&copy; {currentYear} AAUD. Todos los derechos reservados.</p>

          {APP_VERSION && (
            <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-blue-200">
              v{APP_VERSION}
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}

export default Footer;
