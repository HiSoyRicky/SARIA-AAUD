#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)"
ENVIRONMENT="${1:-}"
MODE="${2:---dry-run}"
KEEP="${AAUD_BACKUP_KEEP:-14}"
BACKUP_ROOT="${AAUD_BACKUP_DIR:-$ROOT_DIR/backups}"

if [[ ! "$ENVIRONMENT" =~ ^(dev|staging|prod)$ || ! "$KEEP" =~ ^[1-9][0-9]*$ || ! "$MODE" =~ ^(--dry-run|--apply)$ ]]; then
  echo "Uso: $0 dev|staging|prod [--dry-run|--apply]; AAUD_BACKUP_KEEP debe ser >= 1." >&2
  exit 2
fi
if [[ ! -d "$BACKUP_ROOT" || -L "$BACKUP_ROOT" ]]; then
  echo "No existe un directorio regular de respaldos: $BACKUP_ROOT" >&2
  exit 2
fi
BACKUP_ROOT="$(realpath -- "$BACKUP_ROOT")"
if [[ "$MODE" == --apply && "${AAUD_CONFIRM_BACKUP_PRUNE:-}" != 'DELETE OLD AAUD BACKUPS' ]]; then
  echo 'Para borrar, define AAUD_CONFIRM_BACKUP_PRUNE="DELETE OLD AAUD BACKUPS".' >&2
  exit 2
fi

mapfile -d '' candidates < <(find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d -name "aaud-$ENVIRONMENT-*" -print0 | sort -zr)
valid=()
for candidate in "${candidates[@]}"; do
  if [[ -L "$candidate" || ! -f "$candidate/manifest.txt" || ! -f "$candidate/SHA256SUMS" ]] || \
     ! grep -Fxq 'format=aaud-backup-v1' "$candidate/manifest.txt"; then
    echo "Omitido porque no parece un respaldo creado por este script: $candidate" >&2
    continue
  fi
  valid+=("$candidate")
done

if ((${#valid[@]} <= KEEP)); then
  printf 'Hay %s respaldos válidos; retención configurada: %s. No se selecciona ninguno.\n' "${#valid[@]}" "$KEEP"
  exit 0
fi

remove_count=$((${#valid[@]} - KEEP))
printf 'Se conservarán los %s respaldos más recientes; candidatos a borrar: %s\n' "$KEEP" "$remove_count"
for ((index=KEEP; index<${#valid[@]}; index++)); do
  candidate="${valid[$index]}"
  case "$candidate" in
    "$BACKUP_ROOT/aaud-$ENVIRONMENT-"*) ;;
    *) echo "Ruta fuera de la raíz permitida; se cancela: $candidate" >&2; exit 1 ;;
  esac
  printf '%s: %s\n' "$MODE" "$candidate"
  if [[ "$MODE" == --apply ]]; then
    rm -rf --one-file-system -- "$candidate"
  fi
done
