# SARIA - AAUD

Sistema web desarrollado para la **Autoridad de Aseo Urbano y Domiciliario (AAUD)** que permite gestionar incidencias, el inventario de equipos y los funcionarios de la institución desde una plataforma centralizada.

Su nombre SARIA se debe a Sistema de Administración de Recursos Institucionales y Activos.

El checkout de desarrollo de esta máquina está en `/var/www/saria`. Los comandos Docker se ejecutan desde la raíz del repositorio y no dependen de esa ruta ni del nombre de la carpeta; los nombres Compose y sus volúmenes se mantienen estables.

## Características

- Autenticación y autorización mediante JWT.
- Gestión de incidencias.
  - Crear incidencias.
  - Asignar responsables.
  - Actualizar estados.
  - Seguimiento de incidencias.

- Administración del inventario tecnológico.
- Gestión de funcionarios.
- Dashboard con indicadores y estadísticas.
- Gestión de usuarios y roles.
- Notificaciones por correo electrónico.
- API REST para la comunicación entre frontend y backend.

---

## Desarrollo local con Docker (recomendado)

El flujo principal de desarrollo usa Docker Compose y Buildx; Node.js y PostgreSQL no necesitan instalarse en el equipo. En Linux o WSL2, instala Docker Engine, Compose, Buildx y GNU Make. Desde PowerShell se pueden ejecutar los mismos comandos `docker compose` mostrados en la guía, sin Make.

```bash
cp .env.development.example .env.development
make dev
```

En el primer inicio, `make dev` crea la base `aaud_dev`, aplica las migraciones Prisma pendientes y luego inicia Vite, Node/Nodemon y el servidor de archivos local. Abre <http://localhost:5173>. El API se publica solo en `127.0.0.1:3000`; PostgreSQL no publica un puerto. Los cambios del código se reflejan mediante recarga automática.

Para preparar los permisos y crear el primer administrador local:

```bash
make seed
make create-admin
```

`make create-admin` solicita usuario, nombre y contraseña de forma interactiva; oculta la contraseña, verifica la autenticación y asigna al rol Administrador los permisos del catálogo actual. Solo acepta el PostgreSQL local del proyecto `aaud-dev` y la base `aaud_dev`. No hay credenciales de administrador predeterminadas. El seed solo inicializa permisos. Los scripts de importación de catálogos eliminados intencionalmente no se restauran: las migraciones crean las tablas, pero no incluyen datos autorizados de productos ni sinónimos.

Comandos diarios:

```bash
make status
make logs SERVICE=backend
make migrate
make test
make stop
```

La base persistente de desarrollo y `.local/dev-files/` son independientes de staging y producción. No copies credenciales ni datos institucionales a `.env.development`.

La guía operativa con instalación, staging, producción, CI, respaldos, restauración y migración de servidor está en [docs/docker/OPERATIONS.md](docs/docker/OPERATIONS.md). Conservamos la instalación manual debajo como alternativa durante la transición.

# Instalación manual heredada

El método recomendado es Docker Compose, descrito arriba. Esta instalación manual se conserva para la transición actual de Apache/PM2; no uses sus credenciales de ejemplo para producción.

## 1. Clonar el repositorio

```bash
git clone https://github.com/HiSoyRicky/SistemaAAUD.git
cd SistemaAAUD
```

## 2. Instalar dependencias

```bash
npm install
```

## 3. Configurar la base de datos

Crear una base de datos en PostgreSQL e importar la migración inicial ubicada en:

```text
apps/backend/prisma/migrations/20260319_init/migration.sql
```

También puede ejecutarse mediante Prisma si se encuentra configurado:

```bash
npx prisma migrate deploy
```

---

## 4. Variables de entorno

Crear un archivo `.env` en la raíz del proyecto.

```env
PORT=3000

# Genera un valor aleatorio de al menos 32 bytes; no reutilices este valor entre entornos.
JWT_SECRET=REEMPLAZAR_POR_UN_SECRETO_ALEATORIO

FRONTEND_BASE_URL=http://localhost:5173
API_PUBLIC_URL=http://localhost:5173
TRUST_PROXY_HOPS=1

DATABASE_URL="postgresql://usuario:contraseña@localhost:5432/aaud_system?schema=public"

MAIL_HOST=smtp.office365.com
MAIL_PORT=587
MAIL_USER=
MAIL_PASS=
```

En producción, `FRONTEND_BASE_URL` y `API_PUBLIC_URL` deben usar HTTPS; `API_PUBLIC_URL` debe ser el origen público que atiende `/api`. Mantén `.env` fuera de Git y limita su acceso (`chmod 600 .env`). Configura `TRUST_PROXY_HOPS` según el número real de proxies confiables que sobrescriben `X-Forwarded-*`.

---

## 5. Ejecutar el proyecto

Modo desarrollo:

```bash
npm run dev
```

---

# Acceso al sistema

Frontend:

```text
http://localhost:5173
```

No existe una cuenta inicial ni una contraseña de prueba predeterminada. Crea una cuenta local con `make create-admin` en Docker. La creación directa mediante el endpoint público de registro está deshabilitada.

---

# Funcionalidades

### Incidencias

- Registro de incidencias.
- Asignación de responsables.
- Seguimiento del estado.
- Historial de cambios.
- Visualización detallada.

### Inventario

- Registro de equipos.
- Administración de dispositivos.
- Consulta del inventario.
- Estado y ubicación de los equipos.

### Usuarios

- Inicio de sesión seguro.
- Gestión de usuarios.
- Control de permisos y roles.

---

# Tecnologías utilizadas

## Frontend

- React
- Vite
- React Router
- Tailwind CSS
- Axios

## Backend

- Node.js
- Express.js
- Prisma ORM
- PostgreSQL
- JSON Web Token (JWT)
- Nodemailer

---

# Estructura del proyecto

```text
apps/
├── frontend/
│   ├── src/
│   └── public/
│
└── backend/
    ├── prisma/
    └──src/
```

---

# Scripts disponibles

```bash
npm install      # Instalar dependencias
npm run dev      # Ejecutar en modo desarrollo
npm run build    # Compilar el proyecto
npm run start    # Ejecutar en producción
```

---

# Requisitos

- Node.js 20 o superior
- PostgreSQL 15 o superior
- npm 10 o superior

---

# Autor

**Ricardo Vargas**

- GitHub: https://github.com/HiSoyRicky

---

# Licencia

Este proyecto fue desarrollado con fines académicos y para uso interno de la Autoridad de Aseo Urbano y Domiciliario (AAUD).
