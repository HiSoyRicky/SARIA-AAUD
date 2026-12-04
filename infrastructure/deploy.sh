
#!/usr/bin/env bash
set -Eeuo pipefail

# ============================================================
# SARIA - AAUD
# Despliegue de producción
# ============================================================

APP_DIR=/var/www/aaud-system
FRONTEND_ROOT="$APP_DIR/shared/frontend"
RELEASES="$FRONTEND_ROOT/releases"
CURRENT="$FRONTEND_ROOT/current"
PUBLISH="$APP_DIR/infrastructure/lib/frontend-publish.cjs"

BACKUP_DIR=/var/backups/aaud-system
BACKUP_FILE="$BACKUP_DIR/predeploy_$(date +%Y%m%d_%H%M%S)_$$.backup"

SCHEMA=apps/backend/prisma/schema.prisma
PM2_NAME=aaud-backend

# Backend interno
HEALTH_URL=http://127.0.0.1:3000/health

# Frontend HTTPS institucional
HOST=saria.aaud.gob.pa
PUBLIC_URL="https://$HOST/"
SSL_CERT=/etc/apache2/ssl/saria.crt
APACHE_CONF=/etc/apache2/sites-enabled/saria.aaud.gob.pa.conf

log() {
  printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*"
}

fail() {
  log "ERROR: $*" >&2
  exit 1
}

pm2_cmd() {
  if command -v pm2 >/dev/null 2>&1; then
    pm2 "$@"
  else
    npx pm2 "$@"
  fi
}

# ============================================================
# BLOQUEO DEL DESPLIEGUE
# ============================================================

exec 9>/tmp/aaud-system-deploy.lock
flock -n 9 || fail 'Ya hay otro despliegue en curso'

for cmd in node npm npx git flock curl pg_dump apache2ctl openssl; do
  command -v "$cmd" >/dev/null 2>&1 \
    || fail "Falta comando: $cmd"
done

cd "$APP_DIR"

# ============================================================
# VALIDACIONES PREVIAS
# ============================================================

log 'Validando infraestructura...'

[[ -f "$PUBLISH" && -f infrastructure/lib/frontend-release.cjs ]] \
  || fail 'Faltan scripts de publicación'

[[ -L "$CURRENT" ]] \
  || fail 'current no existe o no es un enlace simbólico'

[[ -r "$SSL_CERT" ]] \
  || fail "No se puede leer el certificado: $SSL_CERT"

[[ -r "$APACHE_CONF" ]] \
  || fail "No se puede leer el VirtualHost: $APACHE_CONF"

[[ -r .env ]] \
  || fail 'No se encuentra el archivo .env'

node "$PUBLISH" verify "$CURRENT"

# Verificar certificado vigente y nombre del servidor.
openssl x509 -in "$SSL_CERT" -checkend 0 -noout \
  || fail 'Certificado SSL vencido'

openssl verify \
  -CAfile "$SSL_CERT" \
  -verify_hostname "$HOST" \
  "$SSL_CERT" >/dev/null \
  || fail 'Certificado SSL inválido para SARIA'

# Verificar configuración Apache.
APACHE_ROOT=$(apache2ctl -S 2>&1) \
  || fail 'No se pudo consultar Apache'

[[ "$APACHE_ROOT" == *"$HOST"* ]] \
  || fail "VirtualHost $HOST no detectado"

if ! grep -Eq \
  '^[[:space:]]*DocumentRoot[[:space:]]+/var/www/aaud-system/shared/frontend/current[[:space:]]*$' \
  "$APACHE_CONF"; then
  fail 'Apache no utiliza shared/frontend/current'
fi

# Verificar HTTPS real antes de modificar el sistema.
curl --max-time 8 -fsS \
  --cacert "$SSL_CERT" \
  --resolve "$HOST:443:127.0.0.1" \
  "$PUBLIC_URL" \
  -o /dev/null \
  || fail 'Apache HTTPS no responde correctamente'

# ============================================================
# RESPALDO DE POSTGRESQL
# ============================================================

mkdir -p "$BACKUP_DIR" "$RELEASES"

AVAILABLE_KB=$(df -Pk "$BACKUP_DIR" | awk 'NR==2 {print $4}')

[[ "$AVAILABLE_KB" -gt 512000 ]] \
  || fail 'Espacio insuficiente para respaldo'

log 'Respaldo de PostgreSQL...'

sudo -u postgres pg_dump \
  -Fc aaud_system \
  -f "$BACKUP_FILE" \
  || fail 'Falló respaldo de base de datos'

[[ -s "$BACKUP_FILE" ]] \
  || fail 'Respaldo vacío'

# ============================================================
# ACTUALIZACIÓN DEL REPOSITORIO
# ============================================================

log 'Actualizando repositorio...'

PREVIOUS_COMMIT=$(git rev-parse HEAD)

git fetch origin main
git reset --hard origin/main

git clean -fd \
  -e /shared/ \
  -e /apps/backend/public/uploads/ \
  -e /.env \
  -e /.env.backup*

CURRENT_COMMIT=$(git rev-parse HEAD)

# ============================================================
# DEPENDENCIAS Y BASE DE DATOS
# ============================================================

log 'Instalando dependencias...'

npm ci --include=dev

log 'Validando entorno de producción...'

export NODE_ENV=production

node --input-type=module <<'NODE'
import 'dotenv/config';
import { validateEnvironment } from './apps/backend/src/config/env.js';

await validateEnvironment();
console.log('Entorno de producción válido');
NODE

log 'Ejecutando migraciones...'

npx prisma migrate status --schema="$SCHEMA" || true
npx prisma migrate deploy --schema="$SCHEMA"
npx prisma generate --schema="$SCHEMA"
npx prisma validate --schema="$SCHEMA"
npx prisma migrate status --schema="$SCHEMA"

npm run prisma:seed:permissions -w apps/backend

# ============================================================
# COMPILACIÓN DEL FRONTEND
# ============================================================

log 'Compilando frontend...'

npm run build -w apps/frontend

RELEASE_NAME="release-$(date +%Y%m%d-%H%M%S)-${CURRENT_COMMIT:0:12}-$$"
RELEASE_PATH="$RELEASES/$RELEASE_NAME"

node "$PUBLISH" prepare \
  "$APP_DIR/apps/frontend/dist" \
  "$RELEASES" \
  "$RELEASE_NAME" \
  "$CURRENT"

node "$PUBLISH" verify "$RELEASE_PATH"

# ============================================================
# REINICIO DEL BACKEND
# ============================================================

log 'Reiniciando backend...'

if pm2_cmd describe "$PM2_NAME" >/dev/null 2>&1; then
  pm2_cmd restart "$PM2_NAME" --update-env
else
  pm2_cmd start apps/backend/src/Server.js \
    --name "$PM2_NAME"
fi

log 'Comprobando /health...'

BACKEND_HEALTHY=false

for i in $(seq 1 15); do

  HTTP_CODE=$(curl \
    --max-time 4 \
    -s \
    -o /dev/null \
    -w '%{http_code}' \
    "$HEALTH_URL" || true)

  if [[ "$HTTP_CODE" == 200 ]]; then
    BACKEND_HEALTHY=true
    break
  fi

  log "Health check $i/15: HTTP ${HTTP_CODE:-000}"
  sleep 3

done

if [[ "$BACKEND_HEALTHY" != true ]]; then

  pm2_cmd status
  pm2_cmd logs "$PM2_NAME" --lines 30 --nostream || true

  fail 'Backend no respondió. Frontend anterior permanece activo.'

fi

log 'Backend operativo'

# ============================================================
# PUBLICACIÓN ATÓMICA DEL FRONTEND
# ============================================================

log 'Publicando frontend...'

PREVIOUS_RELEASE=$(readlink -f "$CURRENT")

node "$PUBLISH" switch "$CURRENT" "$RELEASE_PATH"

PUBLISHED_HTML=$(mktemp)
trap 'rm -f "$PUBLISHED_HTML"' EXIT

# Verificación HTTPS con certificado y SNI correctos.
if ! curl \
    --max-time 8 \
    --cacert "$SSL_CERT" \
    --resolve "$HOST:443:127.0.0.1" \
    -fsS \
    -H "Cache-Control: no-cache" \
    "$PUBLIC_URL" \
    -o "$PUBLISHED_HTML" \
    || ! cmp -s "$PUBLISHED_HTML" "$RELEASE_PATH/index.html"; then

  log 'La publicación HTTPS no coincide. Restaurando frontend...'

  node "$PUBLISH" switch "$CURRENT" "$PREVIOUS_RELEASE" \
    || fail 'ROLLBACK MANUAL NECESARIO'

  fail 'Frontend revertido por fallo de verificación'

fi

log 'Frontend publicado y verificado correctamente'

pm2_cmd save

# ============================================================
# RESUMEN
# ============================================================

log '========================================'
log 'DESPLIEGUE SARIA COMPLETADO'
log '========================================'
log "URL: $PUBLIC_URL"
log "Commit actual: $CURRENT_COMMIT"
log "Commit anterior: $PREVIOUS_COMMIT"
log "Frontend anterior: $PREVIOUS_RELEASE"
log "Frontend nuevo: $RELEASE_PATH"
log "Backup: $BACKUP_FILE"
log '========================================'
