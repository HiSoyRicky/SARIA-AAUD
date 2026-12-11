#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)"
BACKUP_DIR="${1:-}"
if [[ -z "$BACKUP_DIR" || ! -d "$BACKUP_DIR" ]]; then
  echo "Uso: $0 /ruta/a/un-respaldo-aaud-verificado" >&2
  exit 2
fi
if ! command -v python3 >/dev/null || ! command -v sha256sum >/dev/null; then
  echo "Se requieren python3 y sha256sum para verificar y extraer el respaldo." >&2
  exit 2
fi
BACKUP_DIR="$(realpath -- "$BACKUP_DIR")"
for file in database.dump files.tar.gz manifest.txt SHA256SUMS; do
  if [[ ! -f "$BACKUP_DIR/$file" || -L "$BACKUP_DIR/$file" ]]; then
    echo "Falta un archivo regular requerido del respaldo: $file" >&2
    exit 1
  fi
done

declare -A checksums=()
while IFS=' ' read -r digest filename extra; do
  if [[ ! "$digest" =~ ^[0-9a-fA-F]{64}$ || -n "${extra:-}" || ! "$filename" =~ ^(database\.dump|files\.tar\.gz|manifest\.txt)$ || -n "${checksums[$filename]+present}" ]]; then
    echo "SHA256SUMS no tiene el formato esperado o contiene rutas no permitidas." >&2
    exit 1
  fi
  checksums["$filename"]="$digest"
done < "$BACKUP_DIR/SHA256SUMS"
if [[ "${#checksums[@]}" -ne 3 ]]; then
  echo "SHA256SUMS debe contener exactamente database.dump, files.tar.gz y manifest.txt." >&2
  exit 1
fi
(cd "$BACKUP_DIR" && sha256sum --check SHA256SUMS)
grep -Fxq 'format=aaud-backup-v1' "$BACKUP_DIR/manifest.txt" || {
  echo "Formato de manifiesto desconocido." >&2
  exit 1
}

STAMP="$(date -u +%Y%m%dt%H%M%Sz)"
PROJECT="aaud-restore-$STAMP-$RANDOM"
RESTORE_ROOT="$ROOT_DIR/.local/restores/$PROJECT"
FILES_DIR="$RESTORE_ROOT/files"
if [[ -e "$RESTORE_ROOT" || -L "$RESTORE_ROOT" ]]; then
  echo "El destino de restauración ya existe; no se sobrescribirá: $RESTORE_ROOT" >&2
  exit 1
fi
mkdir -p -- "$FILES_DIR/uploads" "$FILES_DIR/fotos_personal"
chmod 700 "$ROOT_DIR/.local" "$ROOT_DIR/.local/restores" "$RESTORE_ROOT" "$FILES_DIR"

echo "Validando rutas del archivo de archivos y extrayendo en un directorio nuevo..."
python3 - "$BACKUP_DIR/files.tar.gz" "$FILES_DIR" <<'PY'
import os
import pathlib
import shutil
import sys
import tarfile

archive_path, destination = sys.argv[1:]
root = pathlib.Path(destination).resolve(strict=True)
with tarfile.open(archive_path, mode="r:gz") as archive:
    members = archive.getmembers()
    for member in members:
        name = pathlib.PurePosixPath(member.name)
        if name.is_absolute() or ".." in name.parts or not (member.isdir() or member.isfile()):
            raise SystemExit(f"Ruta o tipo de entrada no permitido en el tar: {member.name!r}")
        target = (root / pathlib.Path(*[part for part in name.parts if part not in ("", ".")])).resolve()
        try:
            target.relative_to(root)
        except ValueError:
            raise SystemExit(f"Entrada fuera del directorio de destino: {member.name!r}")
        if member.isdir():
            target.mkdir(mode=0o755, parents=True, exist_ok=True)
            continue
        target.parent.mkdir(mode=0o755, parents=True, exist_ok=True)
        if target.exists() or target.is_symlink():
            raise SystemExit(f"El tar contiene una ruta duplicada: {member.name!r}")
        source = archive.extractfile(member)
        if source is None:
            raise SystemExit(f"No se pudo leer una entrada del tar: {member.name!r}")
        descriptor = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o644)
        with os.fdopen(descriptor, "wb") as output, source:
            shutil.copyfileobj(source, output)
        os.chmod(target, 0o644)
PY
chmod -R u+rwX,go+rX "$FILES_DIR"

JWT_SECRET="$(python3 -c 'import secrets; print(secrets.token_hex(32))')"
write_env_value() {
  local name="$1" value="$2"
  value="${value//\\/\\\\}"
  value="${value//\"/\\\"}"
  value="${value//\$/\$\$}"
  printf '%s="%s"\n' "$name" "$value"
}
ENV_FILE="$RESTORE_ROOT/restore.env"
{
  write_env_value AAUD_RESTORE_BACKUP_DIR "$BACKUP_DIR"
  write_env_value AAUD_RESTORE_FILES_DIR "$FILES_DIR"
  write_env_value AAUD_RESTORE_JWT_SECRET "$JWT_SECRET"
  write_env_value AAUD_RESTORE_URL "http://127.0.0.1:18081"
  write_env_value AAUD_RESTORE_HTTP_PORT "18081"
  write_env_value AAUD_RESTORE_BACKEND_IMAGE "saria-aaud-backend:restore"
  write_env_value AAUD_RESTORE_FRONTEND_IMAGE "saria-aaud-frontend:restore"
} > "$ENV_FILE"
chmod 600 "$ENV_FILE"

compose=(docker compose --env-file "$ENV_FILE" --project-name "$PROJECT" \
  --file "$ROOT_DIR/infrastructure/docker/compose.restore.yaml")
VOLUME_NAME="${PROJECT}_restore_postgres_data"
if docker volume inspect "$VOLUME_NAME" >/dev/null 2>&1; then
  echo "El volumen destino ya existe; se cancela para no sobrescribirlo: $VOLUME_NAME" >&2
  exit 1
fi

echo "Iniciando una PostgreSQL nueva y aislada: $PROJECT"
"${compose[@]}" up -d --wait --wait-timeout 120 restore-db
echo "Restaurando solo dentro del volumen aislado..."
"${compose[@]}" exec -T restore-db sh -ec \
  'pg_restore --exit-on-error --no-owner --no-privileges --dbname=postgresql://aaud_restore:aaud-restore-only@127.0.0.1:5432/aaud_restore /restore/database.dump; psql --dbname=postgresql://aaud_restore:aaud-restore-only@127.0.0.1:5432/aaud_restore --tuples-only --no-align --command="SELECT current_database()"'

printf '\nRestauración aislada lista. Proyecto: %s\n' "$PROJECT"
printf 'Directorio de archivos: %s\n' "$FILES_DIR"
printf 'Config privada de esta restauración: %s\n' "$ENV_FILE"
printf 'Para levantar la aplicación con imágenes verificadas: docker compose --env-file %q --project-name %q --file %q --profile restore-app up -d backend frontend\n' \
  "$ENV_FILE" "$PROJECT" "$ROOT_DIR/infrastructure/docker/compose.restore.yaml"
printf 'Estado/fin seguro sin borrar el volumen: docker compose --env-file %q --project-name %q --file %q down\n' \
  "$ENV_FILE" "$PROJECT" "$ROOT_DIR/infrastructure/docker/compose.restore.yaml"
