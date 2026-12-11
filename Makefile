SHELL := /bin/bash
.DEFAULT_GOAL := help

COMPOSE ?= docker compose
ENV ?= dev
PROD_DATABASE ?= external
SERVICE ?=

ifeq ($(ENV),dev)
COMPOSE_ARGS := --env-file .env.development --project-name aaud-dev --file infrastructure/docker/compose.dev.yaml
else ifeq ($(ENV),staging)
COMPOSE_ARGS := --env-file infrastructure/docker/.env.staging --project-name aaud-staging --file infrastructure/docker/compose.prod.yaml --file infrastructure/docker/compose.staging.yaml
else ifeq ($(ENV),prod)
COMPOSE_ARGS := --env-file infrastructure/docker/.env.prod --project-name aaud-prod --file infrastructure/docker/compose.prod.yaml
ifeq ($(PROD_DATABASE),internal)
COMPOSE_ARGS += --file infrastructure/docker/compose.prod.db.yaml
else ifneq ($(PROD_DATABASE),external)
$(error PROD_DATABASE debe ser external o internal)
endif
else
$(error ENV debe ser dev, staging o prod)
endif

TEST_PROJECT ?= aaud-test-$(shell date -u +%Y%m%dt%H%M%S%N)
TEST_COMPOSE_ARGS := --env-file /dev/null --project-name $(TEST_PROJECT) --file infrastructure/docker/compose.integration.yaml
DOCKER_ROOT := .
TRIVY_IMAGE ?= aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
TRIVY_CACHE_DIR ?= /tmp/saria-trivy-cache

.PHONY: help dev stop restart logs status build deps test-image test lint check scan migrate seed create-admin backup package-backup restore restore-app restore-stop backup-prune backup-prune-apply deploy rollback

help:
	@printf '%s\n' \
	  'Desarrollo local: make dev | stop | restart | logs | status | deps | migrate | seed | create-admin' \
	  'Validación aislada: make lint | test | check | scan' \
	  'Imágenes locales: make build' \
	  'Operación por entorno: make status ENV=staging|prod [PROD_DATABASE=internal]' \
	  'Datos: make backup ENV=dev|staging|prod AAUD_DATA_DIR=/ruta AAUD_BACKUP_DIR=/ruta' \
	  'Empaquetar dump del servidor PM2: make package-backup ENV=prod AAUD_DATABASE_DUMP=/ruta/database.dump AAUD_DATA_DIR=/ruta AAUD_BACKUP_DIR=/ruta AAUD_POSTGRES_SERVER_VERSION=16.16' \
	  'Restaurar: make restore AAUD_BACKUP_PATH=/ruta/al/respaldo' \
	  'Publicar staging: AAUD_DATA_DIR=/ruta AAUD_BACKUP_DIR=/ruta make deploy ENV=staging' \
	  'Publicar producción: AAUD_CONFIRM_PRODUCTION="DEPLOY saria.aaud.gob.pa" AAUD_DATA_DIR=/ruta AAUD_BACKUP_DIR=/ruta make deploy ENV=prod' \
	  'No se ejecuta docker compose down -v desde estos comandos.'

dev:
	@if [[ "$(ENV)" != dev ]]; then echo 'make dev solo inicia el entorno dev.' >&2; exit 2; fi
	@bash infrastructure/docker/check-dev-ports.sh
	@mkdir -p .local/dev-files/uploads .local/dev-files/fotos_personal
	docker buildx build --load --file infrastructure/docker/Dockerfile.dev --target development --tag saria-aaud-dev:local .
	docker buildx build --load --file apps/frontend/Dockerfile --target files-runtime --tag saria-aaud-files:local .
	$(COMPOSE) $(COMPOSE_ARGS) up -d postgres
	$(COMPOSE) $(COMPOSE_ARGS) --profile maintenance run --rm migrate
	$(COMPOSE) $(COMPOSE_ARGS) up -d backend frontend files

stop:
	@if [[ "$(ENV)" == prod && "$${AAUD_CONFIRM_PRODUCTION:-}" != 'STOP saria.aaud.gob.pa' ]]; then echo 'Confirma con AAUD_CONFIRM_PRODUCTION="STOP saria.aaud.gob.pa".' >&2; exit 2; fi
	$(COMPOSE) $(COMPOSE_ARGS) stop

restart:
	@if [[ "$(ENV)" == prod && "$${AAUD_CONFIRM_PRODUCTION:-}" != 'RESTART saria.aaud.gob.pa' ]]; then echo 'Confirma con AAUD_CONFIRM_PRODUCTION="RESTART saria.aaud.gob.pa".' >&2; exit 2; fi
	$(COMPOSE) $(COMPOSE_ARGS) restart backend frontend

logs:
	$(COMPOSE) $(COMPOSE_ARGS) logs --tail=100 --follow $(SERVICE)

status:
	$(COMPOSE) $(COMPOSE_ARGS) ps

build:
	docker buildx build --load --file apps/backend/Dockerfile --target runtime --tag saria-aaud-backend:local $(DOCKER_ROOT)
	docker buildx build --load --file apps/backend/Dockerfile --target migrate --tag saria-aaud-migrate:local $(DOCKER_ROOT)
	docker buildx build --load --file apps/frontend/Dockerfile --target runtime --tag saria-aaud-frontend:local $(DOCKER_ROOT)
	docker buildx build --load --file apps/frontend/Dockerfile --target files-runtime --tag saria-aaud-files:local $(DOCKER_ROOT)

deps:
	@if [[ "$(ENV)" != dev ]]; then echo 'make deps solo modifica node_modules local de desarrollo.' >&2; exit 2; fi
	docker buildx build --load --file infrastructure/docker/Dockerfile.dev --target dependency-tools --tag saria-aaud-deps:local .
	$(COMPOSE) $(COMPOSE_ARGS) run --no-deps --rm deps-backend
	$(COMPOSE) $(COMPOSE_ARGS) run --no-deps --rm deps-frontend

test-image:
	docker buildx build --load --file infrastructure/docker/Dockerfile.dev --target development --tag saria-aaud-test:local .

scan: build test-image
	@set -Eeuo pipefail; \
	  mkdir -p "$(TRIVY_CACHE_DIR)"; \
	  for image in saria-aaud-backend:local saria-aaud-migrate:local saria-aaud-frontend:local saria-aaud-files:local saria-aaud-test:local; do \
	    echo "Escaneando $$image con $(TRIVY_IMAGE)"; \
	    docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v "$(TRIVY_CACHE_DIR):/root/.cache/trivy" "$(TRIVY_IMAGE)" \
	      image --scanners vuln,secret --ignore-unfixed --severity HIGH,CRITICAL --exit-code 1 "$$image"; \
	  done

lint: test-image
	@set -Eeuo pipefail; trap '$(COMPOSE) $(TEST_COMPOSE_ARGS) down >/dev/null 2>&1 || true' EXIT; \
	  $(COMPOSE) $(TEST_COMPOSE_ARGS) run --rm test node --run lint

test: test-image
	@set -Eeuo pipefail; trap '$(COMPOSE) $(TEST_COMPOSE_ARGS) down >/dev/null 2>&1 || true' EXIT; \
	  $(COMPOSE) $(TEST_COMPOSE_ARGS) run --rm test

check: lint test

migrate:
	@if [[ "$(ENV)" == prod && "$${AAUD_CONFIRM_PRODUCTION:-}" != 'MIGRATE saria.aaud.gob.pa' ]]; then echo 'Confirma con AAUD_CONFIRM_PRODUCTION="MIGRATE saria.aaud.gob.pa".' >&2; exit 2; fi
ifeq ($(ENV),dev)
	docker buildx build --load --file infrastructure/docker/Dockerfile.dev --target development --tag saria-aaud-dev:local .
	$(COMPOSE) $(COMPOSE_ARGS) --profile maintenance run --rm migrate
else
	$(COMPOSE) $(COMPOSE_ARGS) --profile maintenance run --rm migrate
endif

seed:
	@if [[ "$(ENV)" != dev ]]; then echo 'Por seguridad, seed solo está habilitado con ENV=dev.' >&2; exit 2; fi
	$(COMPOSE) $(COMPOSE_ARGS) run --rm backend node --run prisma:seed:permissions

create-admin:
	@if [[ "$(ENV)" != dev ]]; then echo 'Por seguridad, create-admin solo está habilitado con ENV=dev.' >&2; exit 2; fi
	@set -Eeuo pipefail; \
	  verify_service() { \
	    local service="$$1" ids labels; \
	    ids=( $$($(COMPOSE) $(COMPOSE_ARGS) ps -q "$$service") ); \
	    if [[ "$${#ids[@]}" -ne 1 ]]; then \
	      echo "No hay exactamente un contenedor activo para $$service en aaud-dev; inicia primero con make dev." >&2; \
	      return 1; \
	    fi; \
	    labels="$$(docker inspect --format '{{ index .Config.Labels "com.docker.compose.project" }}|{{ index .Config.Labels "com.docker.compose.service" }}' "$${ids[0]}")"; \
	    if [[ "$$labels" != "aaud-dev|$$service" ]]; then \
	      echo "El contenedor de $$service no pertenece al proyecto local aaud-dev; no se creó ningún usuario." >&2; \
	      return 1; \
	    fi; \
	  }; \
	  verify_service backend; \
	  verify_service postgres; \
	  $(COMPOSE) $(COMPOSE_ARGS) exec backend node --run admin:create

backup:
	AAUD_PROD_DATABASE="$(PROD_DATABASE)" bash infrastructure/docker/backup.sh "$(ENV)"

package-backup:
	@test -n "$${AAUD_DATABASE_DUMP:-}" -a -n "$${AAUD_DATA_DIR:-}" -a -n "$${AAUD_BACKUP_DIR:-}" -a -n "$${AAUD_POSTGRES_SERVER_VERSION:-}" || { echo 'Define AAUD_DATABASE_DUMP, AAUD_DATA_DIR, AAUD_BACKUP_DIR y AAUD_POSTGRES_SERVER_VERSION del origen.' >&2; exit 2; }
	bash infrastructure/docker/package-backup.sh "$(ENV)" "$${AAUD_DATABASE_DUMP}" "$${AAUD_DATA_DIR}" "$${AAUD_BACKUP_DIR}"

restore:
	@test -n "$${AAUD_BACKUP_PATH:-}" || { echo 'Define AAUD_BACKUP_PATH=/ruta/al/respaldo.' >&2; exit 2; }
	bash infrastructure/docker/restore.sh "$${AAUD_BACKUP_PATH}"

restore-app:
	@test -n "$${AAUD_RESTORE_ENV_FILE:-}" -a -n "$${AAUD_RESTORE_PROJECT:-}" || { echo 'Define AAUD_RESTORE_ENV_FILE y AAUD_RESTORE_PROJECT con los datos emitidos por make restore.' >&2; exit 2; }
	docker compose --env-file "$${AAUD_RESTORE_ENV_FILE}" --project-name "$${AAUD_RESTORE_PROJECT}" --file infrastructure/docker/compose.restore.yaml --profile restore-app up -d --wait --wait-timeout 240 backend frontend

restore-stop:
	@test -n "$${AAUD_RESTORE_ENV_FILE:-}" -a -n "$${AAUD_RESTORE_PROJECT:-}" || { echo 'Define AAUD_RESTORE_ENV_FILE y AAUD_RESTORE_PROJECT.' >&2; exit 2; }
	docker compose --env-file "$${AAUD_RESTORE_ENV_FILE}" --project-name "$${AAUD_RESTORE_PROJECT}" --file infrastructure/docker/compose.restore.yaml down

backup-prune:
	bash infrastructure/docker/prune-backups.sh "$(ENV)"

backup-prune-apply:
	@if [[ "$${AAUD_CONFIRM_BACKUP_PRUNE:-}" != 'DELETE OLD AAUD BACKUPS' ]]; then echo 'Confirma con AAUD_CONFIRM_BACKUP_PRUNE="DELETE OLD AAUD BACKUPS".' >&2; exit 2; fi
	AAUD_CONFIRM_BACKUP_PRUNE='DELETE OLD AAUD BACKUPS' bash infrastructure/docker/prune-backups.sh "$(ENV)" --apply

deploy:
	@if [[ "$(ENV)" == dev ]]; then echo 'Deploy requiere ENV=staging o ENV=prod.' >&2; exit 2; fi
	@if [[ "$(ENV)" == prod && "$${AAUD_CONFIRM_PRODUCTION:-}" != 'DEPLOY saria.aaud.gob.pa' ]]; then echo 'Confirma con AAUD_CONFIRM_PRODUCTION="DEPLOY saria.aaud.gob.pa".' >&2; exit 2; fi
	@if [[ "$(ENV)" == staging || ("$(ENV)" == prod && "$(PROD_DATABASE)" == internal) ]]; then $(COMPOSE) $(COMPOSE_ARGS) up -d postgres; fi
	AAUD_PROD_DATABASE="$(PROD_DATABASE)" bash infrastructure/docker/backup.sh "$(ENV)"
	$(COMPOSE) $(COMPOSE_ARGS) --profile maintenance pull backend frontend migrate
	$(COMPOSE) $(COMPOSE_ARGS) --profile maintenance run --rm migrate
	$(COMPOSE) $(COMPOSE_ARGS) up -d --wait --wait-timeout 240 backend frontend
	$(COMPOSE) $(COMPOSE_ARGS) ps

rollback:
	@if [[ "$(ENV)" != prod ]]; then echo 'Rollback de imágenes requiere ENV=prod.' >&2; exit 2; fi
	@if [[ "$${AAUD_CONFIRM_PRODUCTION:-}" != 'ROLLBACK saria.aaud.gob.pa' ]]; then echo 'Confirma con AAUD_CONFIRM_PRODUCTION="ROLLBACK saria.aaud.gob.pa".' >&2; exit 2; fi
	@test -n "$${AAUD_PREVIOUS_BACKEND_IMAGE:-}" -a -n "$${AAUD_PREVIOUS_FRONTEND_IMAGE:-}" || { echo 'Define los digest previos AAUD_PREVIOUS_BACKEND_IMAGE y AAUD_PREVIOUS_FRONTEND_IMAGE.' >&2; exit 2; }
	AAUD_BACKEND_IMAGE="$${AAUD_PREVIOUS_BACKEND_IMAGE}" AAUD_FRONTEND_IMAGE="$${AAUD_PREVIOUS_FRONTEND_IMAGE}" $(COMPOSE) $(COMPOSE_ARGS) pull backend frontend
	AAUD_BACKEND_IMAGE="$${AAUD_PREVIOUS_BACKEND_IMAGE}" AAUD_FRONTEND_IMAGE="$${AAUD_PREVIOUS_FRONTEND_IMAGE}" $(COMPOSE) $(COMPOSE_ARGS) up -d --wait --wait-timeout 240 backend frontend
