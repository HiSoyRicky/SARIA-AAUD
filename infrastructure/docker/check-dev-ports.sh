#!/usr/bin/env bash
set -Eeuo pipefail

if (( $# == 0 )); then
  PROJECT=aaud-dev
  PORTS=(3000 5173)
elif (( $# == 3 )); then
  PROJECT="$1"
  PORTS=("$2" "$3")
else
  echo "Uso: $0 [PROYECTO PUERTO_BACKEND PUERTO_FRONTEND]" >&2
  exit 2
fi

if [[ ! "$PROJECT" =~ ^[[:alnum:]_-]+$ ]]; then
  echo "[dev-ports] El nombre del proyecto Compose no es válido: $PROJECT" >&2
  exit 2
fi
for port in "${PORTS[@]}"; do
  if [[ ! "$port" =~ ^[0-9]+$ ]] || (( port < 1 || port > 65535 )); then
    echo "[dev-ports] Puerto inválido: $port" >&2
    exit 2
  fi
done
readonly PROJECT

if ! command -v docker >/dev/null 2>&1; then
  echo "[dev-ports] No encuentro Docker; no puedo distinguir el proyecto $PROJECT de otros listeners." >&2
  exit 2
fi

if ! docker_rows="$(docker ps --format '{{.Names}}|{{.Label "com.docker.compose.project"}}|{{.Ports}}' 2>/dev/null)"; then
  echo "[dev-ports] No puedo consultar Docker. Revisa que el daemon esté disponible antes de iniciar desarrollo." >&2
  exit 2
fi

conflicts=0

describe_processes() {
  local port="$1" pids pid command_name found=0

  if command -v lsof >/dev/null 2>&1; then
    pids="$(lsof -nP -t -iTCP:"$port" -sTCP:LISTEN 2>/dev/null || true)"
    while IFS= read -r pid; do
      [[ "$pid" =~ ^[0-9]+$ ]] || continue
      command_name="$(ps -p "$pid" -o comm= 2>/dev/null | xargs || true)"
      printf ' PID %s%s' "$pid" "${command_name:+ ($command_name)}"
      found=1
    done <<< "$pids"
  fi

  if (( found == 0 )); then
    local details
    details="$(ss -H -ltnp "sport = :$port" 2>/dev/null || true)"
    if [[ -n "$details" ]]; then
      printf ' listener=%s' "$(printf '%s' "$details" | tr '\n' ';' | cut -c1-240)"
    else
      printf ' PID/proceso no disponible'
    fi
  fi
}

for port in "${PORTS[@]}"; do
  listeners=""
  inspectable=0

  if command -v ss >/dev/null 2>&1; then
    ss_output=""
    if ss_output="$(ss -H -ltn "sport = :$port" 2>&1)" &&
      [[ "$ss_output" != *"Cannot open netlink socket"* ]] &&
      [[ "$ss_output" != *"Operation not permitted"* ]]; then
      listeners="$ss_output"
      inspectable=1
    fi
  fi

  if (( inspectable == 0 )) && command -v lsof >/dev/null 2>&1; then
    lsof_status=0
    listeners="$(lsof -nP -iTCP:"$port" -sTCP:LISTEN 2>/dev/null)" || lsof_status=$?
    if (( lsof_status == 0 || lsof_status == 1 )); then
      inspectable=1
    fi
  fi

  if (( inspectable == 0 )); then
    echo "[dev-ports] No puedo inspeccionar el puerto $port: instala/permite ss o lsof. No iniciaré Postgres ni migraciones sin comprobarlo." >&2
    exit 2
  fi

  host_listener=0
  [[ -n "$listeners" ]] && host_listener=1
  own_container=""
  foreign_containers=()

  while IFS='|' read -r name project published_ports; do
    [[ "$published_ports" == *":$port->"* ]] || continue
    if [[ "$project" == "$PROJECT" ]]; then
      own_container+="${own_container:+, }$name"
    else
      foreign_containers+=("$name (proyecto ${project:-sin etiqueta})")
    fi
  done <<< "$docker_rows"

  if (( ${#foreign_containers[@]} > 0 )); then
    printf -v foreign_list '%s; ' "${foreign_containers[@]}"
    foreign_list="${foreign_list%; }"
    printf '[dev-ports] Puerto %s publicado por otro contenedor: %s. Libéralo o cambia su puerto antes de ejecutar make dev.\n' \
      "$port" "$foreign_list" >&2
    conflicts=1
  elif (( host_listener == 1 )) && [[ -z "$own_container" ]]; then
    printf '[dev-ports] Puerto %s ocupado por un proceso del host.' "$port" >&2
    describe_processes "$port" >&2
    printf '\nLibéralo o cambia el puerto antes de ejecutar make dev.\n' >&2
    conflicts=1
  elif [[ -n "$own_container" ]]; then
    printf '[dev-ports] Puerto %s ya pertenece al proyecto %s (%s); se reutilizará.\n' \
      "$port" "$PROJECT" "$own_container"
  else
    printf '[dev-ports] Puerto %s disponible.\n' "$port"
  fi
done

exit "$conflicts"
