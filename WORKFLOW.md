# Flujo de trabajo de SARIA

El checkout local de esta máquina está en `/var/www/saria`. La ruta remota `/var/www/aaud-system` pertenece al servidor Apache/PM2 y se conserva hasta la migración definitiva. Docker Compose usa identificadores fijos (`aaud-dev`, `aaud-staging`, `aaud-prod`) y no depende del nombre o ubicación del checkout.

## Desarrollo diario con Docker

Antes de empezar, revisa el estado y conserva cualquier cambio local existente:

```bash
cd /var/www/saria
git status --short
```

En una instalación local nueva:

```bash
cp .env.development.example .env.development
chmod 600 .env.development
make dev
make seed
make create-admin
```

`make dev` inicia PostgreSQL local, aplica las migraciones pendientes y arranca Backend, Vite y Files. `make seed` ejecuta solo el seed idempotente de permisos; no carga productos ni sinónimos. `make create-admin` valida el proyecto Compose `aaud-dev` y la base `aaud_dev`, solicita credenciales de forma interactiva, oculta la contraseña, verifica el login y asigna al administrador el catálogo RBAC completo. No hay credenciales predeterminadas.

Abre <http://localhost:5173>. Antes del primer inicio se verifican los puertos 3000 y 5173; si están ocupados, el diagnóstico informa quién los usa y no termina el proceso. Vite y Nodemon recargan los cambios.

Comandos diarios:

```bash
make status
make logs SERVICE=backend
make logs SERVICE=frontend
make migrate
make seed
make test
make lint
make stop
```

La base de desarrollo y `.local/dev-files/` persisten en recursos del proyecto `aaud-dev`. No ejecutes `docker compose down -v` ni `docker volume prune`; no copies datos institucionales al entorno local ni guardes secretos en Git, argumentos de procesos o logs.

## Cambios y validación

1. Crea una rama a partir de `main` actualizado.
2. Revisa `git status` antes de modificar y conserva cambios locales sin relación.
3. Para cambios Prisma, crea una migración aditiva, no modifiques migraciones aplicadas y valida en PostgreSQL desechable con `make test`.
4. Inspecciona `git diff` y ejecuta `git diff --check`. Informa qué pruebas se ejecutaron y cuáles siguen pendientes.
5. Abre un Pull Request hacia `main` según el proceso del repositorio. No publiques imágenes ni despliegues como parte de la validación ordinaria.

La instalación manual con `npm run dev` se conserva temporalmente para compatibilidad con el trabajo existente. El flujo Docker de arriba es el recomendado para este checkout.

## Versiones e imágenes

La versión oficial corresponde al último tag Git válido `vMAJOR.MINOR.PATCH`; el campo `version` de `package.json` debe coincidir. Documentación y correcciones internas son PATCH; funcionalidad compatible es MINOR; cambios incompatibles son MAJOR.

GitHub Actions valida el código, PostgreSQL aislado y las imágenes de backend, frontend y migraciones. La publicación a GHCR requiere iniciar manualmente el workflow de Docker desde `main` o un tag SemVer y activar `publish_images`. Antes de publicar, confirma que los paquetes GHCR sean privados. Se generan etiquetas por SHA y versión; los servidores deben fijar digest, sin `latest`. Crear tags, publicar imágenes o releases requiere autorización explícita.

## Producción actual y migración futura

El servicio productivo actual conserva Apache/PM2 y la ruta `/var/www/aaud-system`. `/var/www/saria` es únicamente la ruta local. SFTP sigue desactivado y `uploadOnSave` está en `false`; no se suben automáticamente cambios locales. El despliegue manual vigente permanece en `infrastructure/deploy.sh` hasta una migración definitiva aprobada.

La preparación Docker documenta PostgreSQL externo, Apache como proxy HTTPS hacia `127.0.0.1:8080`, dominio `saria.aaud.gob.pa`, publicación privada GHCR y rollback por digest en [docs/docker/OPERATIONS.md](docs/docker/OPERATIONS.md). Esa guía no autoriza conectarse al servidor, cambiar Apache/DNS, aplicar migraciones, publicar imágenes o desplegar. La migración requiere ventana aprobada, respaldo/restauración probados, compatibilidad de esquema y una sola aplicación aceptando escrituras durante el corte.

## Flujo heredado: cambios de código y publicación

1. Revisar `git status`.
2. Ir a `main` con `git switch main`.
3. Actualizar con `git pull --ff-only origin main`.
4. Crear una rama con `git switch -c feature/nombre-del-cambio`.
5. Desarrollar y probar; usa Docker según la sección anterior.
6. Revisar `git diff` y `git status`.
7. Ejecutar validaciones pertinentes, incluyendo `make lint` y `make test`.
8. Crear commit solo cuando esté autorizado. `git add -A` y luego `git commit -m "fix: Nombre del commit"`
9. Hacer push `git push -u origin HEAD` abrir Pull Request solo cuando esté autorizado. `git switch -c fix/Nombre`
10. Después del merge, actualizar `main` con `git switch main`luego `git pull --ff-only origin main`y revisar `npm run release:check`.
11. Releases, tags y pushes requieren autorización explícita.
12. El despliegue heredado en producción usa Apache/PM2 y la ruta remota `/var/www/aaud-system`; requiere aprobación explícita y sigue separado de esta preparación Docker.

## Flujo de cambios Prisma

1. Revisar `git status`, actualizar `main` y crear una rama de trabajo.
2. Editar `apps/backend/prisma/schema.prisma` y crear la migración desde el entorno local de desarrollo.
3. Revisar el SQL generado; nunca modificar una migración que ya se aplicó.
4. Validar esquema y migración mediante `npm run prisma:validate`, `npm run prisma:generate` y `make test`.
5. Inspeccionar `git diff`, `git diff --check` y `git status`.
6. Commit, push, Pull Request y merge siguen el proceso aprobado del repositorio.
7. `prisma migrate deploy` en staging/producción requiere el procedimiento operativo aprobado; no se ejecuta desde la validación local.

La transición conserva Apache y PM2 hasta completar una migración Docker autorizada. No se activa SFTP, no se publican imágenes y no se despliega desde este flujo de trabajo.
