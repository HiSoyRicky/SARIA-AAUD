# Docker: desarrollo, publicación, operación y migración

Esta guía describe los archivos que viven en el repositorio. La infraestructura Apache/PM2 y `infrastructure/deploy.sh` se conservan como alternativa. Ninguna configuración de esta guía se ha aplicado al servidor de producción.

El checkout local de esta máquina está en `/var/www/saria`. Ejecuta los comandos desde la raíz del repositorio; los ejemplos que usan `$PWD` siguen funcionando si el checkout cambia de ubicación.

## 1. Arquitectura

```mermaid
flowchart LR
  Browser[Usuario en red institucional] -->|HTTPS| Apache[Apache actual: TLS y proxy]
  Apache -->|127.0.0.1:8080| Nginx[Nginx frontend]
  Nginx -->|/api y /socket.io| API[Node.js backend]
  API --> DB[(PostgreSQL interno o externo)]
  Nginx --> Files[Archivos públicos heredados, solo lectura]
  API -. puertos no publicados .-> DB
```

En desarrollo, Vite reemplaza a Nginx y proxyfica `/api`, Socket.IO, `/uploads` y `/fotos_personal`. El backend usa Nodemon. La base local se llama `aaud_dev`; las pruebas PostgreSQL usan `aaud_test` en un contenedor desechable. Cada entorno tiene un nombre de proyecto y volúmenes distintos.

En producción solo el frontend publica un puerto y lo enlaza por defecto a `127.0.0.1:8080`. Apache conserva TLS y atiende `saria.aaud.gob.pa`, proxyficando hacia ese puerto después de una ventana aprobada. Backend y PostgreSQL no publican puertos al host. El ejemplo de Apache es una propuesta, no un vhost activo.

## 2. Requisitos y primer inicio local

Se necesita Docker Engine con Compose v2 y el plugin Buildx. Para ejecutar `make`, se necesita Bash y GNU Make. En Windows, se recomienda instalar Docker Desktop con integración WSL2 y ejecutar Make desde la distribución WSL. También se puede usar Docker Compose directamente desde PowerShell.

```bash
cp .env.development.example .env.development
chmod 600 .env.development
make dev
```

`make dev` comprueba primero si los puertos 3000 y 5173 están disponibles, construye la imagen local con Buildx, inicia PostgreSQL, aplica `prisma migrate deploy` y después inicia backend, Vite y el servidor estático de archivos. Si un puerto está ocupado, informa el proceso/contenedor dueño y se detiene sin terminarlo. No usa Node.js ni PostgreSQL instalados en el host. Abre <http://localhost:5173>.

El archivo de ejemplo contiene solo credenciales ficticias para desarrollo. No lo reutilices en staging o producción. Los directorios persistentes locales son:

- Base de datos: volumen Docker `dev_postgres_data` del proyecto `aaud-dev`.
- Archivos que Vite sirve durante el desarrollo: `.local/dev-files/uploads` y `.local/dev-files/fotos_personal`.
- Dependencias: volúmenes `backend_node_modules` y `frontend_node_modules`, separados del código montado.

En la primera instalación, crea permisos y el administrador local una sola vez:

```bash
make seed
make create-admin
```

`make seed` ejecuta únicamente el seed idempotente de permisos. No importa productos ni sinónimos: `d24e85b` eliminó deliberadamente esos importadores y `68e4409` dejó los datos oficiales como carga separada; las migraciones solo crean las tablas. No hay una fuente autorizada de catálogo en el repositorio para repoblarlas. No restaures aquellos scripts ni inventes esos datos.

`make create-admin` es interactivo, oculta la contraseña y se niega a ejecutar fuera de `ENV=dev`, salvo que backend y PostgreSQL pertenezcan al proyecto Compose `aaud-dev` y la conexión confirme la base `aaud_dev` del servicio `postgres`. Usa validación, bcrypt y roles existentes; crea el rol administrador canónico solo si no existe, le asigna el catálogo RBAC completo, rechaza duplicados y nunca sustituye usuarios. La prueba de integración verifica el login con bcrypt y que los permisos queden asignados. No hay credenciales iniciales predeterminadas. Después inicia sesión en <http://localhost:5173> con las credenciales que introdujiste.

Después de cambiar `package-lock.json`, ejecuta `make deps`. Los cambios de esquema requieren una migración revisada y compatible; aplica las migraciones locales con `make migrate`. No se ejecutan seeds automáticamente al arrancar.

Comandos usuales:

```bash
make status
make logs SERVICE=backend
make logs SERVICE=frontend
make restart
make stop
make test
make lint
```

`stop` conserva contenedores, redes y datos. Los comandos de este proyecto no usan `docker compose down -v`.

### PowerShell sin Make

Desde la raíz del repositorio:

```powershell
Copy-Item .env.development.example .env.development
docker compose --env-file .env.development --project-name aaud-dev -f infrastructure/docker/compose.dev.yaml up -d postgres
docker compose --env-file .env.development --project-name aaud-dev -f infrastructure/docker/compose.dev.yaml --profile maintenance run --build --rm migrate
docker compose --env-file .env.development --project-name aaud-dev -f infrastructure/docker/compose.dev.yaml up --build -d backend frontend files
```

Para consultar, detener o iniciar:

```powershell
docker compose --env-file .env.development --project-name aaud-dev -f infrastructure/docker/compose.dev.yaml ps
docker compose --env-file .env.development --project-name aaud-dev -f infrastructure/docker/compose.dev.yaml logs -f backend
docker compose --env-file .env.development --project-name aaud-dev -f infrastructure/docker/compose.dev.yaml stop
```

Las copias de respaldo y restauración usan Bash; ejecútalas desde WSL2 o Linux. No se promete compatibilidad de esos scripts con PowerShell nativo.

## 3. Pruebas aisladas

`make test` construye la imagen con Buildx y ejecuta dentro de Docker la validación Prisma, ESLint, pruebas unitarias, build Vite, migraciones y suite PostgreSQL. La base de integración:

- El servicio `test` ejecuta como `node` y monta `.git` en solo lectura. Sus variables `GIT_CONFIG_*` confían únicamente en `/workspace`, porque el UID/GID del checkout montado puede diferir del usuario del contenedor; no cambian la propiedad del repositorio ni la configuración Git del host.
- Se llama exactamente `aaud_test` y el harness rechaza otros nombres o hosts.
- Solo es accesible en la red efímera de la prueba, mediante `127.0.0.1` dentro del namespace compartido.
- Usa `tmpfs`, no tiene puerto publicado ni volumen persistente.
- Se retira al acabar la ejecución. El `down` de limpieza no usa `-v`.

CI además crea un Compose de desarrollo nuevo, valida salud de API/frontend, conectividad de PostgreSQL, migración y persistencia de un archivo tras recrear el contenedor estático y persistencia de una tabla tras recrear PostgreSQL. El job configura también un ciclo dump/checksum/restore en un proyecto Compose PostgreSQL separado. No conecta con sistemas institucionales.

Las pruebas existentes cubren flujos HTTP, autorización/RBAC, incidencias, inventario, traslados, mensajería/notificaciones, tóners y auditoría en distintos grados. Los resultados concretos de la última ejecución se informan al cerrar el cambio; configurar un test no se presenta como un test ya aprobado.

## 4. Archivos, uploads y Socket.IO

En producción `AAUD_FILES_DIR` debe apuntar a un directorio que contenga `uploads/` y `fotos_personal/`. El frontend Nginx monta esas rutas de solo lectura y no permite listado de carpetas. En desarrollo `.local/dev-files` cumple el mismo papel.

Antes de copiar archivos institucionales, el responsable debe confirmar las rutas actuales, propietarios, permisos, retención y si cada archivo está aprobado para exposición pública. La auditoría local no confirmó el directorio de archivos productivo ni un contrato real de upload. Por ello no copies carpetas completas de documentos o datos personales solo porque tengan esos nombres.

El servicio estático sirve contenido existente; no crea una API de escritura. La ruta de adjuntos de movimientos de tóners no está registrada en el router backend encontrado durante la auditoría. No se puede declarar validada una carga de archivos hasta implementar y probar esa ruta de extremo a extremo.

Socket.IO pasa por `/socket.io/` en Vite y Nginx con WebSocket upgrade. El ejemplo Apache pone esa ruta antes del proxy general. En la topología de ejemplo Apache → Nginx → Node hay dos saltos proxy: configura `TRUST_PROXY_HOPS=2`; cambia ese valor si la topología real tiene otro número de saltos confiables.

## 5. Staging

Staging usa una configuración y un proyecto separados (`aaud-staging`), una base PostgreSQL independiente, un volumen propio y el puerto local `127.0.0.1:18080`. No carga la base productiva. Usa datos sintéticos o copias debidamente anonimizadas, un secreto JWT propio y credenciales de correo que no envíen mensajes reales.

1. Copia `infrastructure/docker/.env.staging.example` como `.env.staging`.
2. Copia `.env.staging.runtime.example` a una ruta protegida del host que coincida con `AAUD_RUNTIME_ENV_FILE`.
3. Reemplaza los tres digest de imagen y crea una clave JWT de staging de al menos 32 bytes. `AAUD_STAGING_DB_PASSWORD` y `DATABASE_URL` deben coincidir; usa contraseña URL-safe o codifica caracteres reservados.
4. Asegura que `AAUD_FILES_DIR` exista con subdirectorios aprobados para staging y permisos de lectura para UID 101.
5. Valida la configuración sin arrancarla:

```bash
docker compose --env-file infrastructure/docker/.env.staging --project-name aaud-staging \
  -f infrastructure/docker/compose.prod.yaml -f infrastructure/docker/compose.staging.yaml config --quiet
```

6. Despliega una versión ya validada mediante `AAUD_DATA_DIR=/srv/saria-aaud/staging-files AAUD_BACKUP_DIR=/mnt/backup-staging/saria make deploy ENV=staging`.

La base staging conserva su volumen entre recreaciones. Para eliminar o resetearla se requiere un procedimiento autorizado, una copia válida y confirmación sobre el destino; no ejecutes `down -v`.

## 6. Preparación de producción

Producción se configura solo en el servidor, después de confirmar con el responsable de infraestructura la base de datos, rutas, proxy, secretos, permisos y ventana de cambio. El dominio previsto es `saria.aaud.gob.pa`. Los ejemplos no son valores listos para arrancar y esta guía no cambia el Apache/PM2 existente.

1. Instala Docker Engine y el plugin Compose desde la documentación oficial de [Docker Engine](https://docs.docker.com/engine/install/). Limita el acceso al socket de Docker: pertenecer al grupo `docker` equivale en la práctica a privilegios de administrador.
2. Copia `infrastructure/docker/.env.prod.example` a `.env.prod`, y `.env.prod.runtime.example` a un archivo separado protegido. Da acceso de lectura solo a la cuenta que opera Compose (`chmod 600`, propiedad revisada). No guardes estos archivos en Git, imágenes o tickets.
3. Reemplaza `AAUD_BACKEND_IMAGE`, `AAUD_MIGRATION_IMAGE` y `AAUD_FRONTEND_IMAGE` por referencias GHCR `@sha256:<digest>` de la misma publicación revisada. No uses `latest` ni una etiqueta mutable en el servidor.
4. Elige una sola base:
   - `PROD_DATABASE=external`: `DATABASE_URL` apunta a la instancia externa aprobada, con TLS/CA y reglas de red adecuadas. PostgreSQL no se añade ni publica desde Compose.
   - `PROD_DATABASE=internal`: añade `compose.prod.db.yaml`; define `AAUD_POSTGRES_DB`, usuario y contraseña en `.env.prod`, y usa en `DATABASE_URL` el host `postgres`. El servicio no publica `5432`; sus datos viven en `production_postgres_data`.
5. Define `FRONTEND_BASE_URL` y `API_PUBLIC_URL` como `https://saria.aaud.gob.pa`. Genera un JWT nuevo de alta entropía. Los hallazgos históricos de secretos descritos en `All.md` requieren que el responsable compare huellas de forma segura y rote los secretos afectados antes de la transición; no reutilices ciegamente `.env` local o valores de ejemplo.
6. Confirma la ruta de archivos con el responsable de datos; prepara `AAUD_FILES_DIR/uploads` y `AAUD_FILES_DIR/fotos_personal` solo para archivos autorizados. Nginx los monta en modo lectura.
7. Revisa y adapta, sin activar automáticamente, [apache-proxy.example.conf](../../infrastructure/docker/apache-proxy.example.conf). Requiere módulos proxy/SSL y rutas válidas a certificados gestionados. Comprueba el vhost y el WebSocket con infraestructura antes de recargar Apache.
8. Ejecuta `docker compose ... config --quiet`, inspecciona imágenes, montajes y puertos. Asegura que solo 443 llegue al proxy institucional desde las redes permitidas; 8080 se queda en loopback.

El frontend Nginx corre como UID/GID `101:101`. Como el contenedor usa filesystem de solo lectura, los `tmpfs` de `/var/cache/nginx` y `/var/run` asignan ese UID/GID y modo `0755` para que Nginx pueda crear sus temporales y PID. Compose de producción/staging y restauración incluyen estas opciones; el smoke test local debe confirmar `nginx -t` y `/healthz`.

Los Dockerfiles usan tags exactos de parche para imágenes base; la referencia de cada imagen de aplicación en despliegue debe ser por digest. Programa actualización regular de bases, escaneo y reconstrucción con cambios revisados. Antes de elegir la imagen `db-tools`, compara su versión mayor con PostgreSQL del origen; `pg_dump` no puede respaldar una instancia de versión mayor que el cliente instalado.

### Revisión de dependencias e imágenes

Ejecuta `npm audit` al revisar cambios de dependencias y `make scan` después de construir las imágenes locales. El objetivo usa Trivy oficial fijado por digest y aplica la misma política de CI: bloquea hallazgos `HIGH` y `CRITICAL` con corrección disponible. No reduce severidades ni convierte fallos del escáner en éxito. Revisa también hallazgos `MEDIUM` y `LOW` y deja evidencia cuando no haya una actualización compatible.

Las imágenes finales de backend, migración y desarrollo usan Node.js, pero eliminan npm y npx porque sus procesos de ejecución no los necesitan. La instalación de dependencias y la generación Prisma ocurren en etapas de construcción. `make deps` usa la etapa local `dependency-tools` como tarea puntual para refrescar los volúmenes `node_modules`; no la publiques ni la uses como servicio de aplicación. El contenedor de desarrollo ejecuta los scripts del paquete con `node --run`.

La imagen Nginx de archivos del entorno local se construye desde `apps/frontend/Dockerfile` y comparte la base corregida, el UID `101`, el filesystem de solo lectura y los temporales bajo `/tmp`. CI escanea backend, migración, frontend, desarrollo/pruebas y Nginx de archivos con Trivy `0.77.0` y los analizadores `vuln,secret`, igual que `make scan`. `.github/dependabot.yml` propone semanalmente actualizaciones de npm, imágenes Docker y GitHub Actions; cada PR requiere revisar compatibilidad, regeneración del lockfile, pruebas y Trivy antes de integrarse. El escaneo de secretos reduce riesgos, pero no demuestra que una imagen esté libre de cualquier dato sensible; los detectores pueden omitir formatos no reconocidos y deben complementarse con una revisión de los archivos incluidos.

Las herramientas globales del stage de construcción no se distribuyen en las imágenes finales. Por esa razón el escaneo de artefactos publicado complementa, pero no sustituye, la revisión de lockfiles, dependencias de construcción, imágenes base y avisos de npm. No apliques `npm audit fix --force` ni actualices una dependencia mayor sin validar su uso real.

#### Resultado de auditoría local — 11 de diciembre de 2026

El bloqueo inicial de Trivy venía de npm `10.9.9`, incluido en `/usr/local/lib/node_modules/npm` por la imagen Node. De allí provenían `cross-spawn@7.0.6`, `pacote`, `sigstore`, `tar` y los demás paquetes antiguos del informe; esas versiones no estaban en el `package-lock.json` de SARIA. Las imágenes Node se actualizaron y las etapas finales eliminan npm/npx y su caché. `cross-spawn` también tenía una corrección de aplicabilidad: CVE-2026-137199 afecta el manejo de `cmd.exe` en Windows; el advisory indica que Linux no está afectado, aunque el paquete antiguo igualmente se retiró de las imágenes finales.

Se subió la dependencia transitiva `unzipper` de ExcelJS a `0.12.4` para quitar el HIGH corregible y `minimatch` de Nodemon a `11.0.10`, sin cambiar esas dependencias directas de versión mayor. `npm audit` quedó con cinco avisos MEDIUM de la cadena de ExcelJS/Archiver; su sugerencia automática para eliminar toda la cadena es bajar ExcelJS a `0.3.0`, una regresión mayor que no se aplicó. El informe marca una actualización disponible para `zip-stream`, pero la consulta de resolución falló con `EAI_AGAIN` del registro npm y no se cambió el lockfile a ciegas. Trivy encontró además `glob@7.2.3` (CVE-2026-144291) únicamente en la imagen de desarrollo/pruebas, dentro de esa misma cadena; la versión corregida indicada es `14.0.6`, fuera del rango compatible que solicita Archiver. Se conserva visible para seguimiento, sin excepción ni cambio forzado.

| Imagen | Hallazgos Trivy antes | Hallazgos Trivy después | Tamaño antes → después |
| --- | --- | --- | --- |
| Backend | 1 CRITICAL, 34 HIGH, 15 MEDIUM, 1 LOW | 0 | 618.6 → 618.4 MB |
| Migraciones | 1 CRITICAL, 34 HIGH, 15 MEDIUM, 2 LOW | 0 | 875.0 → 874.4 MB |
| Frontend | 14 HIGH, 17 MEDIUM, 13 LOW | 0 | 101.8 → 112.8 MB |
| Desarrollo/pruebas | 1 CRITICAL, 35 HIGH, 16 MEDIUM, 2 LOW | 1 MEDIUM (`glob@7.2.3`) | 2.33 → 1.43 GB |
| Nginx Files | No existía como imagen propia | 0 | Nueva: 104.6 MB |

El 11 de diciembre `make scan` terminó con código 0 para las cinco imágenes propias usando `vuln,secret`: no encontró vulnerabilidades HIGH/CRITICAL ni secretos detectables por Trivy. La política sigue omitiendo vulnerabilidades sin corrección publicada.

La reconstrucción Nginx subió de tamaño porque actualiza paquetes Alpine pendientes en la imagen base; el escaneo dejó de detectar los HIGH/MEDIUM anteriores. La imagen de desarrollo/pruebas redujo cerca de 39 % al retirar npm y su caché. Se probó una imagen Prisma más pequeña de 475.6 MB y aplicó las 43 migraciones en PostgreSQL desechable, pero Trivy detectó dos HIGH en dependencias resueltas fuera del lockfile de SARIA; se descartó y se conserva Prisma desde el workspace bloqueado.

PostgreSQL es un riesgo aparte que no cubren los escaneos de imágenes propias: Compose aún usa `postgres:16.16-alpine3.24`. El análisis de esa imagen oficial reportó 1 CRITICAL, 39 HIGH, 44 MEDIUM, 16 LOW y 6 UNKNOWN, principalmente en el sistema base y `gosu`. No se añadieron excepciones ni se cambió la imagen del servicio; antes de usar PostgreSQL interno en staging o en un servidor se debe elegir y probar una imagen corregida. La configuración productiva predeterminada sigue apuntando a PostgreSQL externo.

### Migración Prisma y actualización

El backend no ejecuta migraciones al arrancar. La imagen `migrate` contiene Prisma CLI y corre como tarea independiente. `make deploy` está pensado para actualizar un staging o producción ya configurado: descarga las imágenes, crea respaldo, aplica `prisma migrate deploy`, actualiza backend/frontend y espera healthchecks.

Para producción se exige la confirmación exacta:

```bash
AAUD_CONFIRM_PRODUCTION='DEPLOY saria.aaud.gob.pa' \
AAUD_DATA_DIR=/srv/saria-aaud/files \
AAUD_BACKUP_DIR=/mnt/backup-cifrado/saria \
  make deploy ENV=prod
```

No lo ejecutes hasta aprobar la ventana, respaldos y compatibilidad de migración. Una migración Prisma puede no ser reversible; el rollback de imágenes no revierte el esquema ni los datos. Primero revisa la migración y su estrategia expand/contract con DBA. La referencia oficial describe [Compose en producción](https://docs.docker.com/compose/how-tos/production/) y `prisma migrate deploy` aplica migraciones ya versionadas, no crea una migración de desarrollo.

Los comandos `make migrate`, `make stop`, `make restart`, `make deploy` y `make rollback` piden confirmaciones textuales para operaciones de producción. Evita ejecutar `docker compose down -v`: podría borrar el volumen de base.

### Rollback

Guarda los digest actuales antes de sustituirlos. Si falla solo la aplicación y la migración es compatible hacia atrás:

```bash
AAUD_PREVIOUS_BACKEND_IMAGE='ghcr.io/hisoyricky/saria-aaud-backend@sha256:...' \
AAUD_PREVIOUS_FRONTEND_IMAGE='ghcr.io/hisoyricky/saria-aaud-frontend@sha256:...' \
AAUD_CONFIRM_PRODUCTION='ROLLBACK saria.aaud.gob.pa' \
  make rollback ENV=prod
```

Esto restaura imágenes, no datos. Si la nueva aplicación escribió datos incompatibles o la migración no admite la versión anterior, detén el tráfico y sigue un plan DBA para restaurar una pareja coherente de PostgreSQL y archivos. No restaures una base encima de otra con escrituras activas.

### Corte paralelo desde Apache/PM2

Este procedimiento prepara Docker junto al servicio vigente sin cambiarlo durante las pruebas. Requiere una ventana de cambio aprobada; ninguno de estos pasos se ha ejecutado en el servidor.

1. Valida la versión con datos sintéticos en staging, fija los tres digest, confirma el respaldo y la restauración y revisa que las migraciones sean compatibles con la versión PM2 durante el tramo de coexistencia.
2. En producción, confirma con infraestructura que `127.0.0.1:8080`, los vhosts Apache, el dominio `saria.aaud.gob.pa` y los recursos Docker del proyecto `aaud-prod` no pertenecen a otro servicio, incluido RHPLANILLA. Si algo no coincide, detén el cambio; no reasignes puertos ni nombres por cuenta propia.
3. Mantén Apache y PM2 atendiendo usuarios mientras preparas archivos de entorno y Compose. La primera instalación puede arrancar backend/frontend sin conectar al tráfico; no ejecutes migraciones mientras PM2 usa el mismo esquema salvo que DBA haya aprobado explícitamente una migración expand/contract compatible.
4. En la ventana, activa mantenimiento o pausa las escrituras, confirma que PM2 ya no acepta operaciones y crea/verifica el respaldo final. Aplica solo las migraciones aprobadas a PostgreSQL externo; el modo predeterminado de producción es `PROD_DATABASE=external` y no crea otro PostgreSQL.
5. Inicia Docker en `127.0.0.1:8080`, revisa healthchecks y ejecuta smoke tests aprobados. Mantén Apache en mantenimiento hasta confirmar que Docker es el único backend que acepta escrituras.
6. Valida la sintaxis del vhost candidato con `apache2ctl configtest`; solo después de la aprobación del responsable, cambia Apache para que `saria.aaud.gob.pa` proxyfique a `127.0.0.1:8080` y recarga Apache. Conserva el vhost previo y PM2 apagado como retorno. No cambies DNS ni certificados como parte de una prueba local.
7. Para rollback, vuelve a mantenimiento, detén Docker y confirma que no quedan escrituras pendientes antes de reactivar PM2 y el proxy anterior. Solo es seguro si el esquema y los datos siguen siendo compatibles. Si Docker ya escribió datos no compatibles, coordina con DBA la restauración/reconciliación antes de abrir PM2; nunca permitas dos aplicaciones escribiendo a la vez.

La permanencia de PostgreSQL externo reduce el cambio de infraestructura, pero no sustituye una restauración probada. Apache conserva TLS y sigue siendo el punto público; solo el proxy local cambia de PM2 al puerto 8080 de Docker.

## 7. CI y publicación de imágenes

`.github/workflows/docker.yml` ejecuta `npm ci` y luego `npm run prisma:generate` antes de la validación del esquema y `npm run check`. La validación del esquema no genera el cliente: las pruebas de backend necesitan el cliente creado desde `apps/backend/prisma/schema.prisma`. El job unitario define `DATABASE_URL` y `JWT_SECRET` sintéticos; el job PostgreSQL genera un JWT efímero en su preload. Los Dockerfiles también generan el cliente explícitamente antes de usarlo. `.dockerignore` excluye archivos dotenv en la raíz y en todos los workspaces, además de `.github`. CI inspecciona las cuatro imágenes construidas para detectar esos archivos y secretos; Trivy bloquea las imágenes publicables con hallazgos High/Critical corregibles. Las acciones usan tags de versión; los resultados de publicación entregan digest para copiar a la configuración de entorno.

En este entorno local, Docker Compose v2.40.2 y Buildx v0.38.1 están instalados, y `COMPOSE_BAKE` no está definida. La advertencia anterior provenía del workaround manual `COMPOSE_BAKE=false`, no de los archivos del repositorio. Compose marcó esa forma de desactivar Bake como obsoleta desde v2.39; no la agregues a `.env`, Makefile o CI. Este host además presenta un panic al compilar a través de Compose Bake; los comandos `make dev`, `make test` y `make build` ahora llaman Buildx directamente y luego Compose sin `--build`. Docker documenta el uso de [Compose con Bake](https://docs.docker.com/compose/how-tos/dependent-images/) y la [obsolescencia de `COMPOSE_BAKE=false`](https://github.com/docker/compose/pull/13065).

La publicación GHCR solo se habilita al iniciar manualmente el workflow en `main` o un tag `vMAJOR.MINOR.PATCH` y marcar `publish_images=true`. Ese job requiere `packages:write`; no hay job de deploy ni SSH a servidores. Verifica que los paquetes GHCR queden privados y que el repositorio tenga los permisos previstos. No se publicaron imágenes durante esta implementación.

La numeración de versiones continúa siendo la definida por los tags Git SemVer del repositorio. La automatización no crea tags ni releases y no cambia `package.json` o `CHANGELOG.md`.

## 8. Respaldo, verificación y retención

El script `infrastructure/docker/backup.sh` crea una carpeta nueva de solo acceso del operador con:

- `database.dump`: `pg_dump` formato custom, sin propietario ni grants.
- `files.tar.gz`: instantánea del directorio de archivos indicado.
- `manifest.txt`: fecha UTC, versión de aplicación, tag/commit y versión PostgreSQL.
- `SHA256SUMS`: hashes de los tres artefactos.

La operación exige que la base esté disponible desde el servicio temporal `db-tools` y que los directorios existan. Ejemplo de desarrollo:

```bash
make backup ENV=dev
```

Para staging/producción, indica las rutas verificadas explícitamente:

```bash
AAUD_DATA_DIR=/srv/saria-aaud/files \
AAUD_BACKUP_DIR=/mnt/backup-cifrado/saria \
  make backup ENV=prod
```

`AAUD_BACKUP_DIR` debe ser un filesystem de respaldos separado; verifica con `findmnt` que realmente esté montado antes de operar para evitar guardar copias en el disco raíz del mismo servidor. Prueba la restauración regularmente. No basta que `pg_dump` haya terminado: mide duración, espacio, checksums y RPO/RTO con el responsable. El backup de base y el tar de archivos no son una instantánea atómica. Pausa escrituras durante el respaldo o usa snapshots consistentes del proveedor; actualmente la auditoría no confirmó un endpoint activo de carga de archivos.

La retención es manual. `make backup-prune ENV=prod` solo muestra los candidatos y conserva los 14 más recientes por defecto. Para cambiar el número y borrar, exige revisión humana y texto exacto:

```bash
AAUD_BACKUP_KEEP=30 AAUD_CONFIRM_BACKUP_PRUNE='DELETE OLD AAUD BACKUPS' \
  make backup-prune-apply ENV=prod
```

Mantén al menos una copia cifrada fuera del host y otra fuera de la cuenta/proveedor principal, con control de acceso y prueba de descifrado. Cifra antes de transferir a almacenamiento externo (por ejemplo, con clave gestionada por la organización); separa la clave de cifrado de los artefactos y conserva una copia recuperable de ella. No se configura nube, cifrado ni borrado automático en esta entrega.

## 9. Restauración en un entorno separado

`make restore` verifica `SHA256SUMS`, exige el formato del manifiesto, rechaza rutas y enlaces peligrosos en `files.tar.gz`, extrae los archivos en una carpeta nueva y crea un proyecto Compose único con PostgreSQL en una red interna. La base destino tiene volumen nuevo; el dump se restaura sin `--clean`.

```bash
AAUD_BACKUP_PATH=/mnt/backup-cifrado/saria/aaud-prod-... make restore
```

Guarda el nombre de proyecto, `restore.env` y ruta `files` que informa el script. Por defecto solo levanta la base aislada y no tiene imágenes de la aplicación. Para una prueba funcional, edita `AAUD_RESTORE_BACKEND_IMAGE` y `AAUD_RESTORE_FRONTEND_IMAGE` en `restore.env` a los digest de la publicación compatibles con la versión de aplicación registrada en `manifest.txt`, después:

```bash
AAUD_RESTORE_PROJECT=aaud-restore-... \
AAUD_RESTORE_ENV_FILE="$PWD/.local/restores/aaud-restore-.../restore.env" \
  make restore-app
```

La web de prueba solo se publica en `127.0.0.1:18081`. Usa un JWT temporal aleatorio, un correo inerte y una base aislada. Trata el contenido como sensible: no lleves dumps institucionales a equipos locales o staging sin autorización y anonimización.

Para detener la prueba usa `make restore-stop` con las mismas dos variables. `down` conserva el volumen por diseño. Eliminar esa base aislada requiere identificar su nombre exacto, validar el respaldo fuente y una decisión expresa; nunca se automatiza `down -v`.

## 10. Migrar a otro servidor

La migración real requiere una ventana y responsables de aplicación, DBA, seguridad y red. La topología productiva actual, la conexión PostgreSQL, las rutas de archivos, el DNS/TLS y las migraciones aplicadas no se comprobaron desde este trabajo.

1. **Inventario aprobado:** registra versión/tag, arquitectura CPU, versión/encoding/collation de PostgreSQL, extensiones, tamaños, dueño y ACL de archivos, variables necesarias, certificado y proxy actual. No imprimas secretos. Decide si la nueva BD será interna o externa.
2. **Servidor nuevo:** instala Linux compatible, Docker Engine y Compose v2 desde fuentes oficiales; configura firewall, espacio, monitoreo y acceso administrativo. No expongas el socket Docker ni puertos de backend/PostgreSQL a redes públicas.
3. **Directorios y secretos:** crea `/etc/saria-aaud` solo legible por el operador y rutas persistentes. Copia secretos mediante canal institucional cifrado; crea JWT nuevo si corresponde y revisa el hallazgo histórico antes de validar login. No pegues secretos en comandos que queden en historial.
4. **Imágenes:** inicia sesión en GHCR mediante token limitado a `read:packages`, descarga los digest aprobados y verifica la arquitectura. Conserva referencias de backend, migration y frontend anterior para rollback.
5. **Prueba previa:** valida Compose, proxy/HTTPS, certificados, healthchecks y migraciones en staging con base separada y datos sintéticos. No conectes staging al DB productivo.
6. **Respaldo base:** con aprobación y pausa de escrituras, el DBA produce un dump custom y mide la versión de PostgreSQL en el servidor antiguo. `.pgpass` debe estar limitado al operador (`chmod 600`); no pongas la contraseña en argumentos ni historial:

   ```bash
   pg_dump --format=custom --no-owner --no-privileges \
     --host="$DB_HOST" --username="$DB_USER" --dbname="$DB_NAME" \
     --file="$EXPORT_DIR/database.dump"
   psql --host="$DB_HOST" --username="$DB_USER" --dbname="$DB_NAME" \
     --tuples-only --no-align --command='SHOW server_version'
   ```

   Copia el dump y los archivos aprobados mediante canal cifrado. En el servidor/operador que tiene el repositorio, genera el manifiesto y checksums sin volver a conectarse a la base antigua:

   ```bash
   AAUD_POSTGRES_SERVER_VERSION='16.16' \
   AAUD_SOURCE_APP_VERSION='1.8.0' \
   AAUD_SOURCE_GIT_RELEASE='v1.8.0' \
   AAUD_SOURCE_GIT_COMMIT='COMMIT_ORIGEN' \
   AAUD_DATABASE_DUMP=/transfer/database.dump \
   AAUD_DATA_DIR=/transfer/files \
   AAUD_BACKUP_DIR=/mnt/backup-cifrado/saria \
     make package-backup ENV=prod
   ```

   Sustituye versiones/commit por las del sistema origen y confirma que el destino de respaldo sea un filesystem montado. Compara `SHA256SUMS`; mantén intacta la fuente. `make backup` respalda una URL configurada para Docker; `make package-backup` empaqueta un dump custom ya creado para migrar desde PM2/Apache.
7. **Restauración previa:** en el servidor nuevo ejecuta `make restore` para verificar checksum y restaurar una instancia aislada. Para poblar la base destino de producción, el DBA debe confirmar primero que sea una instancia/base nueva y vacía. Con el respaldo ya verificado, ejecuta el siguiente comando en el nuevo servidor. Para PostgreSQL interno, añade el Compose de base indicado en el comentario y levanta solo ese servicio antes del restore; para PostgreSQL externo, el DBA debe crear la base vacía. El servicio `db-tools` usa la `DATABASE_URL` protegida del destino:

   ```bash
   # Elige exactamente una: internal o external.
   PROD_DATABASE=internal
   compose=(docker compose --env-file infrastructure/docker/.env.prod \
     --project-name aaud-prod --file infrastructure/docker/compose.prod.yaml)
   if [[ "$PROD_DATABASE" == internal ]]; then
     compose+=(--file infrastructure/docker/compose.prod.db.yaml)
     "${compose[@]}" up -d postgres
   fi
   "${compose[@]}" --profile tools run --rm --no-deps \
     --volume "$BACKUP_DIR:/restore:ro" db-tools sh -ec \
     'pg_restore --exit-on-error --no-owner --no-privileges --dbname="$DATABASE_URL" /restore/database.dump'
   ```

   Para PostgreSQL externo asigna `PROD_DATABASE=external` y confirma que el servidor externo ya tenga la base destino vacía. Nunca añadas `--clean` ni apuntes ese comando al servidor antiguo. `pg_dump` y `pg_restore` se describen en la [documentación oficial de PostgreSQL](https://www.postgresql.org/docs/16/app-pgdump.html) y [pg_restore](https://www.postgresql.org/docs/16/app-pgrestore.html).
8. **Archivos:** usa los archivos que `make restore` extrajo bajo `.local/restores/<proyecto>/files`. Confirma que la ruta final aprobada exista y esté vacía antes de copiar; copia sin borrar el origen:

   ```bash
   RESTORED_FILES_DIR="$PWD/.local/restores/aaud-restore-.../files"
   AAUD_FILES_DIR=/srv/saria-aaud/files
   mkdir -p "$AAUD_FILES_DIR"
   test -z "$(find "$AAUD_FILES_DIR" -mindepth 1 -print -quit)"
   cp -a "$RESTORED_FILES_DIR/." "$AAUD_FILES_DIR/"
   ```

   Conserva el manifiesto y los hashes. Revisa propietario/permisos del padre y permite lectura a UID 101 sin abrir escritura.
9. **Validación sin doble escritura:** compara el estado de migraciones y, si hay cambios pendientes aprobados para la versión nueva, aplícalos solo al destino restaurado con `PROD_DATABASE=internal|external AAUD_CONFIRM_PRODUCTION='MIGRATE saria.aaud.gob.pa' make migrate ENV=prod`. Luego inicia la aplicación sin publicar puertos nuevos:

   ```bash
   PROD_DATABASE=internal
   compose=(docker compose --env-file infrastructure/docker/.env.prod \
     --project-name aaud-prod --file infrastructure/docker/compose.prod.yaml)
   if [[ "$PROD_DATABASE" == internal ]]; then compose+=(--file infrastructure/docker/compose.prod.db.yaml); fi
   "${compose[@]}" up -d --wait backend frontend
   ```

   Comprueba login, RBAC, inventario, transferencias, incidencias, notificaciones, tóners, Socket.IO, archivos y health. No permitas que usuarios escriban en la instancia nueva aún; vigila que ninguna app de prueba envíe correo real.
10. **Corte:** baja TTL DNS con anticipación según el operador DNS. En la ventana, detén escrituras en el servidor antiguo, captura el delta final de DB y archivos, completa restauración del destino, valida y cambia proxy/DNS. Mantén el servidor antiguo detenido o en solo lectura. Nunca dejes dos aplicaciones aceptando escrituras a la vez.
11. **Observación y retorno:** monitoriza métricas/logs sin secretos, errores, sesiones y diferencias de datos. Si aún no hubo escrituras en el nuevo servidor, puedes volver al anterior mediante proxy/DNS y mantener el nuevo aislado. Si ya hubo escrituras, no reabras el anterior: primero define sincronización inversa y reconciliación con DBA para no perder cambios.
12. **Cierre:** solo después de un periodo aprobado, respaldos verificados y aceptación del responsable, decide la baja del host anterior. No borres sus datos durante la migración inicial.

Para reducir indisponibilidad, prepara y verifica una restauración inicial antes de la ventana y conserva TTL bajo. Como la aplicación no ofrece replicación/captura de cambios entre bases, el corte final necesita pausa de escrituras mientras se aplica el delta; no se promete cero downtime.

## 11. Solución de problemas

- **`POSTGRES_PASSWORD` requerido:** copia `.env.development.example` y usa explícitamente `--env-file .env.development`.
- **Backend reinicia en primer inicio:** revisa `docker compose logs backend`; `make dev` migra antes de arrancarlo. Ejecuta `make migrate` y revisa el error Prisma.
- **Módulo no encontrado tras cambiar lockfile:** ejecuta `make deps`; no borres volúmenes existentes.
- **Vite no detecta cambios en Windows:** usa el repositorio dentro del filesystem WSL2, habilita la integración Docker Desktop y conserva `CHOKIDAR_USEPOLLING`/`--legacy-watch`.
- **`/uploads` o fotos dan 404:** valida ruta, nombre y permisos de solo lectura; no asumas que hay un handler de upload backend.
- **Socket.IO falla tras el proxy:** verifica WebSocket upgrade en Apache y Nginx, el orden de `ProxyPass`, host/CORS, TLS y `TRUST_PROXY_HOPS`.
- **Prisma no conecta:** compara `DATABASE_URL` con el servicio/host real, DNS, puerto y parámetros TLS. El comando `make test` solo acepta `aaud_test` local.
- **GHCR `denied`:** valida el token `read:packages`, permisos de organización, nombre exacto del paquete y privacidad.
- **Prune propone algo inesperado:** no uses `--apply`; confirma la raíz y `AAUD_BACKUP_KEEP` y revisa manifiestos manualmente.

## 12. Límites y riesgos conocidos

- Esta implementación no se conectó al servidor ni a la base institucional, no cambia Apache/PM2, no ejecuta migraciones productivas y no publica imágenes.
- Los paths y ACL productivos de `uploads`/fotos siguen sin confirmar; Nginx los expone como archivos estáticos si se montan.
- La ruta de carga de adjuntos de tóners no está activa en el router auditado. La carga/descarga institucional completa no puede declararse validada.
- Hay un secreto JWT histórico en Git descrito sin valor en `All.md`; su uso actual requiere confirmación/rotación coordinada.
- Mantén una sola instancia backend mientras los límites de incidencias sigan en memoria por proceso y no exista coordinación de rate limit entre réplicas.
- La restauración comprobada por script es en Docker local aislado. Para migrar de PM2 a Compose, primero deben verificarse el DB real, sus migraciones y las rutas de archivos con los responsables.
- Los comandos Docker locales y CI no equivalen a una prueba en producción ni a un ejercicio de recuperación aprobado.
