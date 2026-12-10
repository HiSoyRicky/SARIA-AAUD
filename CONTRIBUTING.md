# Guía de contribución

Esta guía describe cómo preparar, validar y proponer cambios para SARIA. Las instrucciones del repositorio y las autorizaciones vigentes del responsable del proyecto tienen prioridad.

## Antes de empezar

1. Lee `AGENTS.md`, `WORKFLOW.md` y la documentación del área que vas a modificar.
2. Consulta `All.md` para conocer el plan y el estado del proyecto. No lo edites salvo que el cambio solicitado incluya expresamente actualizarlo.
3. Comprueba `git status --short --branch` y conserva los cambios locales existentes. No los reviertas ni los incluyas por accidente.
4. Trabaja en una rama de funcionalidad o corrección basada en la versión de `main` acordada para la tarea. No desarrolles directamente sobre `main`.
5. Mantén el cambio acotado y añade o actualiza las pruebas y la documentación que correspondan.

## Preparar el entorno local

SARIA utiliza Docker Compose para el desarrollo recomendado. Se requiere Docker Engine con soporte para Compose y Buildx, además de `make`.

Para una instalación local nueva:

```bash
cp .env.development.example .env.development
make dev
make seed
make create-admin
```

`make create-admin` solicita las credenciales de forma interactiva y crea el administrador únicamente en la base de desarrollo local. No hay credenciales predeterminadas. Usa datos sintéticos; no copies datos institucionales ni credenciales de otros entornos.

Para el trabajo diario, los comandos principales son:

```bash
make status
make logs SERVICE=backend
make migrate
make test
make stop
```

Consulta `README.md` y `docs/docker/OPERATIONS.md` para los requisitos, servicios, comandos y resolución de problemas vigentes.

## Criterios de implementación

- Sigue los patrones existentes y modifica solo los componentes necesarios.
- El backend es la fuente de verdad para autorización RBAC y validación de datos. Los controles de interfaz no sustituyen las validaciones del servidor.
- Mantén las respuestas de API, los permisos y las reglas de negocio coherentes entre la interfaz y el backend.
- No incluyas secretos, contraseñas, archivos `.env`, datos personales ni datos institucionales en Git, imágenes, argumentos de procesos o registros.
- Conserva la compatibilidad con Docker y con el despliegue heredado Apache/PM2, salvo que la tarea autorice explícitamente modificar esa arquitectura.
- No cambies nombres o identificadores persistentes de proyectos, redes y volúmenes sin una necesidad documentada y una estrategia de compatibilidad.

## Base de datos y datos de prueba

- Para cambios de esquema, crea una migración Prisma nueva y compatible. No edites migraciones que ya se hayan aplicado.
- Usa datos sintéticos en desarrollo y pruebas. `make test` ejecuta las pruebas de integración con una base PostgreSQL desechable y aislada.
- No ejecutes migraciones, importaciones, borrados ni reconciliaciones contra producción o bases institucionales como parte de la validación ordinaria.
- Documenta cualquier cambio de esquema que requiera una operación adicional durante una actualización.

## Validaciones

Ejecuta las validaciones pertinentes al cambio antes de proponerlo. Como conjunto general:

```bash
make lint
make test
make check
make build
git diff --check
```

Si una validación no puede ejecutarse, indica cuál, por qué y qué evidencia alternativa revisaste. No declares una prueba exitosa sin haberla ejecutado y no desactives pruebas, escaneos de seguridad ni pasos de CI para hacer pasar una rama.

Antes de preparar una versión, ejecuta `npm run release:check` y verifica las reglas de versionado de `WORKFLOW.md`. La validación local no sustituye los checks requeridos del Pull Request.

## Docker y seguridad

- Mantén el funcionamiento independiente de la ruta local del repositorio.
- No elimines volúmenes ni datos persistentes para solucionar un problema. En particular, no uses `docker compose down -v` ni comandos de limpieza global como sustituto del diagnóstico.
- Conserva el aislamiento de las pruebas y no conectes contenedores de prueba a bases de datos externas.
- Comprueba que los artefactos de producción no incorporen archivos `.env`, credenciales, datos de prueba ni herramientas de desarrollo innecesarias.
- Mantén los escaneos de seguridad activos y atiende sus resultados sin aplicar actualizaciones destructivas de dependencias.

## Mensajes de commit

SARIA usa Conventional Commits. El mensaje se redacta en español; los prefijos técnicos se conservan en inglés.

```text
tipo(alcance): descripción del cambio
```

El alcance es opcional y debe identificar el módulo o componente afectado. La descripción debe comenzar con un verbo en infinitivo y explicar el cambio de forma específica y concisa.

| Tipo | Uso |
| --- | --- |
| `feat` | Implementar una funcionalidad |
| `fix` | Corregir un error |
| `refactor` | Reorganizar código sin cambiar su comportamiento funcional |
| `docs` | Actualizar documentación |
| `test` | Agregar o modificar pruebas |
| `perf` | Mejorar rendimiento |
| `chore` | Realizar mantenimiento |
| `build` | Modificar dependencias o procesos de construcción |
| `ci` | Modificar integración continua |
| `style` | Corregir formato sin cambiar la lógica |
| `security` | Reforzar controles de seguridad |
| `revert` | Revertir un cambio anterior |

Ejemplos válidos:

```text
feat(compras): implementar solicitudes de bienes
fix(inventario): corregir la clasificación patrimonial
fix(ci): limitar la confianza de Git en el contenedor de pruebas
refactor(backend): reorganizar los servicios de incidencias
docs(docker): actualizar el procedimiento de despliegue
test(postgres): agregar pruebas de concurrencia
perf(inventario): optimizar consultas y paginación
chore(deps): actualizar dependencias
build(docker): optimizar la construcción de imágenes
ci(github): validar las imágenes en el pipeline
style(frontend): ordenar imports y formato
security(auth): reforzar controles de autenticación
revert: revertir el cambio abc1234
```

Para un cambio incompatible, marca el encabezado con `!` y describe el impacto en el pie `BREAKING CHANGE`:

```text
feat(api)!: cambiar el contrato de respuesta

BREAKING CHANGE: los clientes deben actualizar el manejo del campo de respuesta.
```

Agrupa en un mismo commit solo cambios relacionados. No incluyas secretos ni información institucional sensible en mensajes, pies o descripciones.

## Pull Requests y publicación

El Pull Request debe explicar el propósito y alcance del cambio, los riesgos relevantes, los cambios de esquema o configuración y las validaciones ejecutadas con sus resultados reales. Incluye capturas cuando el cambio visual lo requiera y vincula el contexto relacionado disponible.

Resuelve las observaciones y espera a que las validaciones requeridas terminen correctamente. No omitas checks ni escaneos para aprobar el cambio.

Los commits, pushes, merges, tags, publicación de imágenes o releases y despliegues requieren autorización explícita cuando así lo establezca la tarea o el responsable del proyecto. Nunca publiques imágenes ni despliegues como consecuencia automática de una contribución local.
