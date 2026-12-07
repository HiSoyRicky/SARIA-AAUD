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

.PHONY: help dev stop restart logs status build deps test lint check migrate seed backup package-backup restore restore-app restore-stop backup-prune backup-prune-apply deploy rollback

help:
	@printf '%s\n' \
	  'Desarrollo local: make dev | stop | restart | logs | status | deps | migrate | seed' \
	  'Validación aislada: make lint | test | check' \
	  'Imágenes locales: make build' \
	  'Operación por entorno: make status ENV=staging|prod [PROD_DATABASE=internal]' \
	  'Datos: make backup ENV=dev|staging|prod AAUD_DATA_DIR=/ruta AAUD_BACKUP_DIR=/ruta' \
	  'Empaquetar dump del servidor PM2: make package-backup ENV=prod AAUD_DATABASE_DUMP=/ruta/database.dump AAUD_DATA_DIR=/ruta AAUD_BACKUP_DIR=/ruta AAUD_POSTGRES_SERVER_VERSION=16.16' \
	  'Restaurar: make restore AAUD_BACKUP_PATH=/ruta/al/respaldo' \
	  'Publicar staging: AAUD_DATA_DIR=/ruta AAUD_BACKUP_DIR=/ruta make deploy ENV=staging' \
	  'Publicar producción: AAUD_CONFIRM_PRODUCTION="DEPLOY system.aaud.local" AAUD_DATA_DIR=/ruta AAUD_BACKUP_DIR=/ruta make deploy ENV=prod' \
	  'No se ejecuta docker compose down -v desde estos comandos.'

dev:
	@if [[ "$(ENV)" != dev ]]; then echo 'make dev solo inicia el entorno dev.' >&2; exit 2; fi
	@mkdir -p .local/dev-files/uploads .local/dev-files/fotos_personal
	$(COMPOSE) $(COMPOSE_ARGS) up -d postgres
	$(COMPOSE) $(COMPOSE_ARGS) --profile maintenance run --build --rm migrate
	$(COMPOSE) $(COMPOSE_ARGS) up --build -d backend frontend files

stop:
	@if [[ "$(ENV)" == prod && "$${AAUD_CONFIRM_PRODUCTION:-}" != 'STOP system.aaud.local' ]]; then echo 'Confirma con AAUD_CONFIRM_PRODUCTION="STOP system.aaud.local".' >&2; exit 2; fi
	$(COMPOSE) $(COMPOSE_ARGS) stop

restart:
	@if [[ "$(ENV)" == prod && "$${AAUD_CONFIRM_PRODUCTION:-}" != 'RESTART system.aaud.local' ]]; then echo 'Confirma con AAUD_CONFIRM_PRODUCTION="RESTART system.aaud.local".' >&2; exit 2; fi
	$(COMPOSE) $(COMPOSE_ARGS) restart backend frontend

logs:
	$(COMPOSE) $(COMPOSE_ARGS) logs --tail=100 --follow $(SERVICE)

status:
	$(COMPOSE) $(COMPOSE_ARGS) ps

build:
	docker build --file apps/backend/Dockerfile --target runtime --tag saria-aaud-backend:local $(DOCKER_ROOT)
	docker build --file apps/backend/Dockerfile --target migrate --tag saria-aaud-migrate:local $(DOCKER_ROOT)
	docker build --file apps/frontend/Dockerfile --target runtime --tag saria-aaud-frontend:local $(DOCKER_ROOT)

deps:
	@if [[ "$(ENV)" != dev ]]; then echo 'make deps solo modifica node_modules local de desarrollo.' >&2; exit 2; fi
	$(COMPOSE) $(COMPOSE_ARGS) run --no-deps --rm backend npm ci --include=dev
	$(COMPOSE) $(COMPOSE_ARGS) run --no-deps --rm frontend npm ci --include=dev

lint:
	@set -Eeuo pipefail; trap '$(COMPOSE) $(TEST_COMPOSE_ARGS) down >/dev/null 2>&1 || true' EXIT; \
	  $(COMPOSE) $(TEST_COMPOSE_ARGS) run --build --rm test npm run lint

test:
	@set -Eeuo pipefail; trap '$(COMPOSE) $(TEST_COMPOSE_ARGS) down >/dev/null 2>&1 || true' EXIT; \
	  $(COMPOSE) $(TEST_COMPOSE_ARGS) run --build --rm test

check: lint test

migrate:
	@if [[ "$(ENV)" == prod && "$${AAUD_CONFIRM_PRODUCTION:-}" != 'MIGRATE system.aaud.local' ]]; then echo 'Confirma con AAUD_CONFIRM_PRODUCTION="MIGRATE system.aaud.local".' >&2; exit 2; fi
ifeq ($(ENV),dev)
	$(COMPOSE) $(COMPOSE_ARGS) --profile maintenance run --build --rm migrate
else
	$(COMPOSE) $(COMPOSE_ARGS) --profile maintenance run --rm migrate
endif

seed:
	@if [[ "$(ENV)" != dev ]]; then echo 'Por seguridad, seed solo está habilitado con ENV=dev.' >&2; exit 2; fi
	$(COMPOSE) $(COMPOSE_ARGS) run --rm backend npm run prisma:seed:permissions
	$(COMPOSE) $(COMPOSE_ARGS) run --rm backend npm run prisma:seed:inventory-products
	$(COMPOSE) $(COMPOSE_ARGS) run --rm backend npm run prisma:seed:inventory-product-synonyms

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
	@if [[ "$(ENV)" == prod && "$${AAUD_CONFIRM_PRODUCTION:-}" != 'DEPLOY system.aaud.local' ]]; then echo 'Confirma con AAUD_CONFIRM_PRODUCTION="DEPLOY system.aaud.local".' >&2; exit 2; fi
	@if [[ "$(ENV)" == staging || ("$(ENV)" == prod && "$(PROD_DATABASE)" == internal) ]]; then $(COMPOSE) $(COMPOSE_ARGS) up -d postgres; fi
	AAUD_PROD_DATABASE="$(PROD_DATABASE)" bash infrastructure/docker/backup.sh "$(ENV)"
	$(COMPOSE) $(COMPOSE_ARGS) --profile maintenance pull backend frontend migrate
	$(COMPOSE) $(COMPOSE_ARGS) --profile maintenance run --rm migrate
	$(COMPOSE) $(COMPOSE_ARGS) up -d --wait --wait-timeout 240 backend frontend
	$(COMPOSE) $(COMPOSE_ARGS) ps

rollback:
	@if [[ "$(ENV)" != prod ]]; then echo 'Rollback de imágenes requiere ENV=prod.' >&2; exit 2; fi
	@if [[ "$${AAUD_CONFIRM_PRODUCTION:-}" != 'ROLLBACK system.aaud.local' ]]; then echo 'Confirma con AAUD_CONFIRM_PRODUCTION="ROLLBACK system.aaud.local".' >&2; exit 2; fi
	@test -n "$${AAUD_PREVIOUS_BACKEND_IMAGE:-}" -a -n "$${AAUD_PREVIOUS_FRONTEND_IMAGE:-}" || { echo 'Define los digest previos AAUD_PREVIOUS_BACKEND_IMAGE y AAUD_PREVIOUS_FRONTEND_IMAGE.' >&2; exit 2; }
	AAUD_BACKEND_IMAGE="$${AAUD_PREVIOUS_BACKEND_IMAGE}" AAUD_FRONTEND_IMAGE="$${AAUD_PREVIOUS_FRONTEND_IMAGE}" $(COMPOSE) $(COMPOSE_ARGS) pull backend frontend
	AAUD_BACKEND_IMAGE="$${AAUD_PREVIOUS_BACKEND_IMAGE}" AAUD_FRONTEND_IMAGE="$${AAUD_PREVIOUS_FRONTEND_IMAGE}" $(COMPOSE) $(COMPOSE_ARGS) up -d --wait --wait-timeout 240 backend frontend
