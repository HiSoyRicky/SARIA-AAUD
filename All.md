# DESARROLLO - Plan maestro AAUD

Documento vivo y fuente principal de referencia: qué se requiere, qué existe, qué se hizo y qué falta.

Actualizado: 2026-12-10. Este documento incluye la auditoría local y el estado de la implementación Docker descrito en la sección 15. No se consultaron bases institucionales ni producción, no se modificó el servidor, no se aplicaron migraciones productivas y no se publicaron imágenes. Las pruebas de Docker usaron bases y archivos sintéticos; el stack persistente `aaud-dev` y sus volúmenes existentes se conservaron.

## 1. Requisitos funcionales

**Gobierno del inventario**

- Bienes Patrimoniales administra todos los bienes de la institución.
- Informática administra únicamente los bienes tecnológicos (equipos conocidos por `devices`).

**Almacén y compras**

- Almacén recibe factura, orden de compra, bien y detalles. Si el bien fue directo al departamento, se agrega el recibido conforme.
- Almacén llama al departamento solicitante para retirar lo recibido y envía memo de recepciones a Bienes Patrimoniales.
- Bienes Patrimoniales confirma la llegada y plaquea desde la llegada a Almacén. En urgencias, el plaqueo puede hacerse en el destino.
- Las salidas usan orden de entrega de materiales con cantidad, código y detalle del bien.
- AAUD conserva su propio historial de entradas y salidas; ISTMO imprime una hoja de salida, pero no sustituye ese historial.
- Compras requiere memo/acuse final cuando el proveedor presentó cuentas, y acta de aceptación final entre Almacén y Compras.
- Caja menuda compra artículos sin código.
- Despacho de llantas registra a qué vehículo se destinan. Captación de Datos maneja insumos de llantas, mantenimiento, talleres y flota pesada.

## 2. Arquitectura

Tres mundos separados:

1. **Bienes institucionales (`inventory_items`)**: tabla central de todos los bienes plaqueables. Administrada por Bienes Patrimoniales.
2. **Extensiones 1:1 por tipo de bien**:
   - `inventory_item_devices`: activos tecnológicos (equipo, marca, modelo, serie, IP). Poblada.
   - `inventory_item_vehicles`, `inventory_item_properties`, `inventory_item_real_estate`: creadas, sin datos.
3. **Almacén (`warehouse_*`)**: consumibles por stock y movimientos. No son activos plaqueables.

`devices` sigue siendo catálogo tecnológico y no se convierte en catálogo universal.

**Legacy en transición (no eliminar todavía):** `bd_inventory`, `inventory_devices` y `legacy_inventory_map` (`bd_inventory_id` → `item_id`).

### Alcance por rol

- Con `inventory_assets.manage_all` el alcance es total. Lo tienen el rol Bienes Patrimoniales y Administrador (`*.*`).
- Sin ese permiso el alcance es tecnológico: solo bienes con extensión de dispositivo. Una acción fuera de alcance responde 403 `INVENTORY_OUT_OF_SCOPE` en backend. El listado de traslados aplica el mismo alcance.
- Supuesto a confirmar: "Informática" corresponde a los roles Técnico y Consultor, que no tienen `manage_all`.

### Rol Bienes Patrimoniales (id 8)

21 permisos asignados: `inventory.read`, `inventory.update`, `inventory.update_location`, `inventory.update_department`, `inventory.update_assignee`, `inventory.update_administrative_area`, `inventory.update_condition`, `inventory_assets.manage_all`, `inventory_transfers.read_own`, `inventory_transfers.create`, `inventory_transfers.read_all`, `inventory_transfers.review`, `inventory_classification_rules.read`, `ubications.read`, `departments.read`, `status.read`, `devices.read`, `brands.read`, `models.read`, `admin.panel.read`, `inventory.create`.

`inventory.create` permite dar de alta bienes. El alta es un solo formulario: el tipo de bien se deriva de la regla del equipo seleccionado. Sin `manage_all` solo se pueden dar de alta bienes tecnológicos.

### Vehículos: esquema propuesto (NO IMPLEMENTADO)

El inventario central ya tiene `inventory_item_vehicles` con placa, chasis, motor, tipo de vehículo, combustible y millaje. El primer avance agrega a esa extensión marca, modelo, año de modelo y serie; también agrega número catastral a `inventory_item_real_estate`, que ya guarda dirección, área y ubicación geográfica. El DTO y el detalle del activo ya pueden mostrar esos datos. Las extensiones siguen sin captura/escritura desde el formulario y no hay datos cargados.

| Dato de la hoja                                              | Destino propuesto                                                                      | Nota                                                                                                                                   |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Marbete                                                      | `inventory_items.tag`                                                                  | Texto, conservando ceros iniciales (p. ej. `005001`).                                                                                  |
| Cuenta contable                                              | Campo contable general por definir                                                     | No confundir con clasificación patrimonial. `120403` en la hoja no es la clasificación asignable `12040302` para equipo de transporte. |
| Serie                                                        | Campo de serie de vehículo por definir                                                 | La hoja muestra `NA`; convertir a nulo solo si significa “sin dato”.                                                                   |
| Marca / modelo                                               | `inventory_item_vehicles.make` / `.model`                                              | Texto por ahora, separado de los catálogos tecnológicos ligados a `devices`; evaluar catálogo de automotores luego.                    |
| Año de modelo                                                | `inventory_item_vehicles.model_year`                                                   | Entero opcional; falta validar rango.                                                                                                  |
| Estatus del activo                                           | `inventory_items.id_status` y/o `id_condition`                                         | “Buena/BUENO” parece condición, no estado operativo; confirmar el mapeo con catálogos oficiales.                                       |
| Fecha de adquisición, orden de compra y valor de adquisición | Registro financiero/adquisición común del bien (por diseñar)                           | No son exclusivos de vehículos. Usar decimal monetario, no `Float`.                                                                    |
| Fecha de despacho                                            | Campo patrimonial por definir                                                          | Aclarar si significa entrega inicial o despacho de almacén; no asumir que equivale a `transferdate`.                                   |
| Depreciación, valor en libros, avalúo y revalúo              | Historial financiero/valuaciones común (por diseñar)                                   | Definir periodicidad, fórmula, fecha de corte, fuente y cómo conservar histórico.                                                      |
| Placa, motor y chasis                                        | `inventory_item_vehicles.plate`, `.engine`, `.chassis`                                 | Ya existen en esquema; detalle visual disponible, faltan captura y validación.                                                         |
| Datos del terreno                                            | `inventory_item_real_estate.cadastral_number`, `.address`, `.area_m2`, `.location_geo` | Número catastral agregado; los otros campos ya existían. DTO/detalle disponibles, faltan captura y validación.                         |

**Siguiente tramo:** (1) integrar campos en alta/edición y validación del servidor; (2) resolver clasificación genérica `VEHICLE/VEHICLES/12040302` y `PROPERTY/PROPERTIES` con selección entre las clasificaciones asignables de terreno; (3) extender tabla, filtros, exportación e historial; (4) confirmar significado de cuenta contable, fechas y columnas financieras; (5) diseñar ese historial común; (6) preparar importación idempotente que preserve marbetes y normalice `ND`/`NA`/vacíos con reglas explícitas; (7) validar en copia antes de cargar datos reales.

**Avance 2026-10-20:** migración aditiva pendiente `20261020110000_vehicle_land_details`; Prisma schema y DTO incluyen campos de vehículo/terreno; el modal de detalle muestra datos existentes. No se aplicó la migración ni se añadió captura/escritura.

Cada vehículo seguirá siendo un `inventory_items` con extensión 1:1, ubicación/departamento/estado compartidos y datos de matrícula en `inventory_item_vehicles`. La regla de clasificación deberá usar tipo `VEHICLE`, extensión `VEHICLES` y clasificación `12040302` (equipo de transporte); la cuenta `120403` se guardará por separado.

## 3. Estado por fase

| Fase                                    | Estado                                        | Commit / migración                                                                                                                                                                                                                                                                                               | Notas                                                                                                                                             |
| --------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| I. Centralización: schema y copia       | COMPLETADA (2026-10-14)                       | `c10c73f`; `f935da4` (SQL sin `BEGIN/COMMIT`); `20261014_create_inventory_items_centralized`                                                                                                                                                                                                                     | 1,972 bienes copiados desde `bd_inventory`; correlaciones a `inventory_item_devices`                                                              |
| II. Backend sobre `inventory_items`     | COMPLETADA (2026-10-14)                       | `795d74b`                                                                                                                                                                                                                                                                                                        | Repositorios, DTO y escrituras sobre `inventory_items`; contratos API sin cambios                                                                 |
| III. Bienes Patrimoniales               | IMPLEMENTADA, SIN COMMIT; verificación parcial en navegador | `20261019120000_fix_inventory_item_correlation`; `20261019130000_inventory_transfers_item_id`; `20261019140000_add_inventory_item_classification`; `20261019150000_drop_inventory_item_classification_id`; `20261019160000_unique_classification_rule_per_device`; `20261020100000_optional_item_technical_data` | Login, dashboard y listado de bienes comprobados con cuenta y datos sintéticos; falta validar el flujo completo por UI y capturar extensiones no tecnológicas |
| IV. Validación en PostgreSQL productivo | PENDIENTE                                     | -                                                                                                                                                                                                                                                                                                                | Ver próximos pasos                                                                                                                                |
| V. Retiro de legacy                     | PENDIENTE                                     | -                                                                                                                                                                                                                                                                                                                | Solo después de migrar todos los lectores                                                                                                         |

**Estado de migraciones:** la última observación histórica de `aaud_system` es 37 migraciones al día (2026-10-20); no se volvió a consultar esa base en este corte. En el PostgreSQL desechable `aaud_test`, las 43 migraciones existentes se aplicaron a una base vacía. La base institucional y producción siguen sin verificar.

### Fase III: detalle

**Corrección de correlaciones (`20261019120000`).** 236 de 1,972 bienes tenían marca, modelo, equipo o serie de otro registro, porque la migración anterior correlacionó por marbete y `bd_inventory` repite marbetes (p. ej. "DONACIÓN"). La corrección empareja por posición ordinal (`id`) entre `bd_inventory` e `inventory_items`: 1,972 pares y 0 diferencias de marbete. Restaura `created_at` desde `inventory_devices.created_at`, porque `bd_inventory.created_at/updated_at` son `TIMETZ` casi nulos. No borra datos.

**Traslados sobre `inventory_items` (`20261019130000`).** `item_id` NOT NULL con FK e índice, rellenado con el mismo mapeo. `inventory_id` se conserva hasta Fase V.

- **Crear solicitud:** transacción con `SELECT ... FOR UPDATE` sobre `inventory_items`, valida alcance y rechaza una segunda solicitud pendiente del mismo bien con 409.
- **Aprobar:** reclamo condicional `status = PENDING` (409 si ya fue procesada). Dentro de la misma transacción bloquea el bien, valida el área administrativa destino, actualiza `inventory_items`, escribe evento de auditoría y `activity_logs`. Si el departamento destino es Informática, el responsable (`user`) se limpia.
- **Rechazar / solicitar corrección:** reclamo condicional con el mismo guardia 409.

**Clasificación automática por bien (`20261019140000`, `20261019150000`, `20261019160000`).** La categoría patrimonial no la elige el usuario: se deriva del bien (`device_id`) mediante `inventory_asset_classification_rules`. `20261019140000` agregó `inventory_items.classification_id`; `20261019150000` la eliminó tras verificar que no tenía filas con valor y que no había reglas duplicadas por bien. `20261019160000` agrega un índice único sobre `inventory_asset_classification_rules.device_id`: una regla por bien. Un bien sin regla se registra como tecnológico y exige marca y modelo. Un bien cuya regla no es tecnológica puede guardar marca, modelo, serie e IP como datos opcionales en `inventory_item_devices`; la serie solo es obligatoria para bienes tecnológicos. Su nombre sale de la regla. El alcance se decide por la regla (extensión DEVICES o bien sin regla), no por la presencia de datos técnicos. Sin `manage_all` solo se pueden dar de alta o editar bienes tecnológicos (403 `INVENTORY_OUT_OF_SCOPE`). La API rechaza convertir un bien tecnológico en no tecnológico desde edición (400); en un bien no tecnológico, marca y modelo deben ser coherentes con el dispositivo.

**Migración `20261020100000`.** `id_brand`, `id_model` y `serie` de `inventory_item_devices` pasan a opcionales. Sin cambios de datos.

**Corrección de esta revisión.** `findInventoryFilterOptions` fallaba con 500 al listar marcas y modelos, porque los IDs nulos entraban en listas `in`; ahora se excluyen nulos. Se eliminó un ciclo de importación entre `inventory-scope.service.js` y `inventory-classification.service.js`.

**Frontend.**

- `/inventario/bienes` reutiliza `InventoryPage` con `scope="bienes"`. Cambian título, descripción y la columna Tipo (Tecnológico / Patrimonial). Los campos vacíos muestran "—". Tabla, filtros, modales y exportación se comparten con `/inventario/equipos`.
- Menú "Bienes patrimoniales" y aterrizaje para usuarios con `inventory_transfers.review` sin módulos de incidencias.
- Administración no tiene pestañas nuevas: las existentes se filtran por permiso.
- Formulario único de alta y edición. No hay selector de tipo de bien, categoría ni opciones avanzadas. Al elegir el bien se resuelve su regla; el bloque "Clasificación patrimonial" la muestra una sola vez, en solo lectura ("Automática"). Marca, modelo e IP aparecen solo si la regla es tecnológica o el bien aún no tiene regla.
- Administración > Reglas de clasificación: "Nueva regla" y "Editar" abren un modal. El selector de bien oculta los bienes que ya tienen regla, excepto el de la regla en edición. El backend responde 409 si se intenta crear otra regla para el mismo bien.
- El listado de reglas incluye búsqueda por nombre de equipo y orden por equipo. El selector filtra clasificaciones asignables por tipo y la API valida la misma compatibilidad. Hay pruebas automatizadas y revisión en navegador de las pantallas principales; no se recorrió en navegador cada variante de formulario.
- El inventario ordena primero por marbete y, ante duplicados, por clasificación, tipo, ubicación, departamento y los demás campos; preserva los ceros iniciales. Se vio el listado en navegador; queda validar exhaustivamente orden entre páginas y filtros.

**Correcciones de esta fase.**

- La API devolvía `serie` siempre nulo; ahora sale de la extensión tecnológica.
- El log de auditoría de permisos fallaba con `Unknown argument module_action` en upserts con clave compuesta; `fetchOldValues` usa `findUnique`.
- Normalización de nombres de departamento (acentos) corregida.
- Pruebas del backend actualizadas al contrato `device_details` / `inventory_items` / `item_id`.

## 4. Verificación

| Verificación                                                                                                                                                                                                                                                                                                                      | Resultado                                                                 | Fecha                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `npm test --workspace apps/backend`                                                                                                                                                                                                                                                                                               | 90/90                                                                     | 2026-10-20                                                           |
| `npm run build --workspace apps/frontend`                                                                                                                                                                                                                                                                                         | Correcto; quedan avisos Rollup preexistentes de comentarios Zod           | 2026-10-19                                                           |
| `prisma migrate status` (base local)                                                                                                                                                                                                                                                                                              | 37 migraciones; esquema al día                                            | 2026-10-20                                                           |
| `npm run check` (corte 2026-12-03)                                                                                                                                                                                                                                                                                                | ESLint; 40 entradas TAP backend, 15 frontend y 3 de herramientas; build completado. No son casos anidados. | 2026-12-03 |
| PostgreSQL desechable: migraciones y FK de extensiones                                                                                                                                                                                                                                                                             | 43 migraciones; FK `item_id` en las cuatro extensiones; 0 `NULL` y 0 huérfanos | 2026-12-03 |
| Sincronización genérica en PostgreSQL desechable                                                                                                                                                                                                                                                                                   | Conserva asignación activa por ID; ante dos reglas exactas no asigna arbitrariamente; sincroniza cambio de área dirigido | 2026-12-03 |
| API y PostgreSQL desechable                                                                                                                                                                                                                                                                                                         | Login/sesión, denegaciones RBAC/CSRF, altas y edición de bienes, traslados; auditoría y rollback de lote de almacén en la misma transacción | 2026-12-03 |
| Navegador Chromium en entorno desechable                                                                                                                                                                                                                                                                                            | Refresco `/login`, login/logout, incidencia pública, edición con cambio de clasificación persistido, IN/OUT de almacén, validación de stock sin POST, ambos movimientos visibles en historial, permisos de perfil y viewport 390 px; sin 401/403 inesperados | 2026-12-03 |
| Resolución de regla por bien (pruebas unitarias): solo regla de equipo, sin respaldo genérico; regla tecnológica por extensión DEVICES                                                                                                                                                                                            | Cubierto en `inventory-classification.service.test.js`                    | 2026-10-20                                                           |
| Reglas nuevas desde catálogo completo, filtrado por compatibilidad de tipo y validación equivalente en API                                                                                                                                                                                                                        | Código actualizado; NO VERIFICADO con pruebas ni navegador                | 2026-10-20                                                           |
| Orden de inventario por marbete y desempates                                                                                                                                                                                                                                                                                      | Comparador de repositorio revisado; NO VERIFICADO en navegador/paginación | 2026-10-20                                                           |
| E2E de alta no tecnológica (modelo anterior con `classification_id`)                                                                                                                                                                                                                                                              | Obsoleto; repetir con el modelo actual en navegador                       | 2026-10-20                                                           |
| Script E2E backend: lectura, alcance, traslado y aprobación con bienes temporales                                                                                                                                                                                                                                                 | 27/27; datos temporales eliminados                                        | Antes de los últimos cambios de pruebas; repetir antes de producción |
| API de bienes (2026-10-20, base local): alta tecnológica sin serie (400) y completa (201); alta no tecnológica sin datos (201), con marca sin modelo (201), con modelo sin marca (400); edición que agrega y limpia datos técnicos (200/400); `filter-options`, listados y traslados de `admin` (200)                             | Verificado; datos de prueba eliminados salvo un registro (ver nota)       | 2026-10-20                                                           |
| Alcance con usuario sin `inventory_assets.manage_all` (API, 2026-10-20): `rvargas` lista 1,972 bienes tecnológicos y no ve el bien 1982; PUT del 1982 → 403 `INVENTORY_OUT_OF_SCOPE`; sus facetas solo muestran tipo "Tecnología". `rgarcia` recibe 403 `MISSING_PERMISSION` al editar porque su rol no tiene `inventory.update*` | Verificado por API; sin navegador                                         | 2026-10-20                                                           |
| Filtros de facetas respetan el texto de búsqueda (`search` en `filter-options`): `search=019999` → tipo "Propiedad" y estatus "Nuevo"; `search=ZZZNOEXISTE` → listas vacías                                                                                                                                                       | Verificado por API                                                        | 2026-10-20                                                           |
| Filtro por Tipo (`asset_type`) en listado y facetas: `asset_type=Propiedad` → 1 bien para `admin`, 0 para técnicos                                                                                                                                                                                                                | Verificado por API; filtro visual sin navegador                           | 2026-10-20                                                           |
| Columna Tipo muestra el nombre de la regla del bien (una silla ejecutiva ya no aparece como "Tecnológico")                                                                                                                                                                                                                        | Verificado en DTO y pruebas; sin navegador                                | 2026-10-20                                                           |
| Limpieza de selecciones obsoletas: al cambiar el texto de búsqueda, un filtro seleccionado que deja de existir en el resultado se limpia y no aparece en los desplegables                                                                                                                                                         | Código revisado; NO VERIFICADO en navegador                               | -                                                                    |
| Flujo de formularios y traslados completamente en navegador                                                                                                                                                                                                                                                                       | Parcial: incidencia pública, edición y almacén cubiertos; falta alta de inventario, solicitudes/traslados y sus revisiones por UI | 2026-12-03 |
| Concurrencia simultánea de operaciones en PostgreSQL desechable                                                                                                                                                                                                                                                                   | 5 carreras sincronizadas con resultados y persistencia comprobados; falta la secuencia concurrente de tickets de incidencia | 2026-12-03 |

Los 1,972 bienes actuales son tecnológicos. La separación de alcance solo se probó con bienes temporales.

## 5. Limitaciones conocidas

**Nota de vigencia:** este apartado conserva hallazgos de cortes anteriores. Su estado al 2026-12-04 y su impacto sobre el release están reconciliados en la matriz de la sección 14.

- **Formulario de inventario validado parcialmente en navegador.** Se comprobó edición, reclasificación y persistencia con cuenta sintética; no se recorrió el alta completa ni todas las extensiones. La serie es obligatoria solo para bienes tecnológicos y los datos técnicos son opcionales para cualquier bien; el catálogo de Modelos no tiene modelos para Aire acondicionado ni Silla ejecutiva; vehículos, propiedades e inmuebles no tienen captura específica de extensión.
- **Área administrativa fuera del formulario.** La edición ya no la muestra; se toma de la regla del bien. La API la sigue aceptando con `inventory.update_administrative_area`.
- **Bienes sin regla.** Un bien cuyo device no tiene regla específica queda sin regla y se trata como tecnológico (visible y editable por técnicos). En la base local son 750 de 1,974 bienes; se resuelven creando la regla del device en Administración. Al desactivar una regla, sus bienes quedan sin regla.
- **Autoaprobación permitida.** Un usuario con `create` y `review` (p. ej. Bienes Patrimoniales) puede aprobar su propio traslado. Recomendado: exigir aprobador distinto del solicitante.
- **Lectores legacy pendientes de migrar:** `incidentService.js` (~119–132) e `incidents.repository.js` (~156) leen IP de impresoras desde `inventory_devices`; `activity.resolver.js`, `classification-reconciliation.service.js`, `findInventoryClassificationBatch` y `findCurrentInventoryByIds` leen `bd_inventory`. Un cambio de IP hecho en `inventory_items` no se refleja en solicitudes de tóner hasta migrar estos lectores.
- **Auditoría mixta.** Los eventos `BD_INVENTORY` anteriores usan `entity_id` de `bd_inventory`; los nuevos usan `inventory_items.id`. Hay ~1,964 filas que difieren. No se reescriben registros históricos; requiere decisión de normalización.
- **Concurrencia restante:** cinco carreras de inventario, traslados, aprobaciones y almacén ya se comprobaron con operaciones sincronizadas. Queda pendiente una carrera en la secuencia de tickets de incidencias y verificar todas las rutas de escritura dual.

## 6. Próximos pasos

**Nota de vigencia:** los pasos siguientes son el backlog histórico; no describen la cobertura E2E/API actual. Para acciones que siguen abiertas, responsables e impacto en v1.8.0, consultar la sección 14.

1. **Completar el recorrido restante en navegador** con cuenta no productiva: alta de inventario, traslados, solicitudes y revisiones desde Informática; gestión autenticada de incidencias; vistas de auditoría y administración. Este corte ya comprobó refresco de login, alta pública de incidencia, edición/reclasificación, almacén, permisos y logout con datos sintéticos.
2. **Decidir y aplicar el bloqueo de autoaprobación.**
3. **Formulario único:** validar en navegador con Bienes Patrimoniales (alta tecnológica, alta de bien no tecnológico, edición con clasificación bloqueada y regla por bien desde Administración). Definir e implementar después las extensiones de vehículo, propiedad e inmueble; el esquema de vehículos está en “Vehículos”. Crear el catálogo de modelos para mesas, sillas y aires acondicionados.
4. **Migrar lectores legacy** a `inventory_items` / `inventory_item_devices`, incluida la búsqueda de IP de impresoras para tóner.
5. **Normalizar `entity_id` de auditoría** `BD_INVENTORY` (decisión, sin reescribir histórico).
6. **Fase IV (producción):** respaldo; verificar conteos y pares antes; aplicar en ventana `20261014` (si falta), `20261019120000`, `20261019130000`, `20261019140000`, `20261019150000` y `20261019160000` (antes confirmar 0 pares duplicados en `inventory_asset_classification_rules.device_id`); conceder `inventory.create` al rol Bienes Patrimoniales (ya concedido en la base local); confirmar 0 diferencias de marbete, marca, modelo, equipo y serie. Ejecutar pruebas de concurrencia en PostgreSQL aislado.
7. **Fase V:** dejar de escribir en `bd_inventory` / `inventory_devices`; eliminar después de un período de retención aprobado.
8. **Deriva de Fase I:** la base desechable migrada tiene las cuatro FK `item_id` y no presenta nulos ni huérfanos en estas extensiones. La diferencia de nombres/índices y restricciones observada históricamente no se volvió a comparar en `aaud_system` ni producción; crear una migración solo si una comparación vigente confirma la deriva.

## 7. Módulo de Almacén (Fase 7): PARCIAL

**Implementado**

- Catálogo `warehouse_items` con 6,288 insumos cargados por código (categorías NULL hasta recibir la lista oficial). No se cargaron stock ni movimientos.
- Stock por ubicación y ledger de movimientos `IN` / `OUT` / `ADJUSTMENT`, en transacción. Las salidas bloquean filas con `FOR UPDATE` y verifican stock; los lotes bloquean insumos en orden ascendente.
- Movimientos en lote: `/api/warehouse/movements/batch` (salidas) y `/batch-in` (entradas), atómicos, con una línea histórica por insumo.
- Idempotencia con UUID: reintento idéntico devuelve el resultado previo; payload distinto con la misma clave responde 409. Migración `20261001130000` aplicada en la base local.
- Reglas vigentes:
  - Entradas: destino automático Almacén / Carrasquilla; receptor = usuario de sesión.
  - Salidas: ubicación y receptor obligatorios (el receptor se escribe, puede no tener cuenta). Cualquier departamento puede solicitar desde cualquier ubicación.
  - Salidas descuentan el stock institucional total del insumo; consumen primero la ubicación seleccionada.
  - Ajustes: motivo obligatorio y destino automático Almacén / Carrasquilla.
- Pantallas: existencias, registro por modal paso a paso, historial en `/almacen/historial`, búsqueda y exportación Excel.
- Permisos actuales: catálogo read/create/update, stock read, movimientos read/create. No hay aprobación ni anulación.

**Pendiente**

- Recepciones, despachos, orden de entrega, documentos y llantas/flota. No se crean modelos ni permisos hasta resolver las decisiones de abajo.
- Decisiones institucionales requeridas: rol que aprueba y cuándo; documentos obligatorios por tipo de entrada; quién anula y cómo se compensa el stock; si el ajuste es saldo final o delta (OBS-011); reglas de despacho; política de reintentos.
- Toners: módulo especializado por impresora/modelo/color. Decidir si se mantiene, migra a `warehouse_items` o se integra como categoría. No eliminar sin migración aprobada.

## 8. Matriz de fases (0 a 16)

| Fase                              | Estado                                  | Pendiente                                                                                                 |
| --------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 0. Base documental y decisiones   | COMPLETADA                              | Mantener vivo                                                                                             |
| 1. Clasificación del bien         | COMPLETADA                              | Sincronización automática al arrancar, al cambiar reglas y al guardar bienes                              |
| 2. Núcleo de inventario           | COMPLETADA (centralizado en Fases I-II) | Retiro de legacy en Fase V                                                                                |
| 3. Bien general                   | COMPLETADA                              | Formulario único sin validar en navegador; decidir si la serie es obligatoria para bienes no tecnológicos |
| 4. Responsable y asignación       | COMPLETADA                              | Responsable patrimonial legal separado de la persona tenedora                                             |
| 5. Extensiones específicas        | PARCIAL                                 | Tablas creadas; falta captura para vehículos, propiedades e inmuebles                                     |
| 6. Catálogo de productos MEF      | PARCIAL                                 | Integrarlo sin confundirlo con clasificación ni stock                                                     |
| 7. Almacén / consumibles          | PARCIAL                                 | Ver sección 7                                                                                             |
| 8. Adquisición                    | PENDIENTE                               | Diseñar después del intake base                                                                           |
| 9. Documentos                     | PENDIENTE                               | Tipos de documento, adjuntos, firmas, recibido conforme                                                   |
| 10. Información patrimonial / MEF | PENDIENTE                               | Campos de plaqueo y responsables con Bienes Patrimoniales                                                 |
| 11. Catálogo contable             | PENDIENTE                               | Requiere fuente documental                                                                                |
| 12. Depreciación                  | PENDIENTE                               | Requiere reglas oficiales                                                                                 |
| 13. Revaluos                      | PENDIENTE                               | Requiere definición funcional                                                                             |
| 14. Traslados y pérdidas          | PARCIAL                                 | Traslados sobre `inventory_items` (Fase III); falta pérdidas y reportes                                   |
| 15. Frontend                      | PARCIAL                                 | Vistas Equipos y Bienes; alta patrimonial implementada; falta navegador verificado                        |
| 16. Eliminación de legacy         | PENDIENTE                               | Solo al final, con migración validada                                                                     |

## 9. Reglas de clasificación (diseño vigente)

Resolución (`resolveClassificationRule`):

1. Con bien (`device_id`): solo la regla de ese bien. No hay respaldo genérico.
2. Sin bien: `asset_type + extension + área`; si no existe, la regla `is_default` de `asset_type + extension`.

- Una regla por bien: índice único en `device_id`; el servicio responde 409 y el formulario de Administración oculta los bienes que ya tienen regla.
- Un bien sin regla se registra como tecnológico y exige marca y modelo.
- Sincronización automática (`classification-sync.service.js`), sin pantalla ni acción manual:
  - Al arrancar el servidor, aplica las reglas vigentes a todos los bienes existentes.
  - Con `device_id`, solo aplica la regla específica del equipo; nunca usa una regla genérica como respaldo.
  - Sin `device_id`, conserva por ID la regla genérica activa que el usuario ya eligió. Si debe resolver un bien sin regla, asigna solo cuando hay una única regla exacta (`asset_type + extension + área`); sin coincidencia exacta admite una única predeterminada. Si hay varias candidatas, no elige arbitrariamente.
  - Al crear, editar, activar o desactivar una regla, sincroniza los bienes afectados por equipo o por los IDs y alcances genéricos modificados dentro de la misma transacción.
  - Al dar de alta o editar un bien, su regla se resuelve desde su device. El device siempre queda persistido en `inventory_item_devices`.
  - Si la regla define área administrativa, el área del bien se sobrescribe; si no la define, el área del bien se conserva.
  - Los cambios se auditan con `source: inventory.classification-sync`.

## 10. Backlog priorizado

**Nota de vigencia:** los P1 de auditoría de dependencias, API y navegador que aparecen abajo pertenecen al corte anterior. La sección 14 registra su cierre o los bloqueos que aún requieren decisión.

- **P1 - API/PostgreSQL aislado:** el harness reproducible comprobó solicitudes HTTP, concurrencia efectiva, RBAC/CSRF, idempotencia y rollback (sección 13). La cobertura de rutas todavía no es integral; faltan los flujos API de autenticación, CRUD de inventario y clasificación, incidencias, administración, tóners y auditoría. No se verificaron en PostgreSQL la secuencia de tickets ni todas las escrituras duales y extensiones.
- **P1 - Navegador:** solo se comprobó el render público de login y del formulario de incidencias, incluido un tamaño móvil. No se completaron login autenticado, escrituras ni los recorridos principales de inventario, almacén, administración y auditoría.
- **P1 - Dependencias runtime:** `npm audit --omit=dev` mantiene 7 avisos altos y 2 moderados; los fixes que reporta implican cambios mayores o downgrades incompatibles. Resolver y volver a auditar antes de preparar producción.
- **P2 - Autoaprobación de traslados** (sección 5).
- **P2 - Lectores legacy** (sección 5).
- **P2 - Formalizar recepciones y despachos de Almacén** (sección 7).
- **P2 - Rendimiento de consultas:** medir planes con `EXPLAIN (ANALYZE, BUFFERS)` en copia aislada antes de extender la búsqueda de historial o cambiar paginación.

## 11. Observaciones de auditoría: estado actual

Origen: auditoría estática de 2026-10-01 y segunda revisión de 2026-10-02. Los estados describen evidencia del repositorio, no incidentes reproducidos en producción.

**Nota de vigencia:** la tabla es un registro histórico; la matriz actualizada de la sección 14 sustituye sus estados de código y pruebas.

| ID      | Prio | Tema                                             | Estado actual                                                                         | Pendiente                                                        |
| ------- | ---- | ------------------------------------------------ | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| OBS-001 | P0   | Registro público permite elegir rol              | CORREGIDO EN CÓDIGO (403)                                                             | Política de registro externo                                     |
| OBS-002 | P1   | Incidencias y sockets sin alcance por asignación | PARCIAL: REST y sockets restringidos; emisiones revisadas                             | Paginación del listado global; revocar salas al cambiar permisos |
| OBS-003 | P1   | Formulario público atribuye todo a `id_user=2`   | Flujo público con atribución genérica, estado fijo y límite de 1 envío / 3 min por IP | Identidad legal del reportante; límite en memoria por proceso    |
| OBS-004 | P1   | Deploy puede borrar adjuntos                     | PARCIAL: `rsync --delete` excluye `/uploads` y `/fotos_personal`                      | Ubicación productiva y respaldo de archivos                      |
| OBS-005 | P2   | Colisión de ticket en altas simultáneas          | MEJORADO: sincronización de secuencia al arrancar                                     | Validar SQL, privilegio `setval` y concurrencia en PostgreSQL    |
| OBS-006 | P2   | Traslados pendientes duplicados                  | CORREGIDO EN CÓDIGO sobre `inventory_items`                                           | Concurrencia en PostgreSQL; duplicados históricos                |
| OBS-007 | P2   | Incidencia con departamento ajeno a ubicación    | CORREGIDO EN CÓDIGO                                                                   | -                                                                |
| OBS-008 | P2   | Actualización de incidencia sin validación       | CORREGIDO EN CONTRATO                                                                 | Estados oficiales y transiciones permitidas                      |
| OBS-009 | P2   | Token admin conserva cambio de contraseña        | Política fortalecida; permisos RBAC vigentes                                          | Revocación inmediata de sesiones no garantizada                  |
| OBS-010 | P3   | Adjunto de tóner sin ruta                        | BLOQUEADO por requisito                                                               | Confirmar si los documentos firmados siguen vigentes             |
| OBS-011 | P2   | Ajuste de Almacén no admite saldo cero           | BLOQUEADO por decisión                                                                | Confirmar si el ajuste es saldo final o delta                    |
| OBS-012 | P2   | Migraciones e índices sin medir                  | Migraciones aplicadas en la base local; sin medición de bloqueos                      | Medir duración y locks en copia aislada antes de producción      |
| OBS-013 | P3   | Traslados por lista fija de roles                | CORREGIDO EN CÓDIGO: permisos `inventory_transfers.*`                                 | Asignar grants a roles personalizados                            |
| OBS-014 | P3   | Configuración Docker de Nginx                    | CORREGIDO EN CONFIG                                                                   | Validar DNS en Compose activo                                    |

**Decisiones institucionales pendientes:** responsable patrimonial legal; si marca/modelo será catálogo genérico; si la serie es obligatoria por tipo de bien; extensiones para vehículos, propiedades e inmuebles; si las llantas requieren catálogo de flota; documentos obligatorios por recepción; identidad y política antiabuso del formulario de incidencias (OBS-003); estados y transiciones de incidencias (OBS-008); semántica de ajuste (OBS-011); roles elegibles para traslados (OBS-013); ubicación productiva de adjuntos (OBS-004).

## 12. Estado de control

```text
Actualizado: 2026-12-04; resultados vigentes ampliados en la sección 14.
Rama/tag: main / v1.7.0; package.json raíz 1.7.0; árbol de trabajo con cambios locales que se preservan.
`npm run check`: PASÓ; ESLint, backend 41/41, frontend 15/15, herramientas 3/3 y build Vite. Rollup conserva dos avisos no bloqueantes sobre anotaciones de Zod.
`npm run test:postgres --workspace=apps/backend`: PASÓ 31/31 en PostgreSQL 16 temporal aislado; cero fallos u omisiones. Incluye API, permisos, solicitudes, traslados, tóner, extensiones, auditoría y concurrencia.
`npm run test:e2e --workspace=apps/frontend`: PASÓ con cuentas sintéticas y servicios externos deshabilitados; cubrió incidencias, tóners, administración de marcas, actividad, RBAC, inventario, solicitudes, traslados, almacén, exportación/impresión, perfil, permisos, móvil y logout; cero fallos API inesperados.
`npm audit --json` y `npm audit --omit=dev --json`: 0 vulnerabilidades cada uno. EAI_AGAIN fue temporal; DNS, conexión y acceso al registro npm se verificaron en reintentos posteriores.
Gitleaks: dos detecciones históricas redactadas y un hallazgo actual en `.env` ignorado. No se reescribió historial ni se rotaron credenciales; el detalle accionable está en 14.4.
Madge: 371 archivos, 0 ciclos; los 144 avisos/resoluciones se clasificaron y no se hallaron imports relativos, alias Vite ni paquetes faltantes. Graphify se actualizó tras los cambios de código; 39 archivos SQL, mayormente, no tienen símbolos semánticos.
Producción: no consultada ni modificada. No se ejecutaron migraciones productivas, commits, pushes, tags, releases ni despliegues.
```

## 13. Auditoría definitiva y cierre (2026-12-03)

### 13.1 Refactorización y tamaños

Los tamaños actuales salen de `npm run audit:structure`. La columna original de Fases 6.3 y 6.4 corresponde a la referencia del prompt maestro y se confirma con `HEAD`; el conteo integral final usa una metodología distinta y reproducible.

| Fase / archivo | Original | Actual | Resultado comprobado |
| --- | ---: | ---: | --- |
| F1 `ActivityLogsPage.jsx` | 1,057 | 230 | Vista separada en componentes y utilidades; pruebas frontend pasan. |
| F1 `WarehousePage.jsx` | 873 | 166 | Vista descompuesta; estado de carga, stock e historial separados. |
| F2 `InventoryForm.jsx` | 1,495 | 441 | Modelo, opciones, catálogos y secciones extraídos; pruebas de modelo pasan. |
| F2 `PrintWizardModal.jsx` | 661 | 241 | Pasos del asistente y modelo separados; pruebas pasan. |
| F2 `InventoryTable.jsx` | 607 | 296 | Cabecera, filas, paginación y modelo separados; pruebas pasan. |
| F3 `PermissionsManager.jsx` | 904 | 413 | Paneles, modelo y carga de datos separados; pruebas de modelo pasan. |
| F3 `ClassificationRulesManager.jsx` | 811 | 311 | Tabla, formulario y modelo separados; pruebas pasan. |
| F3 `ModelsManager.jsx` | 511 | 333 | Editor y modelo separados; pruebas pasan. |
| F4 `InventoryPage.jsx` | 807 | 427 | Listado, movimientos y estado de página separados; pruebas pasan. |
| F4 movimientos de inventario | 526 | 119 | Filtros, tabla, modelo y hook separados; pruebas pasan. |
| F4 movimientos de tóners | 557 | 115 | Resumen, filtros, tabla, modelo y hook separados; pruebas pasan. |
| F5 `activity.resolver.js` | 763 | 3 | Fachada fina sobre módulos; pruebas de caracterización/caché pasan. |
| F6.1 `inventory.repository.js` | 1,217 | 55 | Fachada conserva exportaciones; 44 exportaciones verificadas. `inventory.repository.queries.js` queda en 614 líneas y concentra búsqueda, filtros, estadísticas y paginación cohesivas. |
| F6.2 `inventory-update.service.js` | 604 | 198 | Validación (257 líneas) y preparación de datos (166) extraídas; suites focalizadas pasan. |
| F6.3 `inventory.service.js` | 533 | 120 | Coordinación reducida; creación extraída a `inventory-create.service.js` (413 líneas). Contratos y suites existentes pasan; no se hizo comparación diferencial directa contra el módulo antiguo. |
| F6.4 `inventory-history.service.js` | 512 | 221 | Mapper separado (296 líneas); suites de historial pasan; no se hizo comparación diferencial directa contra la versión antigua de consultas/resultados. |
| Inventario: consultas | — | 614 | No dividir: consultas de listado, filtros, conteos y paginación comparten criterios y límites de alcance. |
| Servicio de traslados | 403 en `HEAD` | 544 | Mantener unido: creación, aprobación y rechazo comparten reglas, snapshots y transacciones. |
| `useIncidentForm.js` | 500 en `HEAD` | 503 | Mantener unido: un hook coordina catálogos, tóners, ubicación y estado del formulario. |
| `IncidentForm.jsx` | 481 en `HEAD` | 477 | El formulario mantiene el envío y la validación; `PrinterTonerLevels.jsx` contiene estado, consulta y visualización de tóners. Las mediciones de worktree previas a la última extracción fueron 727 y 826 líneas en dos snapshots distintos; no son el valor de `HEAD` ni una base única para comparar. |
| `NotificationRecipientsManager.jsx` | 715 antes del corte | 248 | Estadísticas, formulario, tabla, modal e información pasaron a componentes presentacionales; permisos, carga y mutaciones siguen en el manager. |

Los dos archivos más largos de la auditoría actual son pruebas de integración (821 y 803 líneas); el mayor módulo productivo es `inventory.repository.queries.js` (614). Las pruebas de API comparten servidor, fixtures y cliente HTTP para preservar aislamiento y orden reproducible. La revisión no encontró un límite de responsabilidad seguro para extraer de ese harness solo con el objetivo de bajar de 800 líneas. En las cuatro áreas productivas solicitadas, los métodos de consultas comparten predicados y alcance; el servicio de traslados comparte snapshots y transacciones entre crear/aprobar/rechazar; `useIncidentForm` coordina un único estado de formulario y catálogos; el componente de incidencias ya delega la sección independiente de tóners. No se justifica dividirlas únicamente por tamaño.

La revisión de tamaño no encontró más código muerto demostrable en los módulos grandes ni ciclos directos en los módulos inspeccionados. No se ejecutó un detector global de ciclos. Se eliminó una duplicación exacta de `expandPermissionCodes`: ahora se comparte desde `common/rbac/permissions.service.js`, con pruebas de permiso directo, wildcard de módulo/global y valores desconocidos. El mapa base de cuatro colores se comparte entre formulario, consulta de niveles y hook; `useIncidentForm.js` lo extiende con `TRI_COLOR` para su etiqueta de “Tres Colores”.

El estado Git registra ocho rutas eliminadas (321 líneas): las tres configuraciones `.eslintrc.js` fueron sustituidas por `eslint.config.js`; `NotificationsContainer.jsx` se sustituyó por `NotificationContainer.jsx`; `auth.js`, `imapClien.js`, `multerDocuments.js` y `getWindowsUser.js` no tenían consumidores en el código fuente rastreado. No se revirtió ninguno de esos cambios.

### 13.2 Métricas reproducibles

`npm run audit:structure` cuenta extensiones `.cjs`, `.js`, `.jsx`, `.mjs`, `.prisma`, `.sql`, `.ts`, `.tsx` con `git ls-files --cached --others --exclude-standard`; incluye archivos seguidos y no ignorados sin seguimiento, excluye directorios generados/ignorados. La línea es el conteo equivalente a `wc -l`.

| Categoría actual | Archivos | Líneas |
| --- | ---: | ---: |
| Backend | 183 | 18,143 |
| Frontend | 179 | 26,832 |
| Pruebas | 58 | 9,559 |
| Herramientas | 17 | 2,215 |
| Migraciones | 43 | 2,156 |
| Esquemas | 1 | 780 |
| Otros | 5 | 306 |
| **Total** | **486** | **59,991** |

La línea base Git (`HEAD`) del mismo conteo tiene 383 archivos y 47,990 líneas; la diferencia neta es +103 archivos y +12,001 líneas. Frontend+backend suman 44,975 líneas según las categorías del script; pruebas suman 9,559. El inventario de líneas incluye solo las extensiones indicadas en la metodología; excluye `.e2e`, JSON, Markdown y artefactos ignorados. La diferencia es neta: el conteo no atribuye líneas semánticamente y el movimiento de código entre rutas cuenta como altas/bajas de archivo.

Umbrales finales: >300: 49 archivos; >350: 32; >500: 10; >800: 2; >1,000: 0. Los archivos >800 son pruebas: `inventory-repository-characterization.test.js` (821) y `api-workflows.test.js` (803); no hay módulos productivos >800. El módulo productivo mayor es `inventory.repository.queries.js` (614). La última versión sin extraer del formulario de incidencias medía 826 líneas; el estado actual distribuye esa responsabilidad entre `IncidentForm.jsx` (477) y `PrinterTonerLevels.jsx`, con el mapa de colores compartido. `HEAD` (481) y los snapshots intermedios (727/826) son referencias distintas.

Los textos de F6.2 y de la auditoría final conservan cifras de distinto alcance: F6.2 referencia 484 archivos/55,904 líneas al cierre de F6.1; el prompt final pide reconciliar 484 frente a 461 archivos y cita 11,441/12,831 líneas para 14 archivos principales refactorizados. Aunque el prompt final enumera extensiones objetivo, no aporta las salidas brutas, exclusiones ni un snapshot Git de los dos conteos históricos; el log local solo llega a `v1.7.0` y no contiene esos resultados. Por eso no es posible atribuir de forma verificable los 23 archivos de diferencia a migraciones, tests, ignorados u otra causa. La auditoría actual fija una metodología reproducible; sus 383/47,990 de `HEAD` y 486/59,991 del árbol actual no se presentan como una reconstrucción de esos conteos históricos. La métrica acumulada de 14 archivos usa otro alcance y no se suma a la integral.

`npm run check` reporta 40 entradas TAP backend, 15 frontend y 3 de herramientas (58; no es el conteo de casos anidados), sin fallos ni omisiones. La compilación también pasó, con dos avisos Rollup de anotaciones de Zod. `test:postgres` reportó 23/23 entradas TAP: 6 de flujos HTTP, 5 administrativos, 7 de concurrencia, 2 guardas de seguridad y 3 suites contenedoras.

### 13.3 Matriz de cumplimiento del prompt definitivo

| Requisito | Estado | Evidencia y límite |
| --- | --- | --- |
| 1. Verificar trabajo previo y fases | PARCIAL | Estado, `All.md`, Graphify, pruebas y auditorías locales se comprobaron. Se conservaron los cambios locales. El árbol ya estaba modificado y no existe snapshot inicial fiable para atribuir cada cambio a una fase/persona. |
| 2. Fases 6.3 y 6.4 | PARCIAL | Módulos extraídos, fachadas/consumidores y suites actuales comprobadas. No se ejecutó un harness diferencial directo entre la implementación antigua y la actual ni comparación AST/calls completa. |
| 3. Auditoría estructural integral | PARCIAL | Se revisaron los archivos grandes y sus grupos de responsabilidades; consultas, traslados, hook y formulario no muestran un corte seguro adicional. Se centralizó `expandPermissionCodes`. No hay detector global de código muerto/ciclos ni revisión manual exhaustiva de cada archivo; los escáneres dedicados no están instalados. |
| 4. Pendientes históricos | PARCIAL | ESLint plano, scripts globales, conteo dinámico de columnas, single-flight/caché e independencia del runner tienen cobertura en `npm run check`. Wildcards y precedencias cuentan con pruebas de unidad y API; no se cubren todos los estados visuales de tabla. Graphify extrae semántica de 25/44 SQL. El audit online vigente mantiene hallazgos de producción. |
| 5. Clasificación patrimonial | PARCIAL | PostgreSQL verificó reglas exactas/genéricas, coincidencias únicas/ambiguas, ausencia de reglas, activación/desactivación, creación/edición, cambio de área, registros históricos, sincronización y rollback de auditoría. Chromium guardó y comprobó una regla distinta en un activo. Falta el CRUD completo de administración y la verificación oficial institucional de políticas. |
| 6. Concurrencia PostgreSQL | PARCIAL | 23/23 TAP y 5 carreras sincronizadas con conexiones independientes: edición simultánea del mismo activo (200/409 y una escritura dual/auditoría), solicitud de traslado duplicada, doble aprobación, salidas competidoras sin saldo negativo y entrada idempotente. También hay rollback, locks y auditoría transaccional. No se comprobó carrera de secuencia de tickets ni todas las rutas de escritura dual. |
| 7. API completa | PARCIAL | Flujos HTTP sintéticos cubren sesión/autenticación, RBAC/CSRF, usuarios/roles/permisos/overrides, marcas/tóners, clasificación, inventario, auditoría, solicitudes, almacén e incidencias. No es CRUD exhaustivo de todos los catálogos ni cubre cada filtro, paginación y variante de alcance departamental/ubicación. |
| 8. Navegador completo | PARCIAL | Chromium/Playwright cubre ruta protegida, refresco `/login`, login/logout, incidencia pública validada y persistida, edición con reclasificación persistida, entrada/salida, stock insuficiente bloqueado en cliente, ambos movimientos en historial, Perfil → “Mis permisos” y viewport 390 px. Persisten sin journeys de UI para altas/búsquedas/filtros/paginación/impresión/exportación, traslados y solicitudes, ajustes/vales, tóners, incidencias autenticadas, administración y filtros/detalle de auditoría. |
| 9. Validación global | PARCIAL | `npm run check` (58 entradas TAP), `test:postgres` (23/23), E2E Chromium, auditoría estructural, Graphify, `release:check` y `git diff --check` ejecutados. Audit online: 4 altas/4 moderadas totales y 4 altas/2 moderadas de producción; no hay críticas. Escáneres dedicados de secretos no están instalados y la cobertura API/navegador es parcial. |
| 10. Métricas acumuladas | COMPLETADO CON LÍMITES | `audit:structure` es reproducible; las referencias históricas incompatibles y la cantidad exacta de líneas semánticamente eliminadas no se pueden reconstruir sin snapshots/comandos antiguos. |
| 11. Documentación/release | PARCIAL | Se actualizaron este archivo y la guía del harness; `release:check` es solo verificación, no elegibilidad. Se documentan SemVer, commits sugeridos, notas y rollback sin crear changelog, tag, commit ni release. |
| 12. Criterio de cierre | BLOQUEADO POR VALIDACIONES CRÍTICAS | Permanecen 4 vulnerabilidades altas y 2 moderadas en dependencias de producción. Las correcciones restantes requieren actualizar Prisma 6→7, degradar ExcelJS o forzar una versión mayor de `minimatch`; también falta la cobertura browser/API integral exigida antes de producción. |
| 13. Restricciones | CUMPLIDO | No se consultaron ni modificaron bases institucionales/producción; no hubo migraciones productivas, correo real, commit, push, tag, publicación o despliegue. La base PostgreSQL usada fue desechable y se detendrá al terminar. |

### 13.4 Seguridad, rendimiento y riesgos residuales

- **Dependencias:** audit online actual: 8 hallazgos, 4 altos y 4 moderados en el árbol; 6 hallazgos de producción, 4 altos y 2 moderados; 0 críticos. Se añadió el override compatible `ws: ^8.23.1`, que quitó 4 hallazgos altos del árbol y 3 de producción. `npm audit fix` sin `--force` se ejecutó y dejó los paquetes sin cambios. Las propuestas restantes requieren Prisma 7.10.1 (cambio mayor), ExcelJS 3.4.0 (downgrade mayor) y `minimatch` 11.0.8+ para corregir el rango que `nodemon` 3.1.14 declara como `^10.2.1`. No se forzaron esas variantes.
- **Almacén:** entradas y salidas por lote validan máximo 100 artículos. Prueba 100 aceptados y 101 rechazados. No se aumentó el límite ni se alteró el flujo transaccional.
- **Correo:** Nodemailer se actualizó a 10.6.3, compatible con Node 22 del proyecto ([documentación oficial](https://nodemailer.com/)). Se validó composición con transporte en memoria; no se conectó al SMTP real. La configuración requiere STARTTLS fuera del puerto TLS 465.
- **Logs HTTP:** una prueba de login reveló `Set-Cookie` en el serializer de respuesta. Se corrigió para registrar solo `statusCode`; el test dedicado del serializer pasa 1/1 y la salida capturada del harness comprobó ausencia de `set-cookie`, `aaud-session` y tokens sintéticos.
- **Tóner/SNMP:** el endpoint público puede inducir consultas SNMP a impresoras ya configuradas y revelar niveles/etiquetas. La IP procede del inventario y no de entrada arbitraria; el endpoint de niveles limita frecuencia y usa caché. Sigue pendiente decisión de exposición pública y rangos permitidos; no se cambió la política funcional.
- **Adjunto de tóners:** la función frontend de carga no tiene consumidor activo y falta ruta backend; `OBS-010` sigue bloqueado por el requisito de documentos firmados. No es un flujo activo comprobado.
- **Análisis de secretos:** `gitleaks`, `trufflehog` y `detect-secrets` no están instalados. Una búsqueda local dirigida a marcadores de llaves privadas y formatos comunes de tokens dio 0 archivos; no equivale a un escaneo dedicado ni cubre el historial Git. No se imprimieron valores de configuración secretos.
- **Rendimiento:** no se ejecutó `EXPLAIN (ANALYZE, BUFFERS)` ni una medición de carga representativa.

### 13.5 Preparación de release (propuesta, no ejecutada)

**SemVer propuesta: `v1.8.0`** por la capacidad de consulta de permisos efectivos añadida al usuario (cambio funcional MINOR); la modularización y correcciones restantes son PATCH. La versión raíz permanece `1.7.0` hasta que exista un release autorizado. `release:check` confirma que no hay commits posteriores a `v1.7.0`; el árbol sucio impide elegibilidad.

Agrupación sugerida de commits Conventional Commits, una vez revisados y separados los cambios locales:

1. `feat(permissions): show effective permissions to users`
2. `refactor(frontend): split inventory, activity and admin views`
3. `refactor(backend): modularize inventory and audit services`
4. `fix(security): bound warehouse batch inputs`
5. `test(api): add isolated PostgreSQL concurrency coverage`
6. `chore(deps): pin patched ws transitive dependency`
7. `docs: record audit and release readiness`

**Notas de release propuestas:** sección “Mis permisos” en el perfil; solicitudes de creación con las más recientes primero; refresh de `/login` conservando el flujo público; separación de vistas/servicios; validación por lote de almacén; tests PostgreSQL de autenticación, inventario y concurrencia; logs HTTP sin cookies de sesión. No se publicó changelog.

**Checklist previo a un despliegue futuro:** resolver dependencias altas; pasar pruebas API/E2E en staging; revisar variables SMTP y orígenes permitidos; respaldar DB y archivos; comprobar compatibilidad de esquema; desplegar frontend/backend según el procedimiento existente; validar login/RBAC, inventario, almacén e incidencias; monitorear errores y dejar preparado rollback.

**Rollback propuesto:** conservar artefactos de `v1.7.0`; al fallar smoke tests, restaurar frontend/backend a esa versión y comprobar login y `/api/health`. No se crea plan de reversión de DB porque este cierre no añade migraciones; verificar cualquier migración de otros cambios locales antes de publicar.

## 14. Cierre de bloqueos y preparación de release (corte 2026-12-04)

Esta sección sustituye el estado abierto de las secciones 5, 6, 10, 11 y 12. La sección 13 y las tablas anteriores se conservan como evidencia histórica. No se reiniciaron auditorías generales. No se consultó ni modificó producción, no se reescribió el historial, no se revocaron credenciales y no se hicieron commits, tags, releases o despliegues.

### 14.1 Resultado de dependencias

El `EAI_AGAIN` fue transitorio. Se comprobaron resolución DNS, conectividad HTTPS y respuesta del registro npm; reintentos posteriores pudieron consultar el registro. `npm audit --json` y `npm audit --omit=dev --json` terminaron con **0 vulnerabilidades** cada uno. No se usó `npm audit fix --force` ni se cambió Prisma 6 por Prisma 7.

| Dependencia | Aviso histórico | Estado instalado y comprobación |
| --- | --- | --- |
| `prisma@6.19.3` → `@prisma/config` → `deepmerge-ts` | [GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx), CVE-2026-40345 | Override `deepmerge-ts@8.0.2`; `npm audit` limpio. Prisma sigue en 6.19.3. |
| `prisma@6.19.3` → `@prisma/config` → `effect` | [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw), CVE-2026-121707 | Override `effect@3.22.1`; audit y carga del cliente Prisma comprobados. |
| `exceljs@4.4.0` → `uuid` | [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq), CVE-2026-41907 | Override `uuid@11.1.1`; lectura y escritura XLSX comprobadas. |
| `nodemon@3.1.14` → `minimatch` | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) | Override `minimatch@11.0.8`; `npm ls` y carga de Nodemon comprobados. |
| `engine.io-client`, `engine.io` y PM2 → `ws` | [GHSA-37g9-w4hg-h9qr](https://github.com/advisories/GHSA-37g9-w4hg-h9qr), CVE-2026-140009; las versiones anteriores a 8.23.0 están afectadas | Overrides y lockfile fijados a `ws@8.23.1`. `npm ls ws --all` no reporta conflictos; pruebas locales comprobaron Socket.IO handshake/mensajes/cierre/reconexión y PM2 aislado con `ping`/apagado. Esas pruebas verifican compatibilidad funcional básica, no todos los transportes ni plugins de PM2. |

Se comprobaron también la carga de Prisma, Nodemon, ExcelJS y un cliente Socket.IO local. No se cambió el major de Prisma ni ExcelJS. La compatibilidad de `ws` queda probada en las rutas ejercitadas y no requiere otro cambio conocido.

### 14.2 API, navegador y trabajos interrumpidos

`npm run test:postgres --workspace=apps/backend` pasó **31/31** pruebas, con **0 fallos y 0 omitidas**, usando PostgreSQL 16 temporal, base desechable y cuentas sintéticas. Los servicios externos estuvieron deshabilitados. La suite cubre API y persistencia de incidencias, tóners, solicitudes, traslados, administración, RBAC/CSRF, alcance, extensiones patrimoniales, auditoría, filtros/paginación y concurrencia.

El recorrido Chromium/Playwright pasó sin fallos HTTP inesperados. Cubrió refresco público de `/login`, seguimiento público, creación/asignación/resolución de incidencias, historial/filtro/XLSX/impresión de tóners, CRUD de marcas, actividad con filtros/paginación, restricciones RBAC patrimoniales, inventario con reclasificación/exportación, solicitudes y traslados, almacén, Perfil/Mis permisos, viewport móvil y logout. Se conservaron los recorridos E2E existentes. El runner registró cero respuestas API inesperadas; los 401 observados corresponden a la consulta de sesión sin autenticar y a la consulta directa posterior al logout.

Correcciones y verificaciones interrumpidas:

- **Incidencias/Socket.IO:** se corrigió la sincronización de las notificaciones y se comprobó que la lista REST no dependa de recibir un evento Socket.IO; las pruebas HTTP/E2E y el smoke local de Socket.IO pasaron.
- **Solicitudes, traslados y tóners por HTTP:** cubiertos en PostgreSQL aislado; la UI también recorrió solicitudes y traslados, y cubrió filtro, historial, exportación e impresión de tóners.
- **Extensiones patrimoniales:** rutas HTTP crean y actualizan vehículo, terreno/inmueble y propiedad con permisos y persistencia transaccional; la suite prueba rollback/conflicto. La captura UI completa de cada extensión no forma parte del recorrido de v1.8.0.
- **Escrituras y auditoría:** los bienes y sus extensiones centrales (`inventory_items`, `inventory_item_devices`, `inventory_item_vehicles`, `inventory_item_real_estate`, `inventory_item_properties`) y el evento de auditoría se escriben en una transacción; PostgreSQL comprueba rollback y concurrencia. No hay doble escritura activa a `bd_inventory`/`inventory_devices`. Se mantienen lecturas de compatibilidad para datos heredados; no se retiró legacy.
- **Autoaprobación:** las solicitudes de creación impiden que el solicitante se apruebe o rechace a sí mismo. Las solicitudes de traslado aún permiten que su solicitante apruebe su propio traslado; esto sigue siendo un bloqueo de autorización y requiere la decisión descrita en 14.5.

### 14.3 Validación global ejecutada

Después de las correcciones de código se ejecutó una única validación global:

- `npm run check`: pasó ESLint, backend **41/41**, frontend **15/15**, herramientas **3/3** y build Vite. Quedan dos avisos Rollup no bloqueantes sobre comentarios de anotación de Zod.
- `npm run test:postgres --workspace=apps/backend`: **31/31**.
- `npm run test:e2e --workspace=apps/frontend`: pasó; 0 fallos API inesperados.
- `npm audit --json` y `npm audit --omit=dev --json`: ambos 0 vulnerabilidades.
- Gitleaks 8.30.0: dos hallazgos históricos y uno en el `.env` local ignorado, descritos sin valores en 14.4.
- Madge: 371 archivos analizados, **0 ciclos**. Los 144 avisos de resolución fueron clasificados: 128 imports relativos sin extensión, 6 alias Vite `@/` y 10 imports de paquete; todos apuntan a módulos existentes, no se hallaron destinos faltantes. La referencia histórica a “19” corresponde a archivos SQL sin símbolos en Graphify, no a 19 módulos ausentes de Madge.
- `npm run audit:structure`: HEAD 384 archivos/48,114 líneas; árbol de trabajo 489/62,984; >300 líneas: 50 archivos; >350: 34; >500: 11; >800: 4; >1,000: 2. Son métricas de seguimiento, no bloquean el release.
- Graphify se actualizó tras los cambios de código: 2,676 nodos, 6,736 relaciones y 174 comunidades; 39 archivos, en su mayoría SQL, no tienen símbolos semánticos. No se detectó cambio adicional de topología.
- `git diff --check`: pasó sin errores.
- `npm run release:check`: exit 0; reconoce tag `v1.7.0` y paquete `1.7.0`, informa que no hay commits posteriores y no realiza cambios. El árbol sigue sucio, así que esto no declara elegible el release.
- PostgreSQL temporal: no había servidor activo al cierre; se retiró únicamente el directorio desechable `/tmp/aaud-close-final-pg.YtRfyg`. Ninguna prueba consultó o modificó una base institucional.

### 14.4 Informe accionable de secretos históricos

No se incluyen valores secretos. Gitleaks detectó lo siguiente en el historial; las fechas incluyen UTC y la hora de Panamá (UTC−5):

| Archivo / commit / fecha | Tipo y servicio | Vigencia conocida y riesgo | Acción y rotación segura |
| --- | --- | --- | --- |
| `README.md:24`; `ff1b581d061818354f7e1d7d068fd65d0913db42`; 2026-03-30 15:01:53 UTC (10:01:53 Panamá) | Cadena marcada `generic-api-key`; corresponde a una clave de firma JWT de la aplicación (sesiones/autenticación). | Permanece expuesta en el historial Git. No se confirmó si producción o staging la usaron. El `.env` local ignorado contiene la misma clave pública de ejemplo; por ello debe considerarse comprometida, no una credencial privada segura. Si algún entorno la usa, se podrían falsificar tokens y suplantar roles/cuentas. | El responsable de autenticación/infra debe comparar la huella de la configuración actual de cada entorno sin copiar el valor a tickets o chats. Si coincide o no puede descartarse, generar una clave aleatoria nueva de alta entropía en el gestor de secretos, actualizarla en todas las instancias coordinadamente, reiniciar los procesos, invalidar sesiones firmadas con la clave anterior y comprobar login y rechazo de tokens antiguos. Reemplazar también el valor del `.env` local por uno único. No hace falta ni se debe reescribir historia para que la rotación tenga efecto. |
| `tools/api.http:26`; `044c207774505d0e1b6446f144fc3087b6d7c334`; 2026-03-20 14:28:44 UTC (09:28:44 Panamá) | Token JWT bearer para `GET /api/inventory`; la carga no secreta indica usuario id 4 y rol Técnico. | `iat` 2026-03-18 14:02:06 UTC y `exp` 2026-03-18 15:02:06 UTC: venció una hora después de emitirse y dos días antes del commit. Si el backend valida `exp`, este token ya no concede acceso. No está confirmado si el usuario id 4 era sintético en el entorno emisor. Si la clave de firma sigue activa y comprometida, el riesgo general de falsificación descrito en la fila anterior domina. | El responsable de IAM debe confirmar si id 4 era una cuenta de prueba. Si era real, revisar auditoría de esa cuenta en torno a la emisión y comprobar el rechazo del token vencido; deshabilitar/revocar la cuenta o sus sesiones solo si la revisión lo justifica. Retirar cualquier copia vigente del archivo de prueba. No reescribir el historial ni revocar credenciales institucionales desde esta intervención. |

El escaneo actual del directorio detectó además una entrada `generic-api-key` en `.env:4`; Git lo ignora y no está seguido, pero coincide con el ejemplo histórico de `README.md`. No se modificó este archivo ni se mostró su valor. Durante una comparación automatizada previa, una excepción imprimió accidentalmente la línea histórica con el valor en la salida de herramienta; la incidencia se comunicó en el turno y ese valor debe tratarse como divulgado. La acción correcta es la misma rotación coordinada indicada arriba; no se repite aquí.

### 14.5 Matriz definitiva de cierre

| Estado | Pendiente o resultado | Acción concreta y responsable | Impacto sobre v1.8.0 |
| --- | --- | --- | --- |
| **Completado y verificado** | DNS, conectividad al registro npm y dependencias transitivas, incluidos Prisma, ExcelJS, Nodemon y `ws`. | Ninguna acción técnica conocida; mantener lockfile y overrides revisados. Responsable: mantenimiento de dependencias. | No bloquea. Ambos `npm audit` están limpios. |
| **Completado y verificado** | Cobertura HTTP, PostgreSQL/concurrencia y E2E para incidencias autenticadas, tóners, solicitudes, traslados, administración cubierta, RBAC/alcance, extensiones, auditoría, filtros, paginación, impresión, exportación y escrituras críticas. | Conservar las suites existentes en CI y repetirlas cuando cambien estos contratos. Responsable: desarrollo. | No bloquea. |
| **Completado y verificado** | Sincronización de incidencias con Socket.IO y compatibilidad funcional básica del override `ws@8.23.1`. | Ninguna; probar canales adicionales solo si se habilitan. Responsable: desarrollo backend. | No bloquea en el alcance probado. |
| **Completado y verificado** | Clasificación de avisos de Madge y revisión de las 19 referencias históricas. No hay imports rotos; “19” eran archivos SQL sin símbolos en Graphify. | Ninguna. Mantener Graphify mediante `graphify update .` cuando cambie código. Responsable: desarrollo. | No bloquea. |
| **Completado y verificado** | Validación completa `npm run check`, PostgreSQL aislado, API, E2E, auditoría, Gitleaks, Madge, estructura y Graphify; `git diff --check` y `npm run release:check` también pasaron después de actualizar este documento. | Ninguna repetición necesaria mientras no cambie código o configuración. | No bloquea por métricas ni limitaciones del analizador. |
| **Pendiente no crítico** | Lecturas heredadas que se conservan para auditoría/clasificación histórica; el resto de lectores de impresoras y tóner ya combina inventario central y legacy. La Fase V de retirar legacy sigue pendiente deliberadamente. | Antes de retirar tablas, inventariar lectores restantes, validar el mapeo `legacy_inventory_map` y aprobar retención con DBA y dueño patrimonial. | No bloquea v1.8.0 mientras no se elimine legacy ni se rompa el mapeo. Sí bloquea una futura retirada de esquema. |
| **Pendiente no crítico** | Identificadores `entity_id` históricos de `BD_INVENTORY` no son uniformes; los eventos antiguos y centrales usan dominios distintos. No se reescribieron filas. | El dueño de auditoría decide si conservar ID original con mapeo o planear normalización con respaldo, trazabilidad y pruebas. | No bloquea con los resolutores actuales; bloquea cualquier migración que cambie IDs sin decisión. |
| **Pendiente no crítico** | Alcance futuro: recepciones/despachos/documentos/llantas, catálogo de modelos faltantes, fases MEF/depreciación/revalúo y formularios UI completos para cada extensión. | Producto y Bienes Patrimoniales definen prioridad y requisitos antes de abrir esos módulos. | Fuera del alcance propuesto de v1.8.0; no bloquea si se comunica así. |
| **Pendiente no crítico** | Madge usa heurísticas para alias/resolución; 39 archivos sin símbolos en Graphify y archivos grandes son límites de medición, no defectos funcionales. No se midieron planes `EXPLAIN ANALYZE`. | Repetir métricas o medir rendimiento en copia aislada solo ante una necesidad funcional observada. Responsable: arquitectura/DBA. | No bloquea. |
| **Bloqueado externamente** | Estado real de migraciones, deriva de schema/índices, datos patrimoniales y duración de locks no se inspeccionaron en la BD institucional o producción. | DBA debe entregar un snapshot autorizado y sanitizado o ejecutar en ventana aprobada: `prisma migrate status`, comparación de esquema, conteos/correlaciones y duplicados de reglas; luego respaldar y comprobar restauración antes de planear cambios. No ejecutar migraciones en este cierre. | Bloquea desplegar cambios de esquema hasta contar con evidencia, respaldo y plan aprobado. |
| **Bloqueado externamente** | Rutas productivas de adjuntos y restauración de backups, variables/SMTP y DNS real de Compose no se verificaron desde el entorno local. | DevOps confirma persistencia de `/uploads` y `/fotos_personal`, exclusiones del deploy, backup y restore de archivos+PostgreSQL, DNS y variables sin exponer valores. | Bloquea despliegue si se usan adjuntos/correo o si el entorno depende de esas rutas; no afecta las pruebas aisladas. |
| **Requiere intervención del usuario** | Posible exposición de clave JWT de `README.md` y su coincidencia con el `.env` local; incidente de salida de herramienta registrado en 14.4. | Responsable de secretos confirma si se usó en cada entorno y rota según el procedimiento seguro de 14.4; sustituye el `.env` local. | Bloquea release/autenticación de producción hasta descartar uso o completar rotación e invalidación de sesiones. |
| **Requiere intervención del usuario** | JWT histórico vencido asociado a id 4: identidad real o sintética no confirmada. | IAM confirma titularidad y revisa logs si la cuenta era real; no hay que revocar el token si se verifica expiración, pero sí cualquier sesión aún válida si corresponde. | No bloquea por sí solo si `exp` se valida y la cuenta era sintética; revisar antes de release por su relación con el secreto de firma. |
| **Requiere intervención del usuario** | Autoaprobación de traslados permitida. | Bienes Patrimoniales aprueba la regla recomendada: el solicitante no puede aprobar ni rechazar su propio traslado. Desarrollo implementa 403 y prueba HTTP/concurrencia después de esa decisión. | Bloquea v1.8.0 mientras la aprobación de traslados esté disponible. |
| **Requiere intervención del usuario** | Formulario público de incidencias atribuye reportes a id 2 y limita por IP en memoria de cada proceso. | Dueño de incidencias define atribución (anónimo, identificada o cuenta institucional) y límite compartido entre instancias; recomendado usar almacenamiento compartido y registrar la identidad real solo con política aprobada. | Bloquea exponer públicamente el formulario a escala institucional sin política antiabuso/atribución. |
| **Requiere intervención del usuario** | Endpoint público de niveles SNMP puede consultar impresoras configuradas y revelar nivel/etiqueta; no acepta IP arbitraria. | Seguridad/infra decide si mantenerlo público. Recomendación: restringirlo a sesión/permisos o red institucional y documentar subredes permitidas antes de abrirlo externamente. | Bloquea exposición pública del endpoint hasta aprobación y restricción de acceso. |
| **Requiere intervención del usuario** | Semántica de ajuste de almacén y saldo cero (OBS-011). | Almacén/Finanzas decide si ajuste significa saldo final o delta, qué hacer con cero y cómo compensar una anulación; desarrollo valida y prueba la regla elegida. | Bloquea operaciones de ajuste reales mientras la semántica sea ambigua. |
| **Requiere intervención del usuario** | Revocación de sesiones tras cambio de contraseña y grants de traslados para roles personalizados. | IAM decide si el cambio de contraseña invalida todas las sesiones; responsable de RBAC enumera roles operativos y asigna `inventory_transfers.*` por mínimo privilegio. | Bloquea el uso de esos flujos para cuentas/roles cuya política siga indefinida; no bloquea módulos ajenos. |
| **Requiere intervención del usuario** | Requisito institucional de documentos firmados para el flujo de tóners (OBS-010) y reglas oficiales de estados/transiciones de incidencias. | Dueños funcionales confirman si los documentos son obligatorios y aprueban estados/transiciones; si no, retirar la expectativa de adjuntos inactiva del alcance. | No bloquea v1.8.0 si el adjunto no se ofrece como flujo activo; bloquearlo si se exige evidencia firmada sin ruta validada. |

### 14.6 Propuesta de release v1.8.0 (no ejecutada)

La propuesta `v1.8.0` es **MINOR** por la consulta visible de permisos efectivos y las capacidades patrimoniales compatibles añadidas. Este texto se registró cuando el tag y `package.json` se encontraban en `v1.7.0`. **Actualización 2026-12-07:** el último tag válido del repositorio y `package.json` son `v1.8.0` y `1.8.0`; esa propuesta ya corresponde a la versión etiquetada vigente. La próxima versión requiere su propia clasificación y checklist. `release:check` no sustituye revisión de diff, integración en `main` ni autorización de publicación.

**Agrupación propuesta de commits, sin staging ni creación:**

1. `feat(permissions): expose effective permissions in user profile`
2. `feat(inventory): support patrimonial extension workflows`
3. `fix(incidents): keep authenticated and realtime views in sync`
4. `fix(security): harden sessions, CSRF and request handling`
5. `fix(warehouse): validate atomic stock operations`
6. `refactor(inventory): split repositories and services without contract changes`
7. `test(api): cover isolated PostgreSQL workflows and concurrency`
8. `test(e2e): cover authenticated workflows and exports`
9. `chore(deps): patch vulnerable transitive dependencies`
10. `docs: record release gates and operator checklist`

**Notas de release propuestas:** consulta de “Mis permisos” desde Perfil; alta/edición y clasificación central de bienes patrimoniales; extensiones vía API; correcciones de sesión, CSRF, incidencias/Socket.IO y validación de movimientos; filtros, exportación e impresión verificados; dependencias transitivas actualizadas; pruebas PostgreSQL y navegador ampliadas. No se afirma migración productiva ni despliegue.

**Checklist propuesto para quien autorice el release:**

1. Responsable de secretos confirma/rota la clave JWT expuesta y valida invalidación de sesiones antiguas.
2. Propietarios aprueban autoaprobación, atribución/rate limit de incidencias, exposición SNMP y semántica de ajuste.
3. DBA aporta estado/matriz de migraciones, compara schema y datos en snapshot autorizado y demuestra restauración del respaldo.
4. DevOps valida Node/PostgreSQL, DNS, variables de entorno, persistencia y restore de adjuntos; no imprime secretos.
5. Integrar cambios revisados en `main`, clasificar commits, sincronizar `package.json` con el nuevo tag y exigir árbol limpio.
6. Ejecutar `npm run check`, `npm run test:postgres --workspace=apps/backend`, `npm run test:e2e --workspace=apps/frontend`, ambas auditorías npm, Gitleaks, Madge, `npm run audit:structure`, Graphify, `git diff --check` y `npm run release:check` sobre el candidato final.
7. En ventana aprobada, desplegar artefactos versionados, validar health/login/RBAC/inventario/almacén/incidencias/auditoría y observar logs sin secretos. Mantener artefactos previos y restaurar DB+adjuntos solo si el plan de compatibilidad lo requiere.

No se ejecutaron los pasos de publicación. Los únicos pendientes técnicos inmediatos son resolver, con los responsables indicados, bloqueos de autenticación, autorización, integridad de almacén y validación del entorno de producción.

## 15. Infraestructura Docker portable (2026-12-10)

### Implementación local

- El checkout local es `/var/www/saria`; los archivos Compose fijan `aaud-dev`, `aaud-staging` y `aaud-prod`, con nombres estables de red y volúmenes. Ninguna imagen o volumen depende del nombre o ruta del checkout. SFTP conserva `/var/www/aaud-system` como ruta remota y `uploadOnSave=false`.
- Desarrollo: PostgreSQL `aaud_dev`, backend Nodemon, Vite con proxy HTTP/Socket.IO, Files Nginx de solo lectura y volúmenes separados de `node_modules`. `make dev` construye con Buildx, aplica migraciones y luego inicia los servicios.
- `make seed` conserva solo el seed idempotente de permisos. Historial revisado: `68e4409` agregó tablas y scripts que importaban el catálogo de productos y sinónimos desde un XLSX; las migraciones crean tablas/índices, no esos registros. `d24e85b` retiró intencionalmente ambos scripts y el XLSX. No se restauran ni se inventan datos institucionales.
- `make create-admin` es exclusivo de `ENV=dev`: comprueba etiquetas de Compose, host/puerto/base/usuario y `current_database()`/`current_user`; solicita credenciales en TTY con contraseña oculta, usa bcrypt y la autenticación existente, rechaza duplicados y no reemplaza usuarios. Crea/reutiliza `Administrador` y asigna el catálogo RBAC completo actual.
- `compose.integration.yaml` ejecuta `aaud_test` en `tmpfs`, sin puertos ni volúmenes persistentes. Producción usa backend y frontend no privilegiados, tarea Prisma separada, healthchecks y filesystem de solo lectura. El frontend corre como `101:101`; `/var/cache/nginx` y `/var/run` reciben `tmpfs` con ese propietario. PostgreSQL externo es el modo previsto inicial; hay variante interna opcional sin puerto publicado. Staging usa su propio proyecto/base y loopback `18080`.
- Restauración crea un proyecto y volumen nuevos con red interna, verifica SHA-256 y rechaza rutas absolutas, traversal, enlaces y tipos especiales. El nombre generado usa solo minúsculas válidas para Compose.
- `Makefile` incluye desarrollo, validación, builds locales, migración, seed, alta admin, respaldo, empaquetado de dump PM2, restauración, retención, deploy y rollback condicionados. No se usa `down -v`.
- GitHub Actions valida código, Prisma, PostgreSQL aislado, topologías Compose y builds; Trivy y el análisis de archivos `.env`/secretos están preparados. GHCR tiene publicación manual con etiquetas SHA/SemVer y digest; nunca despliega. El workflow no se ejecutó en GitHub y no se publicó ninguna imagen.
- Apache/PM2 y `infrastructure/deploy.sh` continúan con `/var/www/aaud-system`. El ejemplo de Apache propone `saria.aaud.gob.pa` hacia `127.0.0.1:8080`, sin cambios en servidores.

### Evidencia ejecutada en este checkout

- La última ejecución de `make test` terminó con código **0** dentro de Docker: validó Prisma, lint, pruebas de backend/frontend/herramientas, build Vite y PostgreSQL **32/32**; se aplicaron 43 migraciones a `aaud_test`. El caso de administrador verificó autenticación bcrypt, ausencia de sobrescritura y los 75 permisos RBAC. Una ejecución anterior reportó backend **230/230**, frontend **60/60** y herramientas **14/14**.
- `make seed` pasó dos veces contra una base vacía desechable después de aplicar 43 migraciones: quedaron **75 permisos**, 0 roles y 0 asignaciones; el segundo seed conservó las mismas cantidades. No se inició una cuenta en el `aaud-dev` persistente.
- Smoke Docker aislado: backend `/health` y frontend respondieron HTTP 200; Files corrió como UID 101 y `nginx -t` pasó; Nodemon reinició y Vite registró `page reload src/main.jsx` tras modificar archivos de prueba.
- PostgreSQL conservó una tabla/fila sintética y Files conservó un archivo después de recrear ambos contenedores. `make backup` creó dump y archivo; `make restore` verificó los tres SHA-256 y restauró ambos datos a un PostgreSQL/volumen nuevo. Se limpiaron solo los volúmenes temporales de esos proyectos después de confirmar sus etiquetas; no se usó `down -v` y permanecieron los tres volúmenes existentes de `aaud-dev` y `portainer_data`.
- Buildx construyó las imágenes locales `saria-aaud-backend:local`, `saria-aaud-migrate:local` y `saria-aaud-frontend:local`, además de la imagen para los runners Docker. El escaneo local no encontró archivos `.env` ni secretos detectables en sus sistemas de archivos/configuración; las imágenes backend/migración usan `node` y frontend `101:101`. El smoke test del frontend confirmó UID/GID `101:101`, `nginx -t`, `/healthz` HTTP 200 y `/` HTTP 200 con los `tmpfs` de producción.
- `docker compose config --quiet` pasó para desarrollo, integración, producción, staging y restauración; `make test` y los smokes de backup/restauración y persistencia permanecen aislados. El diagnóstico local de puertos detectó al propietario sintético de un puerto ocupado y dejó pasar los puertos libres o del proyecto `aaud-dev`.
- La definición YAML de Actions y sus **15** bloques `run` pasaron validación estática (`bash -n`). `graphify update .` registró **2,755 nodos, 6,866 aristas y 183 comunidades**. `git diff --check` pasó al cierre de esta actualización.
- El acceso de desarrollo no pudo enlazar el socket Docker en sandbox; con acceso local autorizado se verificó Docker Engine **29.9.2**, Compose **v2.40.2-desktop.1** y Buildx **v0.38.1**. No está definida `COMPOSE_BAKE`. El Makefile usa Buildx directo para evitar el panic de Compose Bake observado en este host. No se usa `COMPOSE_BAKE=false`.
- La suite Docker, imágenes locales, escaneo estático de secretos, permisos/runtime Nginx y portabilidad de Compose fueron probados localmente; el flujo de producción/staging solo se validó por configuración y pruebas sintéticas, sin arrancarlo contra servicios o datos reales.

### Límite de validación Docker y riesgos abiertos

- La suite automatizada se ejecutó localmente; el workflow de GitHub, Trivy y la publicación GHCR no se ejecutaron. No se verificó la visibilidad del paquete en GHCR ni se publicaron imágenes.
- El workflow de GitHub Actions y Trivy no se ejecutaron en GitHub. La publicación GHCR es manual y no fue iniciada; la privacidad efectiva de los paquetes debe confirmarse en GitHub antes de publicar. No se arrancaron servicios Docker de staging o producción.
- No se verificaron en producción: topología/versión de PostgreSQL, migraciones aplicadas, vhost/TLS, rutas/permisos de archivos, DNS ni secretos. No se conectó a servidores ni bases institucionales.
- El historial de secreto JWT sigue siendo un gate de rotación confirmado por responsables. Las rutas estáticas `uploads`/fotos pueden exponer contenido y necesitan validación de clasificación/permisos. La ruta de upload de adjuntos de tóners no existe en el router backend auditado.
- Se conserva una sola réplica backend: el rate limit público de incidencias vive en memoria por proceso y no existe coordinación entre réplicas.
- El backup de base y archivos no es atómico; el corte requiere pausar escrituras y conservar una restauración verificada. Las migraciones Prisma no tienen rollback automático; las imágenes previas solo permiten rollback si el esquema es compatible.

La versión oficial continúa en `v1.8.0`/`package.json` `1.8.0`. Este trabajo no cambia número de versión, no crea commit/tag/release, no publica imágenes, no despliega y no toca datos de producción.
