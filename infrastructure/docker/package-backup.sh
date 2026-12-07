#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)"
ENVIRONMENT="${1:-}"
DATABASE_DUMP="${2:-}"
DATA_DIR="${3:-}"
BACKUP_ROOT="${4:-${AAUD_BACKUP_DIR:-}}"

if [[ ! "$ENVIRONMENT" =~ ^(dev|staging|prod)$ || -z "$DATABASE_DUMP" || -z "$DATA_DIR" || -z "$BACKUP_ROOT" ]]; then
  echo "Uso: $0 dev|staging|prod /ruta/database.dump /ruta/files /ruta/backup" >&2
  echo "Define AAUD_POSTGRES_SERVER_VERSION con la versión del servidor origen." >&2
  exit 2
fi
if [[ -z "${AAUD_POSTGRES_SERVER_VERSION:-}" ]]; then
  echo "Define AAUD_POSTGRES_SERVER_VERSION con la versión de PostgreSQL del origen." >&2
  exit 2
fi
for path in "$DATABASE_DUMP" "$DATA_DIR" "$BACKUP_ROOT"; do
  if [[ -L "$path" ]]; then
    echo "No se aceptan symlinks como ruta de origen o destino: $path" >&2
    exit 2
  fi
done
if [[ ! -s "$DATABASE_DUMP" || ! -d "$DATA_DIR" || ! -d "$BACKUP_ROOT" ]]; then
  echo "El dump debe ser un archivo no vacío; archivos y destino deben existir." >&2
  exit 2
fi
if [[ "$(head -c 5 -- "$DATABASE_DUMP")" != PGDMP ]]; then
  echo "El dump no tiene la cabecera de formato custom de pg_dump (-Fc)." >&2
  exit 2
fi
DATABASE_DUMP="$(realpath -- "$DATABASE_DUMP")"
DATA_DIR="$(realpath -- "$DATA_DIR")"
BACKUP_ROOT="$(realpath -- "$BACKUP_ROOT")"
UNSUPPORTED_ENTRY="$(find "$DATA_DIR" -mindepth 1 \( -type l -o \( ! -type d -a ! -type f \) \) -print -quit)"
if [[ -n "$UNSUPPORTED_ENTRY" ]]; then
  echo "El árbol de archivos contiene enlaces o tipos especiales que no admite la restauración segura." >&2
  exit 2
fi
case "$BACKUP_ROOT/" in
  "$DATA_DIR/"*) echo "El destino de respaldos no puede estar dentro de los archivos fuente." >&2; exit 2 ;;
esac
case "$DATA_DIR/" in
  "$BACKUP_ROOT/"*) echo "Los archivos fuente no pueden estar dentro del destino de respaldos." >&2; exit 2 ;;
esac

WORK_DIR="$(mktemp -d "$BACKUP_ROOT/.aaud-package.XXXXXXXX")"
cleanup() {
  if [[ -n "${WORK_DIR:-}" && -d "$WORK_DIR" ]]; then rm -rf -- "$WORK_DIR"; fi
}
trap cleanup EXIT

cp -- "$DATABASE_DUMP" "$WORK_DIR/database.dump"
tar --create --gzip --hard-dereference --file "$WORK_DIR/files.tar.gz" --directory "$DATA_DIR" .
APP_VERSION="${AAUD_SOURCE_APP_VERSION:-$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1], encoding="utf-8"))["version"])' "$ROOT_DIR/package.json")}"
GIT_RELEASE="${AAUD_SOURCE_GIT_RELEASE:-$(git -C "$ROOT_DIR" describe --tags --always 2>/dev/null || printf 'unknown')}"
GIT_COMMIT="${AAUD_SOURCE_GIT_COMMIT:-$(git -C "$ROOT_DIR" rev-parse --short=12 HEAD 2>/dev/null || printf 'unknown')}"
for value in "$APP_VERSION" "$GIT_RELEASE" "$GIT_COMMIT" "$AAUD_POSTGRES_SERVER_VERSION"; do
  if [[ ! "$value" =~ ^[A-Za-z0-9._+-]+$ ]]; then
    echo "Los metadatos de versión solo pueden contener letras, números, punto, guion y underscore." >&2
    exit 2
  fi
done
CREATED_UTC="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
SAFE_SOURCE="${DATA_DIR//$'\n'/ }"
SAFE_SOURCE="${SAFE_SOURCE//$'\r'/ }"
cat > "$WORK_DIR/manifest.txt" <<MANIFEST
format=aaud-backup-v1
created_utc=$CREATED_UTC
environment=$ENVIRONMENT
application_version=$APP_VERSION
git_release=$GIT_RELEASE
git_commit=$GIT_COMMIT
postgres_server_version=$AAUD_POSTGRES_SERVER_VERSION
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
  echo "El destino ya existe; no se sobrescribirá: $DESTINATION" >&2
  exit 1
fi
mv -- "$WORK_DIR" "$DESTINATION"
WORK_DIR=""
printf 'Paquete de respaldo creado: %s\n' "$DESTINATION"
printf 'Verificación: (cd %q && sha256sum -c SHA256SUMS)\n' "$DESTINATION"
