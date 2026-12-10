#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)"
ENVIRONMENT="${1:-}"

if [[ ! "$ENVIRONMENT" =~ ^(dev|staging|prod)$ ]]; then
  echo "Uso: $0 dev|staging|prod" >&2
  exit 2
fi

case "$ENVIRONMENT" in
  dev)
    dev_env_file="${AAUD_DEV_ENV_FILE:-$ROOT_DIR/.env.development}"
    if [[ ! -f "$dev_env_file" ]]; then
      echo "No existe el archivo de entorno de desarrollo: $dev_env_file" >&2
      exit 2
    fi
    compose=(docker compose --env-file "$(realpath -- "$dev_env_file")" --project-name "${AAUD_DEV_PROJECT:-aaud-dev}" \
      --file "$ROOT_DIR/infrastructure/docker/compose.dev.yaml")
    if [[ -n "${AAUD_DEV_COMPOSE_OVERRIDE:-}" ]]; then
      if [[ ! -f "$AAUD_DEV_COMPOSE_OVERRIDE" ]]; then
        echo "No existe el override de Compose de desarrollo: $AAUD_DEV_COMPOSE_OVERRIDE" >&2
        exit 2
      fi
      compose+=(--file "$(realpath -- "$AAUD_DEV_COMPOSE_OVERRIDE")")
    fi
    default_data_dir="$ROOT_DIR/.local/dev-files"
    ;;
  staging)
    compose=(docker compose --env-file "$ROOT_DIR/infrastructure/docker/.env.staging" --project-name aaud-staging \
      --file "$ROOT_DIR/infrastructure/docker/compose.prod.yaml" \
      --file "$ROOT_DIR/infrastructure/docker/compose.staging.yaml")
    default_data_dir=""
    ;;
  prod)
    compose=(docker compose --env-file "$ROOT_DIR/infrastructure/docker/.env.prod" --project-name aaud-prod \
      --file "$ROOT_DIR/infrastructure/docker/compose.prod.yaml")
    if [[ "${AAUD_PROD_DATABASE:-external}" == "internal" ]]; then
      compose+=(--file "$ROOT_DIR/infrastructure/docker/compose.prod.db.yaml")
    fi
    default_data_dir=""
    ;;
esac

DATA_DIR="${AAUD_DATA_DIR:-$default_data_dir}"
BACKUP_ROOT="${AAUD_BACKUP_DIR:-$ROOT_DIR/backups}"
if [[ "$ENVIRONMENT" != dev && -z "${AAUD_BACKUP_DIR:-}" ]]; then
  echo "Define AAUD_BACKUP_DIR como un destino de respaldo separado para $ENVIRONMENT." >&2
  exit 2
fi
if [[ -z "$DATA_DIR" ]]; then
  echo "Define AAUD_DATA_DIR con el directorio de archivos persistentes de $ENVIRONMENT." >&2
  exit 2
fi
if [[ ! -d "$DATA_DIR" ]]; then
  echo "No existe el directorio de archivos a respaldar: $DATA_DIR" >&2
  exit 2
fi
if [[ "$ENVIRONMENT" != dev && ! -d "$BACKUP_ROOT" ]]; then
  echo "El destino separado de respaldos debe existir y estar montado antes de operar: $BACKUP_ROOT" >&2
  exit 2
fi
UNSUPPORTED_ENTRY="$(find "$DATA_DIR" -mindepth 1 \( -type l -o \( ! -type d -a ! -type f \) \) -print -quit)"
if [[ -n "$UNSUPPORTED_ENTRY" ]]; then
  echo "El árbol de archivos contiene enlaces o tipos especiales que no admite la restauración segura." >&2
  exit 2
fi
mkdir -p -- "$BACKUP_ROOT"
DATA_DIR="$(realpath -- "$DATA_DIR")"
BACKUP_ROOT="$(realpath -- "$BACKUP_ROOT")"
case "$BACKUP_ROOT/" in
  "$DATA_DIR/"*) echo "El destino de respaldos no puede estar dentro de los archivos fuente." >&2; exit 2 ;;
esac
case "$DATA_DIR/" in
  "$BACKUP_ROOT/"*) echo "Los archivos fuente no pueden estar dentro del destino de respaldos." >&2; exit 2 ;;
esac

WORK_DIR="$(mktemp -d "$BACKUP_ROOT/.aaud-backup.XXXXXXXX")"
cleanup() {
  if [[ -n "${WORK_DIR:-}" && -d "$WORK_DIR" ]]; then
    rm -rf -- "$WORK_DIR"
  fi
}
trap cleanup EXIT

echo "Creando dump PostgreSQL y leyendo versión del servidor..."
"${compose[@]}" --profile tools run --rm --no-deps -T \
  --user "$(id -u):$(id -g)" --volume "$WORK_DIR:/backup" \
  db-tools sh -ec ': "${DATABASE_URL:?DATABASE_URL requerida}"; pg_uri="$(printf "%s" "$DATABASE_URL" | sed -E "s/\?schema=[^&]*&/?/; s/([?&])schema=[^&]*//; s/[?&]\$//")"; pg_dump --format=custom --no-owner --no-privileges --file=/backup/database.dump "$pg_uri"; psql "$pg_uri" --tuples-only --no-align --command="SHOW server_version" > /backup/postgres-version.txt'

echo "Empaquetando archivos persistentes..."
tar --create --gzip --hard-dereference --file "$WORK_DIR/files.tar.gz" --directory "$DATA_DIR" .
POSTGRES_VERSION="$(tr -d '\r\n' < "$WORK_DIR/postgres-version.txt")"
rm -- "$WORK_DIR/postgres-version.txt"
CREATED_UTC="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
GIT_RELEASE="$(git -C "$ROOT_DIR" describe --tags --always 2>/dev/null || printf 'unknown')"
GIT_COMMIT="$(git -C "$ROOT_DIR" rev-parse --short=12 HEAD 2>/dev/null || printf 'unknown')"
APP_VERSION="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1], encoding="utf-8"))["version"])' "$ROOT_DIR/package.json")"
SAFE_SOURCE="${DATA_DIR//$'\n'/ }"
SAFE_SOURCE="${SAFE_SOURCE//$'\r'/ }"
cat > "$WORK_DIR/manifest.txt" <<MANIFEST
format=aaud-backup-v1
created_utc=$CREATED_UTC
environment=$ENVIRONMENT
application_version=$APP_VERSION
git_release=$GIT_RELEASE
git_commit=$GIT_COMMIT
postgres_server_version=$POSTGRES_VERSION
database_archive=database.dump
files_archive=files.tar.gz
files_source=$SAFE_SOURCE
MANIFEST
chmod 600 "$WORK_DIR/database.dump" "$WORK_DIR/files.tar.gz" "$WORK_DIR/manifest.txt"
(cd "$WORK_DIR" && sha256sum database.dump files.tar.gz manifest.txt > SHA256SUMS)
chmod 600 "$WORK_DIR/SHA256SUMS"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DESTINATION="$BACKUP_ROOT/aaud-$ENVIRONMENT-$STAMP-$GIT_COMMIT-$$"
if [[ -e "$DESTINATION" ]]; then
  echo "El directorio del respaldo ya existe; no se sobrescribirá: $DESTINATION" >&2
  exit 1
fi
mv -- "$WORK_DIR" "$DESTINATION"
WORK_DIR=""
printf 'Respaldo creado: %s\n' "$DESTINATION"
printf 'Verificación: (cd %q && sha256sum -c SHA256SUMS)\n' "$DESTINATION"
