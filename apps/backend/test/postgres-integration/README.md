# Integración PostgreSQL

El comando `npm --workspace apps/backend run test:postgres` ejecuta las comprobaciones de seguridad, pruebas de concurrencia y flujos HTTP autenticados contra la API real, incluidos roles, usuarios, permisos efectivos, marcas y tóners.

El runner dedicado está en `apps/backend/scripts/run-postgres-integration.js`. El preload y la validación URL viven en `apps/backend/scripts/postgres-integration-preload.js` y `apps/backend/scripts/postgres-integration-safety.js`, fuera del árbol de descubrimiento de `node --test`.

Antes de ejecutarlo, define `AAUD_TEST_DATABASE_URL` en la sesión de terminal con una URL PostgreSQL que apunte a `localhost`, `127.0.0.1` o `::1`, y cuyo nombre de base sea exactamente `aaud_test`. La base desechable debe existir y tener aplicado el esquema del proyecto. El runner no crea bases, no aplica migraciones y no lee una URL de `DATABASE_URL` ni de `.env`; dentro del proceso de prueba fuerza `DATABASE_URL` a la URL validada y genera un `JWT_SECRET` efímero.

El harness rechaza hosts remotos, otros nombres de base, parámetros que puedan sustituir el host y la ejecución con `NODE_ENV=production`. Usa conexiones PostgreSQL independientes para mantener bloqueadas filas mientras las solicitudes API quedan visibles como sesiones esperando un lock en `pg_stat_activity`. También ejecuta flujos HTTP de autenticación/sesión, gestión de roles y usuarios, RBAC/overrides, marcas/tóners, clasificación, alta/edición de inventario, auditoría, solicitudes e incidencias.

El runner fuerza el SMTP de prueba a `127.0.0.1:1`; no puede contactar un servidor externo ni enviar correos reales. Las pruebas solo crean usuarios, catálogos y activos sintéticos, y cada suite elimina los registros y permisos que creó al terminar. Los helpers de flujos que no deben descubrirse como pruebas independientes viven en `apps/backend/scripts/postgres-integration/`.
