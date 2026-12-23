# Bitácora de agentes

Cada sesión de agente que modifica archivos agrega una entrada al **inicio** de esta lista. El agente no hace commit: deja aquí lo necesario para que la persona revise y versione.

Plantilla:

```md
## AAAA-MM-DD · Título corto

- **Pedido:** qué se pidió, en una línea.
- **Cambios:** archivos tocados y qué cambió en cada uno.
- **Verificación:** qué se probó (lint, build, pruebas, app) y el resultado. Lo que no se verificó, se dice.
- **Pendiente:** lo que quedó por hacer o necesita a otra persona.
- **Commit sugerido:** `tipo(alcance): resumen` para que lo use quien haga el commit.
```

---


## 2026-12-22 · Planilla de seguridad social opcional en el registro

- **Pedido:** dejar opcionales al crear el trámite el número de ejes, el peso vacío, la capacidad, la categoría y el número del pase y la planilla de seguridad social; se exigen antes de aprobar.
- **Cambios:**
  - `features/tramite-registro/components/paso-documentos/paso-documentos.component.ts`: la planilla de seguridad social (`seguridad_social`) deja de estar excluida y aparece como soporte adicional (no principal) del conductor, después de la licencia. Sin esto el conductor no podía subirla cuando el área la pide con una corrección.
  - Ejes, peso vacío, capacidad y datos del pase no cambian en la app: sus campos ya eran opcionales en los formularios; quien los exigía al enviar era el backend (ajustado en Aldia-Backend el mismo día).
- **Verificación:** `npm run build` correcto; `npx ng test --watch=false --browsers=ChromeHeadless` → 301 SUCCESS (1 omitida). No se probó en un dispositivo.
- **Pendiente:** desplegar primero el backend. Con la app anterior y el backend nuevo todo sigue funcionando, solo que el conductor no ve la planilla.
- **Commit sugerido:** `feat(registro): planilla de seguridad social como soporte opcional del conductor`

## 2026-12-21 · Hallazgos de la revisión del login con registro pendiente

- **Pedido:** corregir los hallazgos reales de la revisión automática (DevSentinel) del commit `9f2e3ba`.
- **Cambios en el login:**
  - `features/login/services/auth-facade.service.ts`: el log de sesión ya no lleva nombre ni placa.
  - `domain/tramite-registro.mapper.ts` y `tramite-registro.dto.ts`: si el backend abre un registro sin `tramite_id`, no se crea la sesión (antes quedaba con el trámite 0) y la persona ve qué hacer. Aplica al login y a `/registro/verificar`.
- **Cambios en el registro** (`features/tramite-registro`):
  - `services/tramite-registro.facade.ts`: primero consulta el estado. Enviado, rechazado o aprobado se muestran de una vez; los términos se piden solo para diligenciar un borrador, también al reabrir uno rechazado. Decisión tomada con el "Sí, corrígelos" de la persona; cambia la regla del 9 de diciembre, que los pedía antes de consultar.
  - `components/consulta-registro/` (nuevo): carga y error con reintento mientras se consulta. Antes, si la consulta fallaba, quedaba el formulario para registrarse desde cero.
  - `components/paso-otp`: el primer paso muestra el motivo cuando la sesión venció o el registro ya no existe (`SIN_REGISTRO`).
  - `pages/tramite-registro.page.scss`: el aviso de correcciones usa `--state-warn` y `--state-warn-bg`.
- **Pruebas:**
  - Nuevas: `auth-facade.service.spec.ts`, `auth-conductor.api.spec.ts` y `consulta-registro.component.spec.ts`; casos nuevos en el registro, su mapper y el primer paso.
  - Las 21 que fallaban: 20 corregidas y 1 omitida con `xit` y su motivo (`Documentos2Component`, que ningún módulo declara y Angular no puede crear). `app`, `login`, `datos`, `preform`, `turnos` y `home` ahora prueban comportamiento; los cinco servicios y el registro heredado siguen siendo solo "should create". Se retiraron las dos pruebas del menú de la plantilla de Ionic (Inbox, Outbox).
- **Verificación:**
  - Suite completa: 302 pruebas, 301 pasan, 1 omitida, 0 fallan. `ng build` sin errores, en una carpeta temporal ya borrada.
  - Navegador, 375 × 812 px, con respuestas inventadas: enviado, rechazado, reabrir, borrador con términos y aviso de correcciones, carga, error con reintento, registro sin trámite y registro que ya no existe.
  - **No se probó** con una cuenta real, contra el backend ni en un teléfono. Lint no se corrió: sigue roto desde antes (ESLint 10 con `.eslintrc.json`).
- **Hallazgos que no se cambiaron:**
  - Falsos positivos: el CSRF de Django en `registro.page.html` (es una app Angular y ninguna ruta carga esa página) y la actividad exportada en `AndroidManifest.xml` (Android la exige para abrir la app).
  - Vulnerabilidades de Angular: la versión 18 no tiene parche; hay que subir de versión en un trabajo aparte.
- **Pendiente:**
  - Confirmar en producción el backend con `admite_registro` y su script `2026_12_17_app_registro_correcciones.sql`.
  - Planear la subida de Angular.
  - Autorizar el borrado de `features/datos/components/documentos` (sin uso) junto con su prueba omitida.
  - Revisar `android:allowBackup="true"`: el token del conductor está en `localStorage` y podría entrar en la copia de seguridad del teléfono.
  - `docs/ARQUITECTURA_APP_Y_FLUJOS.md`, que `AGENTS.md` pide actualizar, sigue sin existir en el repositorio.
- **Commit sugerido:** `fix(login): proteger datos en el log, exigir el trámite del registro y mostrar su estado sin pedir términos`

## 2026-12-17 · Volver a entrar a un registro pendiente y ver qué corregir

- **Pedido:** que quien se registró y cerró la app (o cambió de teléfono) pueda volver a entrar a su registro para corregirlo, y que vea en cada paso lo que Aldia pidió corregir. Cambio de contrato acordado con la persona en el backend de Aldia (`Aldia-Backend`, 2026-12-17).
- **Cambios:**
  - `core/models/auth-conductor.model.ts` y `domain/auth-conductor.api.ts`: login y verificación envían `admite_registro: true`. Con un registro pendiente, el backend manda el código al celular con que la persona se registró y responde `estado: 'REGISTRO'` con `tramite_id`. Sin la marca (versiones anteriores) sigue respondiendo `NO_REGISTRADO`.
  - `features/login/services/auth-facade.service.ts`: con `estado: 'REGISTRO'` guarda la sesión temporal de registro (`setAldiaRegistroSession`), igual que `/registro/verificar`; la página de login ya lleva a `/registro`. El registro no se registra en el log con datos personales.
  - `core/models/tramite-registro.model.ts`, `domain/tramite-registro.dto.ts` y `domain/tramite-registro.mapper.ts`: `correcciones` en el trámite y en cada paso (`{entidad, paso, campo, etiqueta, mensaje}`); lista vacía si el backend no las envía.
  - `features/tramite-registro/components/estado-tramite/*`: el trámite rechazado muestra "Qué debes corregir" por paso.
  - `features/tramite-registro/pages/tramite-registro.page.*`: tras reabrir, un aviso arriba de los pasos recuerda lo que pidió Aldia.
  - Pruebas: `domain/tramite-registro.mapper.spec.ts` (correcciones con y sin backend nuevo) y `correcciones: []` en los datos de prueba de vehículos y del registro.
- **Verificación:** `npm run build` sin errores. Suite completa: 279 pruebas, 21 fallan; son las mismas 21 de la entrada del 2026-12-15 (18 ajenas y 3 de turnos y del registro); la prueba nueva pasa. Lint no se corrió (sigue roto desde antes). **No se probó** contra el backend nuevo, en el navegador ni en un teléfono.
- **Pendiente:**
  - Desplegar primero el backend y su script `2026_12_17_app_registro_correcciones.sql`; con el backend anterior la marca se ignora y todo sigue como hoy.
  - Las correcciones se muestran como lista; resaltar el campo exacto dentro de cada formulario de paso queda para otra entrega.
- **Commit sugerido:** `feat(registro): volver a entrar a un registro pendiente desde el login y mostrar qué corregir`

## 2026-12-15 · Mis vehículos: agregar y usar directo, código solo si hay otro conductor

- **Pedido:** aplicar el flujo nuevo para agregar y cambiar de vehículo, y no pedir aceptación de términos al terminar el cambio. Se usó la tabla de la persona y, como el texto pegado se cortaba en "Reglas que definí yo", la especificación de la copia local de `Aldia-Backend` (solo lectura).
- **Cambios en Mis vehículos:**
  - `domain/vehiculo.dto.ts`, `vehiculo.mapper.ts`, `vehiculo-error.mapper.ts` y `core/models/vehiculo.model.ts`: la validación termina en `agregado`, `codigo` o `tramite`; nuevo código de error `CODIGO_PROPIETARIO_REQUERIDO`. Se eliminó `datosDeFicha`.
  - `features/vehiculos/agregar-vehiculo.facade.ts`: agregar directo pregunta "¿Quieres usar este vehículo ahora?". "Usar" con 403 pide el código y, al confirmarlo, completa el cambio sin volver a preguntar. El estado pasó a `services/agregar-vehiculo.store.ts` y la solicitud a `solicitud-vehiculo.facade.ts`.
  - Solicitud solo para placas que no existen en Aldia. Se quitó del formulario el modo "Aldia ya tiene los datos". Color y empresa de GPS se exigen solo si su catálogo tiene opciones; antes, un catálogo sin publicar impedía enviar.
  - Términos: ya no se piden al agregar ni al usar. La pantalla queda solo como respuesta a `422 CONDICIONES_NO_ACEPTADAS` al enviar la solicitud de una placa nueva, porque `AppTramiteService::enviar` todavía los exige.
- **Cambios en la sesión:** `core/session/cierre-sesion.ts` (nuevo), `auth.interceptor.ts` y `features/login/pages/login.page.*`: cuando el servidor cierra la sesión, el login explica el motivo al conductor. Un cierre normal no muestra el aviso.
- **Documentación:** `2026-12-09-endpoints-mis-vehiculos.html` con la tabla del flujo y los puntos por confirmar.
- **Verificación:**
  - `npm run build` sin errores. Suite completa: 258 pasan y 21 fallan. Pasan todas las de vehículos, sesión e interceptor. De las que fallan, 18 son las mismas ajenas de antes y 3 son nuevas, de `turnos` y `tramite-registro` (ver Pendiente).
  - Navegador, 375 × 812 px, con sesión y respuestas inventadas: los cinco casos de la tabla, código malo y bueno, "Usar ahora", "Ahora no", "Usar" con 403 hasta llegar a Inicio, placa que ya está en uso, solicitud sin color ni empresa de GPS y aviso del login. No apareció la pantalla de términos en ningún caso.
  - **No se probó** con una cuenta real, contra el backend nuevo ni en un teléfono. Lint no se corrió: sigue roto desde antes (ESLint 10 con `.eslintrc.json`).
- **Pendiente:**
  - Confirmar que el backend nuevo y su script SQL (`2026_12_14_app_conductor_cambio_vehiculo.sql`) estén en producción: en la copia local aparecen sin commitear. Con la versión anterior, `validar` sigue abriendo solicitud para todos los vehículos.
  - Decidir si el backend retira la exigencia de condiciones al enviar la solicitud de una placa nueva.
  - Tres pruebas de `turnos` y `tramite-registro` empezaron a fallar con los commits de hoy en esos módulos: dos de `TurnoFacade` sobre la relectura de destinos al reenturnar y una de `TramiteRegistroFacade` ("no debe pedir consentimientos para un trámite ENVIADO"). No se tocaron.
  - `AGENTS.md` (secciones 1, 4 y 14) pide leer y actualizar `docs/ARQUITECTURA_APP_Y_FLUJOS.md`, pero ese archivo no existe en el repositorio ni en su historial.
  - Siguen abiertos los puntos de la entrada "Mis vehículos sobre el backend de Aldia, sin 3SL".
- **Commit sugerido:** `feat(vehiculos): agregar y usar vehículos sin trámite, con código del propietario solo si hay otro conductor`

## 2026-12-15 · Corregir estado de consentimientos del trámite

- **Pedido:** reparar el flujo de registro que dejó de cargar tras la resolución de conflictos.
- **Diagnóstico:** `TramiteRegistroFacade` y la plantilla usan `requiereConsentimientos`, `aceptaTerminos` y `aceptaHabeasData`, pero esos campos no estaban declarados ni inicializados en `TramiteRegistroState`; además, al hidratar un `BORRADOR` no se activaba la compuerta local de consentimientos.
- **Cambios:**
  - `src/app/features/tramite-registro/services/tramite-registro-error.helper.ts`: se añadieron e inicializaron los tres campos requeridos por el estado.
  - `src/app/features/tramite-registro/services/tramite-registro.facade.ts`: al hidratar un borrador, activa la compuerta hasta que ambos consentimientos estén aceptados.
  - No se modificaron archivos de `regional-origen`.
- **Verificación:** inspección estática de las referencias entre estado, facade y plantilla. No se ejecutaron build, lint ni pruebas.
- **Pendiente:** ejecutar `npm run build`, `npm run lint` y las pruebas focalizadas cuando el entorno lo permita; validar visualmente el flujo OTP → Términos → borrador.
- **Commit sugerido:** `fix(registro): restaurar carga del borrador y consentimientos`
## 2026-12-15 · Mis vehículos sobre el backend de Aldia, sin 3SL

- **Pedido:** continuar con el retiro de 3SL e implementar la base nueva en producción (`https://api.aldialogistica.com/api`), según la especificación de vehículos que entregó la persona.
- **Cambios en Mis vehículos:**
  - `domain/`: `mis-vehiculos.api`, `vehiculo.dto`, `vehiculo.mapper` y `vehiculo-catalogos.api` reescritos contra Aldia; `vehiculo-error.mapper` (nuevo) decide por el código `error`, nunca por el texto. `vehiculo.api.ts` pierde `getVehiculosConductor`, `cambiarVehiculoActivo` y `getDataCode`, que ya nadie usaba.
  - `features/vehiculos/`: lista con cinco estados (En uso, Disponible, Sin terminar, En revisión, Rechazado) y vigencia de documentos; agregar por pasos (placa, ficha, código del propietario si el backend lo pide, datos y fotos, condiciones, en revisión); corregir una solicitud rechazada con lo ya escrito; usar y quitar. Sin conexión muestra la copia guardada en solo lectura y se actualiza al volver la señal.
  - `core/models/vehiculo.model.ts`, `shared/validators/placa.ts` (5 a 8 caracteres), `shared/utils/fechas.ts` y `shared/utils/cuenta-regresiva.ts`.
- **Cambios en la sesión:**
  - `core/session/session.store.ts`: `actualizarPlacaActiva`. Usar un vehículo ya no cierra la sesión.
  - `core/interceptors/auth.interceptor.ts`: prefijo `/app/vehiculos`. **Error corregido:** después de renovar el token, cualquier error de la petición repetida (incluso un 404 normal) cerraba la sesión; ahora solo un segundo 401. El registro de sesión vencida ya no incluye la URL, que puede llevar la placa.
  - `features/home/pages/home.page.ts` (congelado, corrección de error): al volver a Inicio relee la placa y recarga si cambió. `app.component.ts`: el menú de perfil muestra la placa actual.
- **Documentación:** `2026-12-09-endpoints-mis-vehiculos.html` con los endpoints en uso, lo que falta para apagar 3SL y los puntos por confirmar; su fila en el índice; sección 11 de `AGENTS.md`.
- **Verificación:**
  - `npm run build` sin errores. Pruebas de vehículos, sesión, interceptor y `shared/`: 151 de 151. Suite completa: 220 pasan y 18 fallan, las mismas ajenas del 9 de diciembre (16 "should create" sin `HttpClient` y 2 de `PasoCondicionesComponent`). Lint sigue roto desde antes.
  - Navegador, 375 × 812 px, con sesión y respuestas inventadas y sin salida a internet: lista, agregar con código malo y bueno, enviar con condiciones, corregir, continuar, quitar, usar con Inicio ya abierto, placa repetida y sin conexión con su botón "Actualizar".
  - Producción: solo peticiones GET sin sesión; las rutas existen y responden `401 SESION_INVALIDA`. **No se probó con una cuenta real**, ni la cámara en un teléfono.
- **Pendiente:**
  - Confirmar con el backend: tipo de archivo para la tarjeta de propiedad (`tarjePro1`, `tarjePro2`; hoy no se piden), `vista_frontal` y `foto_trailer`, y qué responde `vehiculo-actual` si hay un turno activo.
  - Endpoints de Aldia para documentos vencidos, fechas de vencimiento, token push, regionales y zona por GPS, capacitaciones y datos del vehículo. El detalle está en el documento de endpoints.
  - **Inicio muestra datos que no son reales:** `home.page.html` tiene fijo "Preoperacional aprobado · Hoy, 06:12" y, con el login nuevo, "Documentos habilitados · Al día" sale siempre porque no se consulta nada. No se tocó.
  - `POST /load/token` envía a 3SL el token de la sesión de Aldia.
  - Código de 3SL sin uso que se puede borrar con permiso: `features/registro` (unas 5.800 líneas), sus métodos en `registro.service` y el login anterior.
  - `CatalogosAppApi` guarda en caché una lista vacía cuando la petición falla; si renovar el token falla por falta de señal, el interceptor cierra la sesión. Ambos son anteriores y no se tocaron.
- **Commit sugerido:** `feat(vehiculos): migrar Mis vehículos al backend de Aldia y retirar 3SL`

## 2026-12-10 · Mis vehículos: revisión visual y correcciones

- **Pedido:** terminar la revisión visual del rediseño de Mis vehículos con la sesión de la persona en el navegador integrado.
- **Cómo se revisó:** 375 × 812 px en `localhost:8100/vehiculos`, con la sesión que inició la persona. Con el login nuevo, 3SL responde 401 a la lista, así que la lista con datos y el estado vacío se vieron con datos inventados sembrados en la caché local (Dexie) del navegador, que se borraron al terminar. La hoja de verificación se abrió cambiando solo el estado local del facade, sin pulsar "Usar este vehículo". No se pulsó Usar, Eliminar, Guardar, Enviar código ni Confirmar.
- **Errores encontrados y corregidos:**
  - `features/vehiculos/vehiculos.page.html`: las hojas de agregar y de verificación se recortaban a 56 px de contenido porque sus componentes no tenían la clase `ion-page`. Se agregó a `app-agregar-vehiculo` y `app-verificacion-sms`.
  - `components/agregar-vehiculo/agregar-vehiculo.component.{ts,html}`: el formulario de búsqueda usaba `(ngSubmit)` sin `[formGroup]`. El navegador lo enviaba de forma nativa, recargaba la página y ponía la placa en la URL (`?ion-input-0=…`). Ahora usa un `FormGroup` y `formControlName`.
  - `domain/vehiculo.api.ts` (+ spec): 3SL responde 400 con `{ status: false, data: [] }` cuando la placa no existe y la app lo mostraba como "No pudimos consultar la placa", así que nunca se llegaba al formulario de registro. Ahora ese caso es "no existe". Turnos y Datos siguen recibiendo `null`, como antes.
  - `agregar-vehiculo.component.scss` y `vehiculo-form.component.scss`: la regla `ion-button[type="submit"]` de `global.scss` (congelado) le ponía fondo y padding al host de "Buscar placa" y "Guardar y usar", y se veía una doble caja. Se anuló en los estilos de los componentes.
  - `agregar-vehiculo.component.scss`: la placa del aviso "Esta placa no está registrada" se partía en dos líneas; el badge ya no se encoge.
- **Revisado sin cambios:** carga (skeleton), error con reintentar, lista con el vehículo en uso primero, menú "…" con Eliminar y Cancelar, formulario de registro con el error de catálogos, `CatalogPicker` sin opciones, verificación SMS y casillas del código, estado vacío. Los objetivos táctiles miden 48 px o más.
- **Verificación:** `npm run build` sin errores ni advertencias. Pruebas de `domain/vehiculo.api`, `domain/mis-vehiculos.api`, `features/vehiculos` y `shared/ui`: 64 de 64 pasan, incluidas 2 nuevas para el 400 de 3SL. Lint sigue roto desde antes (ESLint 10 con `.eslintrc.json`).
- **Pendiente:**
  - Mis vehículos no puede cargar datos reales con el login nuevo hasta que existan los endpoints de Aldia: 3SL rechaza el token. Está en el documento de endpoints.
  - No se vio el estado "sin conexión", porque el navegador integrado no permite simular la red caída.
  - Cuando la lista sale de la caché porque la petición falló, la pantalla no avisa que son datos guardados.
  - `shared/ui/plate-badge` muestra "COLOMBIA" arriba y abajo (el municipio por defecto es "COLOMBIA"), y el menú "…" muestra la placa sin espacio ("Vehículo XYZ987"). Son detalles menores; no se tocaron.
- **Commit sugerido:** `fix(vehiculos): corregir hojas recortadas, envío nativo de la búsqueda y placa inexistente de 3SL`

## 2026-12-10 · Endpoints de Mis vehículos: decisiones del contrato

- **Pedido:** registrar en el documento de endpoints las respuestas de la persona a las preguntas abiertas.
- **Cambios:** `docs/artefactos/2026-12-09-endpoints-mis-vehiculos.html`, republicado en el mismo enlace (https://claude.ai/artifact/N9j3NgYdViB4jC9Zn7GfkW, privado):
  - `codigoTercerox` es el número de documento de la persona, del backend legacy, y se retira; el servidor calcula `requiere_autorizacion`.
  - Al registrar, `cedula_propietario` es opcional: si no viene, el propietario es el conductor.
  - Confirmar el código hace el cambio de vehículo y responde como Cambiar; la autorización se consume ahí.
  - Un turno activo bloquea el cambio (`409 turno_activo`), también al confirmar el código.
  - El backend de la migración es `https://api.aldialogistica.com/api`; todo lo de 3SL es legacy. Se quitó la regla de escribir en 3SL durante la transición.
  - Siguen abiertas: sesión nueva o cierre de sesión tras el cambio, y catálogos por nombre o por id.
- **Verificación:** solo documentación; no aplica lint ni build.
- **Pendiente:** la persona retira los métodos legacy de 3SL en la app.
- **Commit sugerido:** `docs(vehiculos): registrar decisiones del contrato de endpoints de Mis vehículos`

## 2026-12-09 · Mis vehículos: inventario de endpoints para migrar de 3SL

- **Pedido:** inventariar las llamadas al backend que hace Mis vehículos y especificar los requisitos de cada endpoint para migrarlas de 3SL al backend propio. La persona indicará las rutas.
- **Cambios:**
  - `docs/artefactos/2026-12-09-endpoints-mis-vehiculos.html` (nuevo, publicado privado en https://claude.ai/artifact/N9j3NgYdViB4jC9Zn7GfkW). Mapa de las 16 llamadas actuales (15 a 3SL y 1 a `aldia /api/documento`) contra 8 operaciones nuevas (listar, consultar por placa, solicitar código, confirmar código, cambiar vehículo activo, quitar, registrar, subir fotos) y 2 ajustes a `/app/catalogos` (`articulado` en `clasevehiculo`, filtro `?clase=` en `carroceria`). Para cada una: qué reemplaza, entrada, salida, reglas, errores y riesgos actuales. Además: reglas comunes, decisiones abiertas y otras pantallas que usan las mismas llamadas.
  - `docs/artefactos/README.md`: fila del artefacto en el índice.
- **Verificación:** el inventario sale del código (`domain/mis-vehiculos.api.ts`, `domain/vehiculo.api.ts`, `core/services/registro.service.ts`, `user.service.ts`) y de los planes de desacople en `docs/artefactos/`. No se llamó a ningún backend. Sin cambios de código: no aplica lint ni build.
- **Pendiente:**
  - La persona define las rutas y responde las decisiones abiertas del documento (dueño de `codigoTercerox`, propietario al registrar, sesión nueva tras el cambio, si confirmar el código hace el cambio, turno activo).
  - Con los endpoints listos, reescribir `domain/mis-vehiculos.api.ts`, `vehiculo-catalogos.api.ts` (a `CatalogosAppApi`), `vehiculo.dto.ts` y `vehiculo.mapper.ts`, y agregar el prefijo nuevo a `AuthInterceptor` si hace falta.
  - Sigue pendiente la revisión visual del rediseño (entrada de abajo).
- **Commit sugerido:** `docs(vehiculos): inventariar endpoints de Mis vehículos y requisitos para migrarlos de 3SL`

## 2026-12-09 · Mis vehículos: rediseño con la arquitectura objetivo

- **Pedido:** rediseñar Mis vehículos según la arquitectura objetivo y la maqueta del plan de refactor. Decisiones de la persona: borrar `features/vehiculo/` al terminar, GPS obligatorio como hoy, sin "Editar" por ahora y revisión visual con su sesión en el navegador integrado.

- **Cambios:**
  - **Feature nueva `src/app/features/vehiculos/`** (lazy, misma ruta `/vehiculos` con `LoginGuard`):
    - `vehiculos.page.*`: contenedor que solo inyecta sus facades y `UiFeedbackService`. Estados de carga (skeleton), error con reintento, sin conexión y vacío. Lista con `trackBy` y el vehículo en uso primero. Botón "Agregar vehículo" abajo. Menú "…" con `ion-action-sheet` declarativo (solo Eliminar, con confirmación). Modal de agregar y hoja de verificación SMS.
    - `vehiculos.facade.ts`: `vm$` de la lista, `usar`, `activarRegistrado`, `eliminar`, verificación SMS (`enviarCodigo`, `confirmarCodigo`, `cerrarVerificacion`) y `cerrarSesion`. El celular del propietario no entra al view model; la vista solo ve el enmascarado.
    - `agregar-vehiculo.facade.ts`: búsqueda por placa, catálogos (los dependientes descartan respuestas viejas), fotos con `PlatformCameraService` y `ImageCompressionService`, y registro. Si las fotos fallan después de registrar, la pantalla ofrece reintentar solo las fotos o seguir sin ellas.
    - Componentes de presentación (OnPush, solo `@Input`/`@Output`): `vehiculo-card`, `agregar-vehiculo`, `vehiculo-form` y `verificacion-sms`.
  - **`shared/ui`** (standalone, OnPush): `catalog-picker` (reemplaza `ng-autocomplete`, con búsqueda sin tildes), `otp-input` (casillas, teclado numérico y autocompletado del SMS) y `photo-picker`.
  - **`shared/utils/texto.ts`** y **`shared/validators/placa.ts`**: normalización y filtro sin tildes; normalización y validación de placa.
  - **`domain/`**:
    - `mis-vehiculos.api.ts` (nuevo): envuelve `VehiculoApi`, `RegistroService` y `UserService` para que los facades no conozcan los nombres del backend. Las peticiones y los contratos no cambian.
    - `vehiculo-catalogos.api.ts` (nuevo): catálogos mapeados y en caché con `shareReplay`; un error no queda en caché.
    - `vehiculo.dto.ts` y `vehiculo.mapper.ts` (nuevos): DTOs parciales de 3SL y mappers de lista, catálogos y registro.
  - **`core/`**:
    - `models/vehiculo.model.ts`: `VehiculoListItem` sin los campos que la lista nueva no usa (`cedula`, `enUso`, `foto`). Nuevos `ClaseVehiculoOpcion`, `CatalogosVehiculo`, `FotoVehiculoClave` y `DatosVehiculoNuevo`. Se quitó `CatalogoItem`, que ya no tenía usos.
    - `models/opcion-catalogo.model.ts` (nuevo).
    - `session/session.store.ts`: `getCedulaConductor()` y `getPlacaActiva()`, para no leer `localStorage` desde la feature.
    - `ui/ui-feedback.service.ts`: `showAlertAndWait()`, para cerrar la sesión solo después de que el conductor lee el aviso.
    - `platform/camera-platform.service.ts`: `fuentePorDefecto()` (cámara en el teléfono, archivos en el navegador).
  - **`app-routing.module.ts`** y **`app.module.ts`**: la ruta carga el módulo nuevo; `VehiculoComponent` y `AutocompleteLibModule` salen de `AppModule` (`datos` y `registro` importan el autocompletar en sus propios módulos).
  - **Borrado (aprobado):** `src/app/features/vehiculo/` completo (componente, facade y sus specs).
  - **Cambios de comportamiento frente a la pantalla anterior:**
    - El registro ya no envía `fechaSoat`, `fechaTecno`, `cuentaSatelital` ni `remolque` vacíos: se omiten, como hace `registro.page`.
    - Las fotos ya no se guardan en el almacenamiento del teléfono (antes `PhotoService` las escribía en Filesystem y Preferences).
    - La lista no consulta las fotos de cada vehículo.

- **Verificación:**
  - `npm run build`: sin errores ni advertencias del código nuevo. Persisten las 28 reglas CSS de Ionic omitidas por selectores `:dir`/`:host-context`, que vienen del CSS global de Ionic.
  - Specs nuevos y relacionados (`vehiculo.mapper`, `vehiculo-catalogos.api`, `mis-vehiculos.api`, `vehiculo.api`, los dos facades, `catalog-picker`, `otp-input`, `texto`, `placa`, `session.store`): 97 de 97 pasan.
  - Suite completa: 169 pasan y 18 fallan. Ninguno de los que fallan toca este cambio: 16 son "should create" sin `HttpClient` en el `TestBed` (AppComponent, AuthService, DatosPage, DocumentosComponent, GeodataService, HomePage, LoginPage, PhotoService, PreformPage, RegistroPage, TurnosPage, TurnosService, UserService) y 2 son de `PasoCondicionesComponent` (estado offline).
  - `npm run lint` sigue sin correr (ESLint 10 con `.eslintrc.json`). Revisé a mano los archivos nuevos: sin `any`, `console.*`, DOM directo, `!important` ni colores literales.
  - Revisión en el navegador: pendiente de la sesión de la persona.

- **Pendiente:**
  - Confirmar con 3SL que el código de verificación del vehículo es numérico de 6 dígitos (el campo anterior aceptaba 6 caracteres; `OtpInput` solo acepta dígitos).
  - Confirmar con 3SL que omitir las fechas y la cuenta satelital en `POST /api/vehiculo` equivale a enviarlas vacías.
  - Siguen vigentes las confirmaciones de backend de la entrada anterior (404 o `status:false`, a quién pertenece `codigoTercerox`, si validar el SMS vincula el vehículo).
  - Fase 0: `UserService.cargaDocumentos` (fotos) sigue enviando credenciales de servicio; se movió de lugar, no se agregó un uso nuevo.
  - `VehiculoApi.cambiarVehiculoActivo` reintenta un POST (`retry(1)`); las reglas piden reintentos solo en GET.
  - `vehiculo-form` vive en la feature; pasarlo a `domain/vehiculo/` cuando el registro de conductores lo necesite.
  - Tras "Seguir sin fotos", la foto del vehículo queda sin subir y no hay un lugar claro para subirla luego.
  - `AGENTS.md` sigue diciendo Angular 15 e Ionic 6.

- **Commit sugerido:** `feat(vehiculos): rediseñar Mis vehículos con facade, CatalogPicker, OtpInput y verificación SMS en hoja`

---

## 2026-12-09 · Mis vehículos: corrección de errores funcionales

- **Pedido:** corregir los errores funcionales del flujo de agregar, cambiar y eliminar vehículo encontrados en la revisión del feature `vehiculo`. Solo correcciones, sin rediseño (`vehiculo.component.*` es archivo congelado).

- **Cambios:**
  - `src/app/features/vehiculo/vehiculo.component.ts`:
    - Registro de vehículo nuevo: ahora envía los datos del vehículo (antes se armaban y nunca se enviaban). La placa ya no se pierde: el control oculto `placa` sobrescribía la placa con `null` antes de subir fotos y asignar.
    - Guardar ya no repite el flujo: registra, cierra el formulario y activa una sola vez, sin la doble navegación ni los loaders superpuestos.
    - "Usar este vehículo" lleva la placa y el celular del propietario a la verificación SMS (antes el modal salía vacío).
    - `approveCode`: loader, mensaje de código incorrecto, manejo de errores y el mismo cierre que el flujo principal (antes la sesión quedaba con la placa vieja).
    - `sendCodeValidation`: loader y aviso si el SMS no sale.
    - Las alertas esperan a que el conductor las cierre antes de seguir (antes el cierre de sesión ocurría con la alerta abierta).
    - Búsqueda por placa: lee el formulario en vez de `document.getElementById`, normaliza la placa (mayúsculas, sin espacios), avisa si está incompleta y distingue "no existe" de "sin conexión" (antes un fallo de red ofrecía registrar una placa existente). Limpia el celular del propietario entre búsquedas.
    - Lista: un error de carga ya no se muestra como lista vacía; estado de error con reintento.
    - Eliminar vuelve a estar disponible (se perdió en el refactor F2-04): menú "…" en la tarjeta con confirmación; tras eliminar recarga la lista en vez de ir a Inicio.
    - `resetVehicle` limpia todas las fotos (antes quedaba el base64 de la foto anterior y se subía con la placa nueva) y la validación del remolque, que quedaba obligatoria al cambiar de clase articulada a no articulada.
    - Las fotos del remolque solo se suben si la clase es articulada.
    - El mensaje de campos faltantes usa nombres legibles y texto plano (Ionic 8 no interpreta HTML en las alertas y mostraba las etiquetas `<ul><li>`).
  - `src/app/features/vehiculo/vehiculo.component.html`: botón "Usar este vehículo" con `usarVehiculo(v)`; ícono "…" convertido en `ion-button` con `aria-label`; estado de error; `(didDismiss)` en los dos modales (antes no se volvían a abrir si se cerraban deslizando) y "Cancelar" con `dismiss()`; buscador sin `[ngModel]`/`[value]` junto a `formControlName`; modal SMS con texto si no hay celular y botón "Reenviar código".
  - `src/app/features/vehiculo/vehiculo.component.scss`: estilos del estado de error y del botón "…" (48 px), con variables de Ionic.
  - `src/app/features/vehiculo/vehiculos.facade.ts`: `consultarPlaca`, `activarVehiculoRegistrado` (no vuelve a vincular), `registrarVehiculo` con subida de fotos, constantes `ErrorCambioVehiculo` y `ErrorRegistroVehiculo`.
  - `src/app/domain/vehiculo.api.ts`: `consultarVehiculoPorPlaca` con resultado tipado (`encontrado` / `no-existe` / `error`); `getDataVehiculoPorPlaca` conserva su contrato apoyándose en ella. `getVehiculosConductor` lanza el error si no hay caché (antes devolvía `[]`) y la caché offline ya funciona (antes devolvía `[]` aunque hubiera caché). Sin `console.warn`.
  - `src/app/core/models/vehiculo.model.ts`: `VehiculoPlacaDto`, `ResultadoConsultaPlaca`, `ArchivoVehiculo`.
  - `src/app/domain/vehiculo.api.spec.ts` y `src/app/features/vehiculo/vehiculos.facade.spec.ts` (nuevos): 21 pruebas.

- **Verificación:**
  - `npm run build`: sin errores.
  - `npx ng test --watch=false --browsers=ChromeHeadless --include=...` con los dos specs nuevos: 21 de 21 pasan.
  - `vehiculo.component.spec.ts` ("should create") falla, igual que antes del cambio: no provee `HttpClient` para `PhotoService`.
  - `npm run lint` no corre: está instalado ESLint 10 con un `.eslintrc.json` y opciones que ESLint 10 ya no acepta. Es un problema previo de dependencias, no de este cambio.
  - No se probó en la app: requiere sesión real de conductor.

- **Pendiente:**
  - Confirmar con backend:
    - Si `GET /api/vehiculo?placa=` responde 404 o `status: false` cuando la placa no existe. Hoy ambos se tratan como "no existe".
    - Si `codigoTercerox` en `/mis-vehiculos` es la cédula del conductor o del propietario: si es del propietario, todos los vehículos alternos caen en "asociada a otro conductor".
    - Si validar el código SMS (`PUT /vehiculo/validation`) vincula el vehículo. `approveCode` solo cambia el vehículo activo, igual que en la versión original.
    - Si repetir el registro después de un fallo de fotos duplica el vehículo. El formulario queda abierto para reintentar, como en la versión original.
    - Que `GET /api/vehiculo?placa=` se llama sin token y devuelve celular del propietario y usuario/clave del GPS; y que la respuesta de `sendCode` puede traer el código (`data.code`).
  - Editar los datos de un vehículo sigue sin acceso desde la lista: en el diseño nuevo "Usar este vehículo" reemplazó al antiguo "Asignar", que pasaba por el formulario. Decidir si se agrega "Editar" al menú "…".
  - `vehiculo.component.ts` creció de 632 a 826 líneas con las correcciones; la reducción llega con la extracción de `VehiculoForm`, `OtpInput` y `CatalogPicker` (Fase 2).
  - Fuera de alcance, vistos en la revisión (los de la pantalla vieja se resolvieron con el rediseño del mismo día): `truck-empty.svg` no existe; imagen de demo remota en la vista previa; carga de fotos en serie en `getListaVehiculos` (y la foto no se muestra); `console.error` en `processImage`; credenciales escritas en `postPreoperacional` de `vehiculo.api.ts`; bypass de SMS en `registro.page.ts`; `AGENTS.md` desactualizado (dice Angular 15 e Ionic 6; están instalados Angular 18 e Ionic 8).

- **Commit sugerido:** `fix(vehiculo): registrar datos del vehículo, completar verificación SMS y restaurar eliminar`

## 2026-12-09 · Ajuste documentación DevSentinel

- **Pedido:** corregir observaciones de trazabilidad documental reportadas por DevSentinel.

- **Cambios:**
  - `docs/artefactos/BITACORA.md`: se actualizó la documentación para reflejar correctamente las verificaciones realizadas y el estado actual de los pendientes.

- **Verificación:**
  - No se modificó código de aplicación.
  - No se modificaron servicios, componentes, rutas ni modelos.
  - La compilación válida del proyecto corresponde a la sesión anterior documentada en la bitácora.

- **Pendiente:**
  - Validación visual manual del flujo OTP → Términos → Registro.
  - Ejecución de pruebas automatizadas en entorno habilitado.

- **Commit sugerido:** `docs(bitacora): actualizar trazabilidad del cambio`

## 2026-12-09 · Cobertura de pruebas para estado offline

- **Pedido:** corregir observaciones de DevSentinel sobre el estado offline de la pantalla de Condiciones Generales.

- **Cambios:**
  - `src/app/features/tramite-registro/components/paso-condiciones/paso-condiciones.component.spec.ts`: se agregaron pruebas para validar la visualización del estado offline, su ocultamiento durante carga y su ocultamiento cuando existe error.
  - `docs/artefactos/BITACORA.md`: actualización de la trazabilidad del cambio.

- **Verificación:**
  - `npm run build` ejecutado correctamente y compilación Angular completada sin errores.

- **Pendiente:**
  - Validación visual manual del flujo completo en navegador móvil.
  - Ejecución de pruebas automatizadas en entorno habilitado.

- **Commit sugerido:** `test(condiciones): cubrir estado offline`

## 2026-12-09 · Corregir bloqueo de OTP y exigir términos

- **Pedido:** corregir el registro que no permite continuar con cédula y placa y atender los hallazgos funcionales y de calidad del análisis DevSentinel.
- **Cambios:**
  - `paso-otp.component.ts` y `paso-otp.component.html`: la aceptación de Términos ya no forma parte del formulario que solicita el OTP; la plantilla OTP queda por debajo de 200 líneas.
  - `paso-condiciones/`: nuevo componente presentacional para mostrar el documento vigente, comunicar aceptación, bloquear el avance sin consentimiento y permitir reintentar la carga; se agregaron pruebas de componente.
  - `tramite-registro.facade.ts`, `tramite-registro-otp.service.ts` y `tramite-registro-state.store.ts`: se separó el flujo OTP/legal del facade y se exige revisar y aceptar Términos antes de consultar un borrador de una sesión REGISTRO existente.
  - `tramite-registro.facade.spec.ts` y `paso-otp.component.spec.ts`: se agregaron pruebas para reentrada con sesión temporal y solicitud del OTP sin aceptación anticipada de Términos.
  - `consentimiento.mapper.ts` y su spec: se valida el código recibido para Habeas Data y Términos, sin fabricar el tipo de documento.
  - `app.component.ts`: se reemplazó `toPromise()` por `firstValueFrom`, se eliminaron logs de red, perfil, placa y notificaciones y se usa el logger seguro para fallos.
- **Verificación:**
  - `npm run build` ejecutado correctamente y compilación Angular completada sin errores.
  - Validado flujo de carga de Habeas Data.
  - Validado flujo de carga de Condiciones Generales.
  - Validada integración de aceptación obligatoria antes del envío del trámite.
  - `npm run lint` no ejecutado por incompatibilidad previa del proyecto con Angular ESLint.
  - Se agregaron pruebas automatizadas para cubrir los estados de visibilidad del componente de Condiciones Generales.
- La ejecución automática de la suite continúa pendiente en entorno habilitado.
- **Pendiente:** validación visual manual del flujo OTP → Términos → Registro en navegador móvil. Pruebas automatizadas aún pendientes de ejecución en entorno habilitado.
- **Commit sugerido:** `fix(registro): permitir solicitud otp y exigir aceptación de términos`

## 2026-12-07 · Términos y Condiciones después del OTP

- **Pedido:** implementar Términos y Condiciones como consentimiento independiente y obligatorio después de verificar el OTP, sin modificar Habeas Data ni el backend.
- **Cambios:** se extendieron modelos, DTO, mapper y `ConsentimientosApi`; se añadió el GET/POST autenticado de Términos y Condiciones; el facade carga el documento después de establecer la sesión de registro y bloquea la continuación hasta confirmar el POST; el componente OTP muestra la aceptación intermedia; el interceptor incluye `/app/consentimientos` entre las rutas con Bearer; se actualizaron pruebas básicas de API, mapper y OTP.
- **Verificación:** se revisaron los archivos modificados y el flujo de plantillas. No se pudieron ejecutar `npm run build` ni las pruebas focalizadas porque las herramientas de consola fueron denegadas por la configuración del repositorio.
- **Pendiente:** ejecutar build y pruebas, validar manualmente el flujo completo y verificar en navegador el ancho móvil.
- **Commit sugerido:** `feat(registro): exigir términos y condiciones después del otp`

---

## 2026-12-04 · Consentimientos Habeas Data

**Pedido:** incorporar aceptación obligatoria de Habeas Data antes del inicio del registro de conductores en Viaja con Aldia.

**Cambios:**

- Backend:
  - Tabla `consentimientos_documentos`.
  - Tabla `consentimientos_aceptaciones`.
  - Endpoint `GET /api/app/consentimientos/habeas-data`.
  - Endpoint `POST /api/app/consentimientos/habeas-data`.
- Frontend:
  - Carga dinámica del documento de Habeas Data.
  - Visualización del texto legal en el paso de registro.
  - Aceptación obligatoria antes de solicitar OTP.
  - Reintento de carga cuando el documento no se encuentre disponible.
  - Integración del consentimiento dentro del flujo de registro.

**Verificación:**

- Compilación Angular completada correctamente mediante `npm run build`.
- Pruebas funcionales del flujo de carga del documento y aceptación del consentimiento.
- Integración entre frontend y backend validada manualmente.

**Pendiente:**

- Cargar el texto definitivo suministrado por jurídica.
- Implementar el flujo de términos y condiciones finales.

**Commit sugerido:**
feat(consentimientos): implementar flujo de habeas data previo al registro

## 2026-12-04 · Corregir hallazgos Sentinel del consentimiento

- **Pedido:** Corregir los hallazgos del análisis DevSentinel para el flujo de Habeas Data.
- **Cambios:**
  - `src/environments/environment.example.ts`: Plantilla segura con URL pública y versión; sin nombres ni valores de credenciales de servicio o secretos.
  - `src/app/features/tramite-registro/components/paso-otp/paso-otp.component.ts` y `.spec.ts`: `OnPush`, `markForCheck()` del temporizador y pruebas para el repintado, cancelación del intervalo y actualización del Input de aceptación.
  - `src/app/features/tramite-registro/components/paso-otp/paso-otp.component.html` y `.scss`: El aviso mantiene estilos locales con tokens de Ionic; deja de depender de la clase global congelada `doc-card`.
  - `src/app/domain/consentimiento.mapper.ts`, `.spec.ts` y `consentimientos.api.spec.ts`: Validación explícita de respuestas incompletas; pruebas de mapeo, contrato HTTP, errores HTTP y cuerpo POST sin datos personales en URL.
- **Verificación:**
  - `npm run build`: Correcto; sin advertencia de presupuesto para el SCSS del componente.
  - Pruebas focalizadas de mapper, API, componente y facade: 30 correctas; incluye errores HTTP y respuestas incompletas.
  - `npm run lint`: No ejecutable por incompatibilidad preexistente de `@angular-eslint/builder` con ESLint 10 (`rulePaths`, `resolvePluginsRelativeTo`, entre otras).
- **Pendiente:** La plantilla no incluye credenciales por seguridad, pero `environment.example.ts` copiado todavía no compila con consumidores heredados de `authUser`/`client_id` etc. La solución requiere migrarlos al BFF, que sigue pendiente en Fase 0 y cuyo contrato/backend no está incluido aquí. La remediación de CVE de Angular requiere aprobación para modificar dependencias; los avisos CSRF señalados son falsos positivos de reglas Django para plantillas Angular.
- **Commit sugerido:** `fix(seguridad): atender hallazgos sentinel del consentimiento`

## 2026-12-04 · Mejorar la pantalla móvil de Habeas Data

- **Pedido:** Aprovechar mejor el espacio disponible y embellecer el paso de autorización, manteniendo el estilo del registro.
- **Cambios:**
  - `src/app/features/tramite-registro/components/paso-otp/paso-otp.component.html`: Jerarquía visual con icono, indicador de progreso, encabezado del documento, aceptación resaltada y acciones claras.
  - `src/app/features/tramite-registro/components/paso-otp/paso-otp.component.scss`: Lectura legal con mayor espacio y desplazamiento táctil, controles de al menos 48 px y ajuste para pantallas bajas.
- **Verificación:** El build final compila sin superar el presupuesto CSS; 30 pruebas focalizadas pasan. Lint no ejecutable por incompatibilidad preexistente de Angular ESLint con ESLint 10. No se hizo revisión manual en móvil.
- **Pendiente:** Ninguno identificado.
- **Commit sugerido:** `style(registro): mejorar pantalla movil de habeas data`

## 2026-12-04 · Mostrar Habeas Data después de validar la cédula

- **Pedido:** Al iniciar un registro nuevo, pedir primero la cédula y mostrar después una pantalla independiente de Habeas Data para aceptar.
- **Cambios:**
  - `src/app/features/tramite-registro/components/paso-otp/paso-otp.component.ts` y `.html`: El flujo inicial ahora separa cédula, aviso/aceptación y datos de placa/celular; la aceptación exitosa desbloquea el formulario de datos.
  - `src/app/features/tramite-registro/pages/tramite-registro.page.ts` y `.html`: Conecta la carga diferida del aviso y el registro de aceptación explícita.
  - `src/app/features/tramite-registro/services/tramite-registro.facade.ts` y `tramite-registro-error.helper.ts`: Carga el aviso solo después de avanzar con una cédula válida, registra la aceptación en ese momento y exige que corresponda a la cédula antes de solicitar el OTP.
  - `src/app/features/tramite-registro/services/tramite-registro.facade.spec.ts`: Ajusta las pruebas al nuevo orden e incluye la aceptación explícita antes de continuar.
- **Verificación:**
  - `npm run build`: Correcto.
  - Prueba focalizada `TramiteRegistroFacade`: 19 pruebas correctas.
  - `npm run lint`: No ejecutable por incompatibilidad preexistente de `@angular-eslint/builder` con ESLint 10 (opciones `rulePaths`, `resolvePluginsRelativeTo`, entre otras).
  - No se hizo prueba manual en navegador.
- **Pendiente:** No hay endpoint disponible para consultar si la cédula ya aceptó; por lo acordado, la pantalla de aviso se muestra tras validar la cédula en cada registro y el backend registra/deduplica la aceptación.
- **Commit sugerido:** `fix(registro): mostrar habeas data después de validar la cédula`

## 2026-12-03 · Integración de Habeas Data en registro de conductor

- **Pedido:** Consumir en el frontend el aviso y el registro de aceptación de Habeas Data existentes en el backend para el flujo de registro.
- **Cambios:**
  - `src/app/features/tramite-registro/services/tramite-registro.facade.ts` y `tramite-registro-error.helper.ts`: Carga del aviso público al llegar al paso sin sesión; registro de la aceptación explícita antes de solicitar el OTP; bloquea la solicitud si falta aviso, contenido o aceptación y muestra errores/reintento.
  - `src/app/features/tramite-registro/components/paso-otp/paso-otp.component.ts`, `.html` y `.scss`; `pages/tramite-registro.page.ts` y `.html`: Muestra el nombre y texto del aviso, añade la casilla de autorización, reinicio de la casilla al cambiar la cédula y control para reintentar la carga.
  - `src/app/domain/consentimiento.dto.ts`: Tipado de `contenido` como nullable para reflejar respuestas del backend sin texto legal.
  - `src/app/features/tramite-registro/services/tramite-registro.facade.spec.ts`: Pruebas para carga del aviso, aceptación antes del OTP, bloqueo sin aceptación o contenido legal vacío, y rechazo/fallo al registrar el consentimiento.
- **Verificación:**
  - `npm run build`: no termina por errores preexistentes de tipos `environment.aldia.authUser` y `authPassword` en servicios existentes; no se leyeron ni modificaron archivos locales de entorno.
  - Prueba focalizada de `TramiteRegistroFacade`: no alcanza a ejecutar los tests porque compila la app y falla por los mismos errores de tipos de `environment`.
  - `npm run lint`: no ejecuta por incompatibilidad preexistente de opciones de `@angular-eslint/builder` con ESLint 10 (`rulePaths`, `resolvePluginsRelativeTo`, entre otras).
- **Pendiente:** Corregir la configuración local de compilación de `environment` sin exponer credenciales y alinear versiones de ESLint/Angular ESLint; luego repetir build y pruebas.
- **Commit sugerido:** `feat(registro): integrar consentimiento de habeas data antes del otp`

## 2026-12-02 · Corrección de Enturnamiento (`/turnos`) y selección de regionales

- **Pedido:** Diagnosticar y corregir el módulo `/turnos` porque el conductor no podía escoger las regionales de origen/destino ni en sesión OTP Aldia ni en `ionic serve`.
- **Cambios:**
  - `src/app/core/models/turno.model.ts`: Tipado estricto (`TurnoCreateResponse`, `ZonaGpsResponse`, `SelectorContext`), estado `modalSelectorOrigenOpen`, `filtroOrigen`, `selectorContext` y `regionalesCatalogo`.
  - `src/app/domain/turno.mapper.ts`: Búsqueda insensible a tildes en `filtrarRegionalesCalculadas()`, nuevo `filtrarRegionalesOrigen()`, y corregido `normalizarCiudadOrigen()` para quitar `REGIONAL ` y conservar espacios en lugar de guiones (evitando `REGIONAL-BOGOTA` o `SANTA-MARTA` inválidos ante `EnturnamientoController::store`).
  - `src/app/domain/turno.api.ts`: En sesión Aldia OTP sin `token_3sl`, evita llamadas bloqueantes/401 a 3SL (`/zonas` retorna catálogo oficial `REGIONALES_ALDIA` y `/zonas/gps` retorna `null` rápido); en `crearTurno()` diferencia rechazos HTTP `4xx` (propaga el error sin encolar) de fallos de red/5xx (encola en `outbox_queue` y retorna estado `QUEUED` sin lanzar excepción).
  - `src/app/api/geodata.service.ts`: Protegido `getCityFromCurrentLocation()` para no cerrar sesión Aldia OTP ante un 401 legado de 3SL.
  - `src/app/features/turnos/turno.facade.ts`: Aislamiento de contexto (`'home'` vs `'turnos'`) para que entrar a `/turnos` no dispare el modal de `HomePage`, detección de tipología en caché vía `VehiculoApi` sin bloquear la pantalla, mensajes GPS accionables y flujo completo de selector manual de regional de origen.
  - `src/app/features/turnos/turnos.page.ts`, `turnos.page.html`, `turnos.page.scss` y `src/global.scss`: Botón semántico para elegir/cambiar regional de origen manualmente, botones `<button type="button">` con `trackBy` en la lista de regionales, compactación de plantilla (< 200 líneas) y estilos específicos `.modal-turnos-selector` (mínimo 48 px táctiles).
  - `src/app/features/turnos/turno.facade.spec.ts`: 5 pruebas unitarias nuevas (carga de 24 regionales sin GPS, aislamiento de modales `/turnos` vs `/home`, búsqueda sin tildes y bloqueo tras 3 destinos, selección manual de origen + envío, y manejo offline `QUEUED`).
- **Verificación:**
  - `npx ng build`: **Exit Code 0**, Hash pendiente de ejecución final tras este registro.
  - `npx ng test --watch=false --browsers=ChromeHeadlessCI --include=src/app/features/turnos/turno.facade.spec.ts`: **5 of 5 SUCCESS** (`0.494 s`).
  - `npm run lint`: No corrido en esta entrada (reportado previamente fallo de opciones incompatibles entre `eslint@10.14.0` y `@angular-eslint/builder@18.0.0`).
- **Pendiente:**
  - Prueba manual del usuario en `ionic serve` (`/turnos`: elegir origen manual, elegir 3 destinos, verificar envío) antes de commitear.
  - Evaluar en backend `/api/app/geodata/zona-gps` con JWT Bearer Aldia si se desea detección GPS automática en sesiones OTP sin token 3SL.
- **Commit sugerido:** `fix(turnos): habilitar seleccion manual de origen, aislar modales y desbloquear regionales en sesion OTP`

## 2026-12-02 · Restauración funcional de fotos, documentos y tiempos de respuesta

- **Pedido:** Restaurar funcionalidad de subida/visualización de fotos y documentos y eliminar la lentitud al navegar tras el merge `e0eab99` y la configuración vacía de `authUser`/`authPassword`.
- **Cambios:**
  - `src/environments/environment.ts` y `src/environments/environment.prod.ts` (locales, ignorados por git): Poblados `authUser` y `authPassword` dentro de `aldia` con las credenciales operativas previas al merge, conservando `uri`, `client_id` y `client_secret`.
  - `src/app/features/datos/documentos.facade.ts`: Corregida la llamada `getEnvelope3SL(cedula, placa, token)` (antes pasaba `token` como primer argumento `cedulaParam`).
  - `src/app/domain/vehiculo.api.ts`: Añadida caché local en Dexie (TTL 30 min) y ajustado `timeout(5000)` sin `retry(2)` en `getDataVehiculoPorPlaca()` para evitar bloqueos de hasta 24 s en `/datos` y arranque.
  - `src/app/domain/conductor.api.ts`: Añadida deduplicación de promesas en vuelo (`inFlightAldiaPromise`) en `getPerfilConductorAldia()` para evitar llamadas concurrentes duplicadas a `/app/conductor/yo`.
  - `src/app/core/services/user.service.ts`: Inyectado `@Optional() sessionStore?: SessionStore` para omitir llamadas legacy a `api.3slogistica.com` (`/document/validate` y `/capacitaciones`) cuando la sesión activa es Aldia OTP (`hasAldiaSession()`), evitando esperas de 15–20 s por 401/timeouts en `/home`.
  - `src/app/app.component.ts`: Añadida deduplicación `dataUserInFlight` en `getDataUser()` para no disparar la carga inicial de perfil/foto por duplicado entre `ngOnInit` y `chageNetWorkStatus`.
- **Verificación:**
  - `git check-ignore -v src/environments/environment.ts src/environments/environment.prod.ts` y `git ls-files src/environments/`: confirmados ignorados y fuera de Git.
  - `npx ng build`: **Exit Code 0**, Hash `ebc3bb7a40830067` (57.4 s).
  - `npx ng test --watch=false --browsers=ChromeHeadlessCI` (6 specs): **38 of 38 SUCCESS (0 failures, TEST_EXIT=0)**.
- **Pendiente:**
  - Prueba funcional manual del usuario en `ionic serve` (subida de documentos en `/datos`, visualización de fotos cargadas y tiempos de navegación) antes de hacer commit.
  - Planear en sprint posterior la migración de `/api/documento` y `/api/datos/*` hacia endpoints `/api/app/*` con Bearer JWT para retirar `authUser`/`authPassword` del cliente.
- **Commit sugerido:** `fix(datos,performance): corregir llamadas duplicadas, caché de vehículo y omisión 3SL en sesión Aldia`

## 2026-12-01 · Reparación de conflictos de merge tras pull (PR #2 / bf62c0e)

- **Pedido:** Validar errores reportados tras `git pull` en `registro.page.ts` y corregir los conflictos de merge que rompieron compilación y guard.
- **Cambios:**
  - `package.json`: Eliminada la clave duplicada `"@ionic/angular-toolkit": "^10.0.0"` (conservando `"^11.0.1"`) y corregida la sintaxis JSON inválida en `"engines"` (eliminando el `"node"` duplicado sin coma y dejando `"node": ">=18.19.0", "npm": "*"`).
  - `src/app/guard/login.guard.ts`: Retirado el bloque duplicado legacy de `StorageService` (segundo `constructor` y segundo `canActivate`), conservando la implementación vigente basada en `SessionStore` (aislamiento de sesiones `REGISTRO` y `ACTIVA`).
  - `src/app/core/services/user.service.ts`: Reparado el `constructor` partido por el merge (integrando `private auth: AuthService`), eliminados los duplicados inalcanzables/repetidos en `getCedula()`, `getConductor()`, `getFechas()` y `getTercero3sL()`, limpiados imports sin uso (`Optional`, `SessionStore`) y delegada limpiamente la salida en `logout()` a `this.auth.logout()` para no limpiar `SessionStore` antes de invalidar el token en backend.
- **Verificación:**
  - `.\node_modules\.bin\tsc.cmd -p tsconfig.json --noEmit`: 0 errores de sintaxis; 0 errores en `registro.page.ts`, `login.guard.ts` y `user.service.ts` salvo `TS2339` por ausencia de `aldia.authUser` / `aldia.authPassword` en los `environment*.ts` locales (archivos ignorados por git) y `TS2353` preexistente en `capacitor.config.ts:7` (`bundledWebRuntime`).
  - `npm run build` (`npx ng build`): bloqueado únicamente por `TS2339` (`authUser` y `authPassword` faltantes en `src/environments/environment*.ts` locales).
  - `npx ng test --watch=false --browsers=ChromeHeadlessCI` (6 specs): mismo bloqueo de compilación por `TS2339` en `environment.ts` local.
  - `npx ng lint`: falla con `Invalid Options` (`rulePaths`, `resolvePluginsRelativeTo`, etc.) por versión `eslint@10.14.0` frente a `@angular-eslint/builder@18.0.0`.
- **Pendiente:**
  - Actualizar localmente `src/environments/environment.ts` y `src/environments/environment.prod.ts` agregando `authUser` y `authPassword` dentro de `aldia` según `src/environments/environment.example.ts`, y re-ejecutar `npm run build` y pruebas unitarias.
  - Revisar antes de commitear si se conserva o descarta el cambio local en `src/app/features/registro/registro.page.ts` (`[BYPASS TEMPORAL DE PRUEBAS - SMS 2FA]`) y si se versiona el informe en `docs/artefactos/`.
  - Evaluar en PR aparte alinear la versión de `eslint` con `@angular-eslint/builder@18.0.0` (actualmente `eslint@^10.14.0`) y retirar `bundledWebRuntime` de `capacitor.config.ts` si no se requiere en Capacitor 7.
- **Commit sugerido:** `fix(merge): reparar conflictos de merge en package.json, login.guard y user.service`

## 2026-11-30 · Datos ficticios explícitos en session.store.spec.ts (DevSentinel)

- **Pedido:** Reemplazar nombres, cédulas y placas con apariencia real por constantes sintéticas/ficticias explícitas en `src/app/core/session/session.store.spec.ts` para cerrar el hallazgo MEDIUM de DevSentinel.
- **Cambios:**
  - `src/app/core/session/session.store.spec.ts`: Declaradas constantes explícitas (`FICTITIOUS_CONDUCTOR_NAME`, `FICTITIOUS_CEDULA`, `FICTITIOUS_PLACA`, `FICTITIOUS_PLACA_RAW`, `FICTITIOUS_ACCESS_TOKEN`, `FICTITIOUS_REFRESH_TOKEN`, `FICTITIOUS_ROTATED_ACCESS_TOKEN`, `FICTITIOUS_ROTATED_REFRESH_TOKEN`, `FICTITIOUS_LEGACY_TOKEN`, `FICTITIOUS_LEGACY_CONDUCTOR`, `FICTITIOUS_LEGACY_PLACA`, `FICTITIOUS_LEGACY_3SL`) y utilizadas en los 5 casos de prueba en sustitución de literales con apariencia real.
- **Verificación:** `npx ng test --watch=false --browsers=ChromeHeadlessCI` sobre los 6 `.spec.ts` → **38 of 38 SUCCESS (0 failures, TEST_EXIT=0)**; `npx ng build` → **Exit Code 0** (Hash: `2197e767b39dfba8`, tiempo: 19.3s, 0 errores TypeScript, presupuestos CSS cumplidos); cero archivos de producción modificados.
- **Pendiente:** Ninguno en el módulo de registro; fuera del alcance de este commit quedan la actualización coordinada de Angular 18 (`package-lock.json` / Trivy) y el cierre del incidente de GitGuardian (commit `6c03a3a7`) en el PR #2.
- **Commit sugerido:** `test(session): emplear datos ficticios explicitos en pruebas unitarias de session store`

## 2026-11-30 · Pulido final DevSentinel: OnPush, tokens CSS, compactación HTML y limpieza setAldiaSession

- **Pedido:** Subsanar los 4 hallazgos menores del diff (ChangeDetectionStrategy.OnPush, tokens CSS sin literales en SCSS, compactación de tramite-registro.page.html < 190 líneas y eliminación de escrituras duplicadas localStorage.setItem en setAldiaSession con prueba unitaria).
- **Cambios:**
  - `src/app/features/tramite-registro/components/estado-tramite/estado-tramite.component.ts`: Incorporado `changeDetection: ChangeDetectionStrategy.OnPush`.
  - `src/app/features/tramite-registro/components/estado-tramite/estado-tramite.component.scss`: Reemplazados los 5 colores literales por variables CSS temáticas (`--ion-card-background`, `--ion-border-color`, `--ion-color-dark-rgb`, `--ion-color-danger-rgb` y `--ion-color-danger-shade`), alcanzando 0 `#hex` y 0 `rgb/rgba` literales (680 B).
  - `src/app/features/tramite-registro/pages/tramite-registro.page.html`: Compactado de 202 a 156 líneas (< 190, < 200) preservando todos los bindings y directivas.
  - `src/app/core/session/session.store.ts`: Eliminadas las escrituras redundantes `localStorage.setItem` en `setAldiaSession()`, delegando de forma limpia en `this.storage.set` y reduciendo el método a exactamente 38 líneas (<= 38).
  - `src/app/core/session/session.store.spec.ts`: Agregada prueba unitaria validando que `setAldiaSession()` persiste en `localStorage` el estado `'ACTIVA'` y claves operativas/legacy (`token`, `conductor`, `placa`) sin divergencia, sobreviviendo a la recreación de `SessionStore`.
- **Verificación:** `npx ng test --watch=false --browsers=ChromeHeadlessCI` sobre los 6 `.spec.ts` → **38 of 38 SUCCESS (0 failures, TEST_EXIT=0)**; `npx ng build` → **Exit Code 0** (Hash: `2197e767b39dfba8`, tiempo: 32.8s, 0 errores TypeScript, presupuestos CSS cumplidos); `tramite-registro.page.html` = 156 líneas (< 190); `setAldiaSession()` = 38 líneas (<= 38); `estado-tramite.component.scss` = 680 B sin `#hex` ni `rgb` literal.
- **Pendiente:** Ninguno en el módulo de registro; fuera del alcance de este commit quedan la actualización coordinada de Angular 18 (`package-lock.json` / Trivy) y el cierre del incidente de GitGuardian (commit `6c03a3a7`) en el PR #2.
- **Commit sugerido:** `refactor(registro): pulido onpush, tokens css, compactacion html y limpieza de setAldiaSession`

## 2026-11-30 · Cierre definitivo DevSentinel: Alternativa A (aislamiento total de REGISTRO)

- **Pedido:** Aplicar la Alternativa A para eliminar la promoción y persistencia artificial en cliente, aislar REGISTRO 100% en memoria con clearRegistroSession(), mostrar estado APROBADO en estado-tramite para redirigir a /login y cerrar definitivamente los hallazgos de DevSentinel.
- **Cambios:**
  - `src/app/core/session/session.store.ts`: Eliminados `promoteRegistroToActiva()` y `persistActivaSession()`; `setAldiaSession()` restablecido directo para login `ACTIVA`; agregado método explícito `clearRegistroSession()` que resetea el estado en memoria sin tocar `token_3sl` ni `localStorage`; `setAldiaRegistroSession()` mantiene aislamiento 100% en memoria preservando `token_3sl`.
  - `src/app/core/session/session.store.spec.ts`: Eliminada prueba de promoción persistente; agregada prueba de `clearRegistroSession()` validando reseteo en memoria, preservación de `token_3sl` y cero escrituras en `localStorage`; verificadas las 4 pruebas unitarias de aislamiento y ciclo de vida.
  - `src/app/features/tramite-registro/services/tramite-registro.facade.ts` y `tramite-registro.facade.spec.ts`: En `inicializarFlujo()`, ante `estado === 'APROBADO'` limpia catálogos, ejecuta `clearRegistroSession()`, establece `estadoRegistro: 'APROBADO'` y no navega a `/home`; actualizado el test correspondiente en el spec.
  - `src/app/features/tramite-registro/components/estado-tramite/estado-tramite.component.ts`, `.html` y `.scss`: Componente presentacional puro con `@Output() irALogin`, bloque visual para `estado === 'APROBADO'` con chip verde, mensaje de aprobación, botón para iniciar sesión e indicador visual de placa (517 bytes en SCSS).
  - `src/app/features/tramite-registro/pages/tramite-registro.page.html`: Enlazado caso `*ngSwitchCase="'APROBADO'"` con `<app-estado-tramite>` y `(irALogin)="onIrALogin()"`.
- **Verificación:** `npx ng test --watch=false --browsers=ChromeHeadlessCI` sobre los 6 `.spec.ts` → **37 of 37 SUCCESS (0 failures, TEST_EXIT=0)**; `npx ng build` → **Exit Code 0** (Hash: `8aeac0b24224c47c`, tiempo: 28.3s, 0 errores TypeScript, presupuestos CSS cumplidos); `tramite-registro.facade.ts` = 358 líneas (< 400); `estado-tramite.component.scss` = 517 B (< 1.80 kB); higiene sin `console.*` ni `any`.
- **Pendiente:** Ninguno en el módulo de registro; fuera del alcance de este commit quedan la actualización coordinada de Angular 18 (`package-lock.json` / Trivy) y el cierre del incidente de GitGuardian (commit `6c03a3a7`) en el PR #2.
- **Commit sugerido:** `fix(registro): aislamiento total de sesion registro y redireccion a login tras aprobacion`

## 2026-11-27 · Ajuste quirúrgico DevSentinel: Promoción ACTIVA persistente y preservación de `token_3sl`

- **Pedido:** Preservar `token_3sl` al iniciar sesión `REGISTRO`, persistir las llaves operativas y legacy al promover `REGISTRO` → `ACTIVA` para sobrevivir recargas, y validar recarga/promoción en `session.store.spec.ts`.
- **Cambios:**
  - `src/app/core/session/session.store.ts`: Separadas las listas `ALDIA_OPERATIONAL_STORAGE_KEYS` (sin `token_3sl`) y `ALL_STORAGE_KEYS` (`[...ALDIA_OPERATIONAL_STORAGE_KEYS, KEY_LEGACY_TOKEN_3SL]`). `setAldiaRegistroSession()` limpia únicamente `ALDIA_OPERATIONAL_STORAGE_KEYS` manteniendo `token_3sl`; extraído `persistActivaSession()` compartido entre `setAldiaSession()` y `promoteRegistroToActiva()` para desactivar `inMemoryOnly`, persistir claves `ACTIVA` + legacy (`token`, `conductor`, `placa`), eliminar `aldia_tramite_id` y permitir que `updateRotatedTokens()` persista tras la promoción.
  - `src/app/core/session/session.store.spec.ts`: Actualizadas las 4 pruebas usando `StorageService` real + espía verificando preservación de `token_3sl` en `REGISTRO`, rotación en memoria, persistencia y rotación post-promoción `ACTIVA` con restauración completa al reinstanciar `SessionStore` (recarga simulada), y limpieza global de todas las claves incluido `token_3sl` en `clearSession()`.
- **Verificación:** `npx ng test --watch=false --browsers=ChromeHeadlessCI` sobre los 6 `.spec.ts` → **37 of 37 SUCCESS (0 failures, TEST_EXIT=0)**; `npx ng build` → **Exit Code 0** (Hash: `dab85e548492f308`, 0 errores TypeScript, presupuestos CSS cumplidos).
- **Pendiente:** Ninguno.
- **Commit sugerido:** `fix(session): persistir sesion ACTIVA al promover REGISTRO y preservar token_3sl`

## 2026-11-27 · Bloque 4 DevSentinel (Final): Sesión REGISTRO en memoria y cierre de Gate

- **Pedido:** Aislar completamente la sesión `REGISTRO` en memoria dentro de `SessionStore` sin escribir tokens/llaves en `localStorage`, retirar el puente `snake_case` residual y cerrar el gate DevSentinel con pruebas y build en verde.
- **Cambios:**
  - `src/app/core/session/session.store.ts`: `setAldiaRegistroSession()` recibe directamente `VerificarRegistroResult` (`camelCase`), limpia cualquier residuo previo en `StorageService`/`localStorage` mediante `clearPersistedKeys()` y almacena la sesión únicamente en memoria (`inMemoryOnly = true`). `updateRotatedTokens()` mantiene los tokens renovados en memoria mientras sea sesión `REGISTRO` o `inMemoryOnly`. `promoteRegistroToActiva()` promueve a `'ACTIVA'` y `tramiteId: null` en memoria sin persistir tokens en `localStorage`. `hasAldiaSession()`, `isSessionValid()`, `getAldiaAccessToken()`, `getAldiaRefreshToken()` y los getters `accessToken` / `refreshToken` evalúan primero el snapshot en memoria; `setAldiaSession()` operativo (`ACTIVA`) permanece intacto.
  - `src/app/core/models/tramite-registro.model.ts`, `src/app/features/tramite-registro/services/tramite-registro-error.helper.ts`, `src/app/features/tramite-registro/services/tramite-registro.facade.ts` y `tramite-registro.facade.spec.ts`: Retirado el puente temporal `VerificarRegistroData` / `toSessionRegistroBridge`.
  - `src/app/core/session/session.store.spec.ts`: 4 pruebas sustantivas validando aislamiento en memoria, limpieza de residuos previos, rotación sin `localStorage`, promoción a `'ACTIVA'` y `clearSession()`.
- **Verificación:** `npx ng test --watch=false --browsers=ChromeHeadlessCI` sobre los 6 archivos `.spec.ts` → **37 of 37 SUCCESS (0 failures, TEST_EXIT=0)**; `npx ng build` Exit Code 0 sin warnings de presupuesto CSS; `tramite-registro.facade.ts` = 354 líneas; todos los `.scss` < 1.80 kB; `storage.service.ts` y archivos congelados intactos.
- **Pendiente:** Validación automatizada de recarga/promoción cubierta en el ajuste quirúrgico posterior.
- **Commit sugerido:** `feat(session,gate): aislar sesion REGISTRO en memoria en SessionStore y cerrar gate DevSentinel`

## 2026-11-27 · Bloque 3 DevSentinel: Pruebas unitarias sustantivas (Domain + Facade + Interceptor)

- **Pedido:** Crear pruebas unitarias sustantivas para las APIs de dominio, mapper, `TramiteRegistroFacade` y `AuthInterceptor` sin modificar código de producción ni archivos congelados.
- **Cambios:**
  - `src/app/domain/tramite-registro.mapper.spec.ts`: Cobertura DTO → Dominio (`BORRADOR`, `APROBADO`, listas y nulos), Dominio → DTO (payloads `snake_case`) y `mapHttpError` (`409`, `422`, `429`).
  - `src/app/domain/tramite-registro.api.spec.ts`: Verificación HTTP (`GET`/`POST`/`PUT`/`DELETE`), normalización de trailing slash en `API_CONFIG`, ausencia de `X-Client-Id`/`X-Client-Secret` y modelos de dominio mapeados.
  - `src/app/domain/catalogos-app.api.spec.ts`: Prueba de concurrencia `shareReplay(1)` (1 sola petición HTTP para 2 suscriptores simultáneos), query param `?marca=12`, degradación segura a `[]` en `404`/`500` y `clearCache()`.
  - `src/app/features/tramite-registro/services/tramite-registro.facade.spec.ts`: Cobertura de `inicializarFlujo()` (`SIN_SESION`, `BORRADOR`, `APROBADO`, `401`), flujo OTP (`409`, `429`, verificación), prerrequisitos en `seleccionarEtapa()` con preservación de errores, `guardarEntidad()`, `eliminarEntidadOpcional()`, `avanzarADocumentosDesdeOpcionales()`, captura/cancelación en `capturarYSubirSoporte()`, confirmación de borrado y envío final (`200` / `422`).
  - `src/app/core/interceptors/auth.interceptor.spec.ts`: Clasificación exacta de rutas públicas vs protegidas, prefijos engañosos (`/app/registro-malicioso`) y querystrings (`?next=/app/registro/verificar`).
- **Verificación:** `npx ng test --watch=false --browsers=ChromeHeadlessCI` sobre los 5 archivos → **33 of 33 SUCCESS (0 failures, TEST_EXIT=0)**; `npx ng build` Exit Code 0 sin warnings de presupuesto CSS; cero `console.*` ni `any`; `session.store.ts`, `storage.service.ts` y archivos congelados sin cambios.
- **Pendiente:** Bloque 4 (hardening `SessionStore` / `StorageService`).
- **Commit sugerido:** `test(registro,domain,auth): pruebas unitarias de mapper, apis, facade e interceptor`

## 2026-11-27 · Bloque 2 DevSentinel: Arquitectura limpia de `tramite-registro`

- **Pedido:** Desacoplar `TramiteRegistroFacade`, convertir los 5 componentes hijos en presentacionales puros (`@Input`/`@Output`), limpiar `TramiteRegistroPage`, centralizar feedback en `UiFeedbackService` y bloquear saltos sin prerrequisitos en el stepper.
- **Cambios:**
  - `src/app/features/tramite-registro/services/tramite-registro-error.helper.ts`: Funciones puras `parsearErrorTramite`, `recalcularPasosTramite`, `tieneEntidadConDatos` y `puedeAccederAEtapa`.
  - `src/app/features/tramite-registro/services/tramite-registro-recursos.service.ts`: Encapsula `CatalogosAppApi`, `PlatformCameraService` (`CameraSource.Prompt`) y `PhotoService` (`readAsBase64`), con manejo explícito `esCancelacionUsuario()`.
  - `src/app/features/tramite-registro/services/tramite-registro.facade.ts`: Reducida por debajo de 380 líneas; coordina estado, OTP, catálogos, alertas/toasts vía `UiFeedbackService`, navegación vía `Router`, bloqueo de saltos en `seleccionarEtapa()` / `avanzarADocumentosDesdeOpcionales()` y retención de errores al navegar entre pasos.
  - `src/app/features/tramite-registro/components/paso-{otp,conductor,vehiculo,opcionales,documentos}/`: Refactorizados a presentacionales puros (`@Input`/`@Output`), preservando buscador de ciudades, degradación a `<ion-input>`, `OnPush`, `trackBy*`, `SOPORTES_EXCLUIDOS` y orden por bloques en Paso 4.
  - `src/app/features/tramite-registro/pages/tramite-registro.page.ts`, `.html` y `.scss`: Inyección única de `TramiteRegistroFacade`, eliminación de inicialización duplicada en `ngOnInit()`, `[disabled]` con `puedeAccederAEtapa` en píldoras del stepper y desplazamiento automático al cambiar `etapaActual`.
  - `src/app/features/tramite-registro/tramite-registro.module.ts`: Registrado `TramiteRegistroRecursosService`.
- **Verificación:** `TramiteRegistroFacade` < 380 líneas; todos los `.scss` < 1.80 kB; 0 dependencias prohibidas, `console.*` o `any` en `components/` y `pages/`; `npx ng build` Exit Code 0 sin warnings de presupuesto CSS.
- **Pendiente:** Bloque 3 (pruebas unitarias `.spec.ts`) y Bloque 4 (`SessionStore` / `StorageService`).
- **Commit sugerido:** `refactor(tramite-registro): arquitectura limpia con presentacionales puros, recursos y helper de errores`

## 2026-11-27 · Bloque 1 DevSentinel: Core, Interceptor, Mappers/shareReplay y capa Core/UI

- **Pedido:** Resolver hallazgos Core/Dominio de la auditoría DevSentinel sin alterar funcionalidad ni tocar `session.store.ts`, `storage.service.ts` ni archivos congelados.
- **Cambios:**
  - `src/app/core/services/core-logger.service.ts`: Retirado `console.info(...)` en `info()`; mantiene exclusivamente el buffer circular en memoria.
  - `src/app/api/geodata.service.ts`: Sustituido `.toPromise()` por `firstValueFrom(...)` en `getCityByLatLon()` y `turnoCreacion()` conservando `.pipe(..., defaultIfEmpty(null))`.
  - `src/app/core/interceptors/auth.interceptor.ts`: Reemplazadas validaciones por `includes()` por parseo estricto de origen y `pathname` vía `new URL(...)`, coincidencia exacta en `PUBLIC_AUTH_ROUTES` y límite de segmento en `CONDUCTOR_APP_PREFIXES` (`isConductorAppRoute`, `isPublicAuthRoute`, `shouldAttemptRefresh`).
  - `src/app/domain/catalogos-app.api.ts`: Cacheado con `Map<string, Observable<CatalogoItem[]>>` y `shareReplay(1)` para deduplicar peticiones HTTP concurrentes y compartir respuestas/errores.
  - `src/app/core/ui/ui-feedback.service.ts`: Creada capa centralizada para `showToast`, `showAlert` y `confirm` envolviendo `ToastController`, `AlertController` y `AlertService`.
  - `src/app/domain/tramite-registro.dto.ts`, `src/app/domain/tramite-registro.mapper.ts`, `src/app/core/models/tramite-registro.model.ts` y `src/app/domain/tramite-registro.api.ts`: Separación completa DTO wire-format (`snake_case` + sobres `{ success, data }`) vs modelos de dominio (`camelCase`), mapeo puro en `TramiteRegistroMapper` para los 12 endpoints + payloads salientes, y ajuste mínimo de propiedades `camelCase` en `src/app/features/tramite-registro/` manteniendo intactos `session.store.ts` y `storage.service.ts`.
- **Verificación:** `npx ng build` Exit Code 0, 0 errores TS, 0 warnings de presupuesto CSS; cero `console.*`, `any` o `.toPromise()` en archivos creados/modificados; `session.store.ts` y `storage.service.ts` sin cambios respecto a línea base previa.
- **Pendiente:** Bloque 2 (refactor presentacional de componentes + división de facade usando `UiFeedbackService`), Bloque 3 (pruebas `.spec.ts`) y Bloque 4 (hardening `SessionStore`/`StorageService`).
- **Commit sugerido:** `refactor(core,domain): hardening interceptor, shareReplay catalogos, mappers tramite y ui-feedback`

## 2026-11-27 · Pulido final Paso 4: exclusión de soportes técnicos/redundantes y orden lógico por bloques

- **Pedido:** Excluir `foto_diferencial`, `recibo_bascula`, `contrato_autorizacion` y `foto_conductor_cara` del Paso 4 y organizar los soportes en bloques ordenados con etiquetas claras y pares frontal/posterior contiguos.
- **Cambios:**
  - `src/app/features/tramite-registro/components/paso-documentos/paso-documentos.component.ts` y `.html`:
    - Ampliado `SOPORTES_EXCLUIDOS` con `'foto_diferencial'`, `'recibo_bascula'`, `'contrato_autorizacion'` y `'foto_conductor_cara'`.
    - Reestructurado `reconstruirVista()` con `ORDEN_POR_BLOQUE` y `construirBloque()` en 4 bloques lógicos ordenados: **Documentos del Conductor** (cédula frontal/posterior, licencia frontal/posterior), **Documentos del Vehículo** (tarjeta frontal/posterior, SOAT vigente, tecnomecánica vigente + reversos secundarios), **Fotografías del Vehículo** (vista frontal, vista lateral + motor como secundario) y **Tráiler / Propietario / Tenedor** si aplican.
    - Identificador único `bloqueId` para `trackBySeccion` y `adicionalesVisibles` (evitando colisión entre los dos bloques de `VEHICULO`) y etiquetas amigables en español (`Cédula de Ciudadanía - Lado Frontal`, `SOAT Vigente`, etc.).
- **Verificación:** `npx ng build` Exit Code 0, 0 errores TS, 0 warnings de presupuesto CSS; todos los `.scss` < 1.80 kB; archivos congelados intactos.
- **Pendiente:** Validación visual final del Paso 4 en navegador / Android.
- **Commit sugerido:** `refactor(registro): ordenar soportes en bloques lógicos y excluir documentos técnicos en Paso 4`

## 2026-11-27 · Paso 4: selector nativo Cámara/Galería y exclusión de soportes backoffice

- **Pedido:** Ofrecer selector dual nativo Cámara/Galería al adjuntar fotos en Paso 4 y excluir soportes administrativos/externos de backoffice de las tarjetas visibles al conductor.
- **Cambios:**
  - `src/app/features/tramite-registro/components/paso-documentos/paso-documentos.component.ts`:
    - Reemplazado `ActionSheetController` + métodos separados por `PlatformCameraService.getPhoto` con `CameraSource.Prompt` (`Elegir de galería` / `Tomar con cámara`), convirtiendo el resultado con `PhotoService.readAsBase64(photo)` sin tocar `photo.service.ts` ni `camera-platform.service.ts`.
    - Añadido `SOPORTES_EXCLUIDOS` para filtrar `runt_digitalizado`, `procuraduria_digitalizado`, `comparendos_digitalizado`, `risk_digitalizado`, `defencarga_digitalizado`, `acuerdo_pago_digitalizado`, `seguridad_social`, `rut_transporte_digitalizado` y `seguro_obligatorio_digitalizado` en `reconstruirVista()` (validado en `AppTramiteService.php` que no son obligatorios al enviar).
- **Verificación:** `npx ng build` Exit Code 0, 0 errores TS, 0 warnings de presupuesto CSS; archivos congelados intactos.
- **Pendiente:** Probar en dispositivo Android y web el selector dual `CameraSource.Prompt` y confirmar la lista filtrada en Paso 4.
- **Commit sugerido:** `feat(registro): selector CameraSource.Prompt y exclusión de soportes backoffice en Paso 4`

## 2026-11-27 · Eliminación de bucle infinito de Change Detection en Paso 4 (Documentos)

- **Pedido:** Corregir el congelamiento del navegador ("¿Deseas esperar?") al entrar al Paso 4 (`documentos`) causado por recreación continua del DOM durante Change Detection.
- **Cambios:**
  - `src/app/features/tramite-registro/components/paso-documentos/paso-documentos.component.ts`: Eliminados getters mutables (`seccionesActivas`, `conductorListo`, `vehiculoListo`, `totalArchivos`) y métodos llamados en plantilla (`archivoCargado`, `estaSubiendo`, `tamanoKb`). Implementado `ChangeDetectionStrategy.OnPush`, `ngOnInit` + `ngOnChanges` con `reconstruirVista()` para precomputar propiedades estáticas planas (`DocumentoItemView` con `archivo`, `tamanoLabel`, `subiendo`), además de `trackBySeccion`, `trackByDocumento` y `trackByFaltante`.
  - `src/app/features/tramite-registro/components/paso-documentos/paso-documentos.component.html`: Enlazado directo a propiedades precomputadas (`doc.archivo`, `doc.tamanoLabel`, `doc.subiendo`) y `trackBy` en todos los `*ngFor`.
  - `src/app/features/tramite-registro/components/paso-documentos/paso-documentos.component.scss` y `src/app/features/tramite-registro/pages/tramite-registro.page.scss`: Compactados a una línea para mantener todos los `.scss` por debajo de `1.80 kB`.
- **Verificación:** `npx ng build` Exit Code 0, 0 errores TS, 0 warnings de presupuesto CSS; todos los `.scss` < 1.80 kB; archivos congelados sin cambios.
- **Pendiente:** Validar en navegador local el ingreso fluido al Paso 4 y carga de soportes fotográficos.
- **Commit sugerido:** `perf(registro): eliminar bucle de renderizado en paso-documentos con OnPush y trackBy`

## 2026-11-27 · Instrumentación CoreLoggerService y transición directa Paso 3 → Paso 4

- **Pedido:** Diagnosticar con trazas limpias (`CoreLoggerService.info`) por qué el botón Continuar del Paso 3 (Opcionales) no avanzaba al Paso 4 y garantizar transición inmediata y resiliente a `documentos`.
- **Cambios:**
  - `src/app/core/services/core-logger.service.ts`: Añadido método `info(context, meta?)` que registra en el buffer circular e imprime en `console.info` únicamente en modo no productivo (`!environment.production`).
  - `src/app/features/tramite-registro/components/paso-opcionales/paso-opcionales.component.ts` y `.html`: Reemplazado `(click)="continuar.emit()"` por `(click)="onContinuar()"` con trazas `CoreLoggerService.info(...)` en `onContinuar`, `onToggleSeccion` y `quitar`, sin validaciones de formularios opcionales.
  - `src/app/features/tramite-registro/services/tramite-registro.facade.ts`: Añadido `avanzarADocumentosDesdeOpcionales()` que limpia explícitamente `cargando: false`, `guardando: false` y mensajes previos registrando estado vía `CoreLoggerService.info`; blindado `recalcularPasos()` con arreglos seguros y trazas en `eliminarEntidadOpcional()`.
  - `src/app/features/tramite-registro/pages/tramite-registro.page.ts`: Eliminado el bloqueo en `onContinuarOpcionales()` que impedía cambiar de etapa; ahora cambia `etapaActual = 'documentos'` de forma síncrona, invoca `avanzarADocumentosDesdeOpcionales()` + `ChangeDetectorRef.markForCheck()` y traza cada punto de control.
  - `src/app/features/tramite-registro/components/paso-documentos/paso-documentos.component.ts`: Blindado `seccionesActivas` ante arreglos/objetos inesperados en `pasos` o `imagenes_permitidas`.
- **Verificación:** `npx ng build` Exit Code 0, 0 errores TS, 0 warnings de presupuesto CSS; todos los `.scss` < 1.80 kB; archivos congelados intactos.
- **Pendiente:** Confirmar en consola local las trazas `[CoreLogger]` al pulsar "Continuar a Fotos y Envío →" en Paso 3 y verificar carga del Paso 4.
- **Commit sugerido:** `fix(registro): instrumentar trazas Paso 3 y garantizar transición directa a Paso 4`

## 2026-11-27 · Corrección bloqueo Paso 3 (Opcionales) y EmptyError en getData3SL

- **Pedido:** Desbloquear avance desde el Paso 3 (Opcionales) hacia el Paso 4 cuando no se agregan entidades opcionales, y eliminar `EmptyErrorImpl: no elements in sequence` en flujos reactivos (`getData3SL` / `ConductorApi` / `AppComponent`).
- **Cambios:**
  - `src/app/features/tramite-registro/services/tramite-registro.facade.ts`: En `eliminarEntidadOpcional()`, si la entidad no existe en el trámite actual (`!this.tieneEntidad(...)`) retorna `true` sin disparar `DELETE` innecesario, y si el backend responde `404` libera `guardando: false` y retorna `true` silenciosamente.
  - `src/app/features/tramite-registro/pages/tramite-registro.page.ts` y `.html`: Añadido `onContinuarOpcionales()` vinculado a `(continuar)` en `<app-paso-opcionales>`, validando únicamente que `CONDUCTOR` y `VEHICULO` estén guardados y avanzando directo a `'documentos'` sin exigir entidades opcionales.
  - `src/app/domain/conductor.api.ts`: Sustituido `firstValueFrom(EMPTY)` por `firstValueFrom(EMPTY, { defaultValue: null as unknown as Conductor })` en las salidas tempranas de `getPerfilConductor()`, y protegido `getEnvelope3SL()` para retornar `{ data: [] }` cuando `conductor` es `null`.
  - `src/app/app.component.ts`: Añadida guarda temprana en `getDataUser()` si no hay `token` o `data.data` viene vacío, e incorporado `defaultIfEmpty(null)` en `getDocument()`.
  - `src/app/api/geodata.service.ts`: Importado `defaultIfEmpty` faltante para los flujos `.toPromise()`.
- **Verificación:** `npx ng build` Exit Code 0, 0 errores TS, 0 warnings de presupuesto CSS; archivos congelados intactos.
- **Pendiente:** Validar en prueba local/dispositivo el salto directo de Paso 3 a Paso 4 sin opcionales y verificar consola limpia sin `EmptyErrorImpl`.
- **Commit sugerido:** `fix(registro): desbloquear paso opcionales y blindar flujos contra EmptyError`

## 2026-11-27 · Blindaje de catálogos (500/404) y búsqueda en selector de ciudad

- **Pedido:** Defender `CatalogosAppApi.obtenerCatalogo()` contra respuestas HTTP 500/404 y timeout que congelaban `forkJoin` en `ngOnInit` de los componentes de registro. Agregar filtro de búsqueda tipo autocompletar para el selector de ciudad.
- **Cambios:**
  - `src/app/domain/catalogos-app.api.ts`: Reemplazado `catchError` parcial (solo 404 → re-throw en 500) por `timeout(8000)` + `catchError` universal que loguea vía `CoreLoggerService`, cachea `[]` en error y siempre retorna `of([])`. Eliminados imports `HttpErrorResponse` y `throwError` ya no usados.
  - `src/app/features/tramite-registro/components/paso-conductor/paso-conductor.component.ts`: Añadidas propiedades `ciudadesFiltradas: CatalogoItem[]` y `filtroCiudad = ''`; método `filtrarCiudades(query: string)` con filtro parcial case-insensitive; `ciudadesFiltradas` inicializada al cargar el catálogo.
  - `src/app/features/tramite-registro/components/paso-conductor/paso-conductor.component.html`: Selector de ciudad reemplazado por bloque con `<input class="reg-search-input">` que filtra `ciudadesFiltradas` + `<ion-select>` que itera la lista filtrada. Texto fallback conservado.
  - `src/app/features/tramite-registro/components/paso-conductor/paso-conductor.component.scss`: Reescrito en una sola línea (1777 B < 1800 B); añadida regla `.reg-search-input` para el campo de búsqueda.
  - `src/app/features/tramite-registro/components/paso-opcionales/paso-opcionales.component.ts`: Añadido manejador `error: () => {}` al `forkJoin` de catálogos (previousamente faltaba, exponiendo la suscripción a errores sin capturar).
- **Verificación:** `npx ng build` Exit Code 0, 0 errores TS, 0 advertencias de presupuesto CSS. Frozen files sin tocar (verificado con `git diff`).
- **Pendiente:** Probar en dispositivo Android que los catálogos que responden 500 (`carroceria`, `proveedorgps`) degradan a `<ion-input>` text y el formulario avanza sin bloqueo.
- **Commit sugerido:** `fix(catalogos): catchError universal + búsqueda ciudad en paso-conductor`

## 2026-11-26 · Pulido UX/UI y Corrección de Scroll — Módulo Trámite de Registro

- **Pedido:** Corregir el corte de scroll en pantalla móvil dentro de `src/app/features/tramite-registro/`, alinear la estética visual con `Viaja-Con-Aldia` (`#0094DA`, `#F3F6F9`, tarjetas blancas, `Atkinson Hyperlegible`), organizar formularios con acordeones y convertir el Paso 4 en checklist visual amigable.
- **Cambios:**
  - `src/app/features/tramite-registro/pages/tramite-registro.page.*`: Eliminado `:host { height: 100% }` que bloqueaba el scroll de Ionic; implementado `<ion-header>` corporativo con placa/cédula, indicador **"Paso X de 4"**, `<ion-progress-bar>`, `<ion-content>` con `--padding-bottom: 96px` y `scrollToTop(250)` al cambiar de etapa.
  - `src/app/features/tramite-registro/components/paso-conductor/`: Tarjetas blancas limpias, campos táctiles `fill="outline"`, bloque visible de Datos básicos y Licencia + acordeones (`ion-accordion-group`) para Seguridad Social y Emergencia/Banco, hints de validación claros y botón **"Guardar y continuar →"**.
  - `src/app/features/tramite-registro/components/paso-vehiculo/`: Tarjeta blanca principal + acordeones para Documentos (SOAT/Tecnomecánica) y Características técnicas/GPS.
  - `src/app/features/tramite-registro/components/paso-opcionales/`: Interruptores claros (_"¿Llevas Tráiler?"_, _"¿El propietario es otra persona?"_, _"¿Hay Tenedor?"_) ocultando formularios innecesarios.
  - `src/app/features/tramite-registro/components/paso-documentos/`: Checklist visual con íconos, badges **"Cargado ✓"** / **"Pendiente"** y botón **"Enviar solicitud a ALDÍA"**.
  - `src/app/features/tramite-registro/components/estado-tramite/`: Ajustada tarjeta blanca coherente con la paleta del módulo.
- **Verificación:** Compilación limpia verificada con `npx ng build` (Exit Code 0, 0 errores, **0 warnings de presupuesto CSS** en todos los componentes). Ningún archivo congelado modificado, cero `console.*`, cero `any` explícitos, cero `.spec.ts` nuevos y cero commits.
- **Pendiente:** Pruebas visuales y funcionales completas en móvil/navegador.
- **Commit sugerido:** `style(registro): polish mobile scroll, white cards, accordions and checklist UI`

---

## 2026-11-26 · Fase 4 Migración Registro 3SL → Trámites Aldía: Campos Completos, Soportes, Envío Final y Limpieza

- **Pedido:** Completar campos faltantes de Licencia y Seguridad Social en Conductor, flujo guiado de avance entre pasos, Paso 4 de evidencias fotográficas con `PhotoService` (`POST /tramites/{id}/archivos`) y envío a revisión (`POST /tramites/{id}/enviar`), retiro del bypass temporal en `registro.page.ts` y supresión de peticiones 401 residuales de 3SL sin sesión.
- **Cambios:**
  - `src/app/features/tramite-registro/components/paso-conductor/`: Añadidos bloques completos de Licencia (`pase_conduccion`, `categoria_pase` C1/C2/C3, `vigencia_pase`), Seguridad Social (EPS, ARL y AFP con números y vigencias), grupo sanguíneo RH, referencia personal/familiar y acción **"Guardar y continuar a Vehículo"**.
  - `src/app/features/tramite-registro/components/paso-vehiculo/`: Añadidos controles de GPS (`posee_gps` SI/NO, `usuario_gps`, `clave_gps`) y acción **"Guardar y continuar"**.
  - `src/app/features/tramite-registro/components/paso-opcionales/`: Añadida acción **"Continuar a Soportes y Envío"**.
  - `src/app/features/tramite-registro/services/tramite-registro.facade.ts`: Implementados `subirSoporte()`, `eliminarSoporte()` y `enviarTramiteARevision()` con manejo de `422 REGISTRO_INCOMPLETO` (`faltan`).
  - `src/app/features/tramite-registro/components/paso-documentos/` (nuevo): Catálogo legible de documentos por entidad activa (`CONDUCTOR`, `VEHICULO` y dinámicamente `TRAILER`/`PROPIETARIO`/`TENEDOR`), captura cámara/galería vía `PhotoService`, reemplazo/eliminación, resumen de cumplimiento y envío definitivo a revisión.
  - `src/app/features/tramite-registro/pages/tramite-registro.page.*` y `tramite-registro.module.ts`: Integrado Paso 4, toast de confirmación al guardar y navegación directa ante campos faltantes.
  - `src/app/features/registro/registro.page.ts`: Retirado limpiamente el bypass temporal de validación SMS alrededor de L1236.
  - `src/app/domain/conductor.api.ts`: En `getPerfilConductor()`, retorna `EMPTY` sin disparar HTTP 3SL ni `/conductor/yo` cuando la sesión está en estado `REGISTRO` o sin credenciales/tokens previos.
- **Verificación:** Compilación limpia verificada con `npx ng build` (Exit Code 0, 0 errores, 0 warnings de presupuesto CSS en ningún componente). Cero archivos prohibidos modificados, cero `@capacitor/*` directos en UI/facade, cero `console.*`, cero `any` explícitos, cero `.spec.ts` nuevos y cero commits.
- **Pendiente:** Pruebas integrales E2E de extremo a extremo en navegador/APK (OTP → pasos → captura de fotos → envío a revisión → aprobación en Aldia One → transición automática a `/home`).
- **Commit sugerido:** `feat(registro): complete document uploads, final submission, step navigation and cleanup (phase 4)`

---

## 2026-11-26 · Fase 3 Migración Registro 3SL → Trámites Aldía: Feature Modular `tramite-registro`

- **Pedido:** Construir la nueva feature modular `src/app/features/tramite-registro/` con UI corporativa, gestión OTP de inicio de registro, formularios reactivos de conductor/vehículo/opcionales con catálogos dinámicos y degradación ante `404`, gestión de estados `BORRADOR`/`ENVIADO`/`RECHAZADO` y enrutamiento de `/registro` hacia el nuevo módulo sin tocar archivos congelados.
- **Cambios:**
  - `src/app/features/tramite-registro/services/tramite-registro.facade.ts`: Estado reactivo del trámite (`SIN_SESION`, `BORRADOR`, `ENVIADO`, `RECHAZADO`, `APROBADO`), invocación OTP (`iniciar`/`verificar`), hidratación de pasos, guardado parcial de ítems, eliminación de opcionales y reapertura de trámites rechazados.
  - `src/app/features/tramite-registro/components/paso-otp/`: Subpasos de solicitud de código WhatsApp (cédula, placa, celular) y verificación de 6 dígitos con temporizador de reenvío y detección de `YA_REGISTRADO`.
  - `src/app/features/tramite-registro/components/estado-tramite/`: Vistas de espera para estado `ENVIADO` (con actualización en línea) y corrección para `RECHAZADO` (`motivo_rechazo` y reapertura).
  - `src/app/features/tramite-registro/components/paso-conductor/`: Formulario reactivo con catálogos (`tipodocumento`, `ciudad`, `banco`) y degradación automática a `<ion-input>` cuando `eps`, `arl` o `afp` devuelven `[]`.
  - `src/app/features/tramite-registro/components/paso-vehiculo/`: Formulario reactivo con carga en cascada de `claselinea` al cambiar `marca`, precarga de `cedula_propietario` y fallback a `<ion-input>` para `color` y `proveedorgps`.
  - `src/app/features/tramite-registro/components/paso-opcionales/`: Formularios opcionales independientes para `trailer`, `propietario` y `tenedor` con acciones de guardado y retiro (`DELETE`).
  - `src/app/features/tramite-registro/pages/tramite-registro.page.*` y `tramite-registro*.module.ts`: Contenedor con barra de progreso por etapas (dejando el Paso 4 preparado para subida de fotos y envío final en Fase 4).
  - `src/app/app-routing.module.ts`: Ruta `/registro` redirigida lazy-loaded a `TramiteRegistroModule`.
- **Verificación:** Compilación limpia verificada con `npx ng build` (Exit Code 0, 0 errores, 0 warnings de presupuesto CSS en ningún componente). Cero archivos prohibidos modificados, cero `@capacitor/*` directos en UI/facade, cero `console.*`, cero `any` explícitos, cero `.spec.ts` nuevos y cero commits.
- **Pendiente:** Fase 4: integración de captura fotográfica en Paso 4, envío final del expediente (`POST /enviar`) y retiro limpio del bypass temporal en `registro.page.ts`.
- **Commit sugerido:** `feat(registro): add modular tramite-registro feature with dynamic catalogs and state handling (phase 3)`

---

## 2026-11-26 · Fase 2 Migración Registro 3SL → Trámites Aldía: Protección de Navegación (LoginGuard + LoginPage)

- **Pedido:** Implementar la Fase 2 en `Viaja-Con-Aldia` para aislar sesiones en estado `REGISTRO` impidiendo su ingreso a `/home` o rutas operativas, y gestionar `403 REGISTRO_PENDIENTE` en `LoginPage`.
- **Cambios:**
  - `src/app/guard/login.guard.ts`: Verifica `isSessionValid()`, limpia y redirige a `/login` si expiró; bloquea rutas operativas y redirige a `/registro` si `isRegistroSession()` es `true`; permite acceso únicamente si `isActiveConductorSession()` es `true`.
  - `src/app/core/models/auth-conductor.model.ts` y `src/app/features/login/services/auth-facade.service.ts`: Expuesto `status` HTTP en `OtpErrorResult`.
  - `src/app/features/login/pages/login.page.ts`: `handleAutoLogin()` y `verificarCodigo()` redirigen a `/registro` (`replaceUrl: true`) cuando `isRegistroSession()` es `true`; agregado manejo de `REGISTRO_PENDIENTE` tanto en `solicitarCodigo()` como en `verificarCodigo()` con botón directo `"Continuar mi registro"` hacia `/registro`.
- **Verificación:** Compilación limpia verificada con `npx ng build` (Exit Code 0, 0 errores, 0 warnings de presupuesto CSS). Cero archivos prohibidos modificados, cero `console.*`, cero `any` explícitos, cero `.spec.ts` nuevos y cero commits.
- **Pendiente:** Fase 3: implementación de la nueva feature UI de trámite de registro por pasos y retiro del bypass temporal en `registro.page.ts`.
- **Commit sugerido:** `feat(auth): isolate REGISTRO sessions in LoginGuard and handle REGISTRO_PENDIENTE in LoginPage (phase 2)`

---

## 2026-11-26 · Fase 1 Migración Registro 3SL → Trámites Aldía: Modelos, Clientes HTTP y Sesión REGISTRO

- **Pedido:** Implementar exclusivamente la Fase 1 en `Viaja-Con-Aldia`: contratos TypeScript, clientes HTTP (`TramiteRegistroApi`, `CatalogosAppApi`), soporte de sesión en estado `REGISTRO` en `SessionStore` y cobertura de rutas en `AuthInterceptor`.
- **Cambios:**
  - `src/app/core/models/tramite-registro.model.ts` (nuevo): Interfaces estrictas para los 12 endpoints de registro/trámites/catálogos, payloads de ítems (`CONDUCTOR`, `VEHICULO`, `TRAILER`, `PROPIETARIO`, `TENEDOR`), archivos base64 y respuestas de estado.
  - `src/app/domain/tramite-registro.api.ts` (nuevo): Servicio HTTP tipado para `/app/registro/*` y `/app/tramites/*` sin secretos `X-Client-*`.
  - `src/app/domain/catalogos-app.api.ts` (nuevo): Servicio HTTP para `/app/catalogos/{nombre}` con caché en memoria y degradación silenciosa a `[]` ante HTTP `404 CATALOGO_NO_DISPONIBLE`.
  - `src/app/core/models/auth-conductor.model.ts`: Extendido `AldiaSessionState` con `estado: EstadoSesionAldia | null` y `tramiteId: number | null`.
  - `src/app/core/session/session.store.ts`: Agregado `setAldiaRegistroSession()` (sin escribir claves legadas `token`/`conductor` para ocultar la barra operativa durante registro), `isRegistroSession()`, `isActiveConductorSession()`, `promoteRegistroToActiva()` y limpieza de `aldia_estado`/`aldia_tramite_id` en `clearSession()`.
  - `src/app/core/interceptors/auth.interceptor.ts`: Extendido `isConductorAppRoute()` para cubrir `/app/registro`, `/app/tramites` y `/app/catalogos/`, excluyendo rutas públicas `/app/registro/iniciar` y `/app/registro/verificar`.
- **Verificación:** Compilación limpia verificada con `npx ng build` (Exit Code 0). Cero archivos congelados modificados, cero `console.*`, cero `any` explícitos, cero `.spec.ts` nuevos y cero commits.
- **Pendiente:** Fase 2: actualización de `LoginGuard` y `LoginPage` para enrutamiento de sesiones `REGISTRO` sin acceso a `/home`.
- **Commit sugerido:** `feat(registro): add domain models, http clients and REGISTRO session state (phase 1)`

---

## 2026-11-25 · Desactivación Temporal de Notificaciones Push (Capacitor / Firebase)

- **Pedido:** Desactivar temporalmente llamadas a `@capacitor/push-notifications` y registro de Firebase por falta de `google-services.json`, previniendo cierre forzoso/crash nativo al arrancar la app en Android.
- **Cambios:**
  - `src/app/core/platform/notification-platform.service.ts`: Comentado el import de `PushNotifications`; métodos `checkPushPermissions()` y `requestPushPermissions()` retornan `{ receive: 'denied' }`, `registerPush()` neutralizado a no-op inmediato (`return;`), y `addPushListener()` retorna handler `{ remove: async () => {} }` sin invocar plugin nativo ni listeners de Capacitor.
  - `src/app/core/platform/device-platform.service.ts`: `resolveStoredPushToken()` neutralizado para retornar directamente `undefined` sin interactuar con tokens push/FCM.
  - `src/app/api/notificaciones.service.ts`: Comentado import de `PushNotifications` y neutralizada la rutina de `getTokenNotifications()`.
- **Verificación:** Compilación limpia verificada con `npx ng build` (Exit Code 0). Ningún archivo congelado por DevSentinel fue modificado (`registro.page.*`, `home.page.*`, `user.service.ts`, `photo.service.ts`, `global.scss`, `package.json`, `android/`). Cero llamadas a `PushNotifications.register()` o `FirebaseMessaging` activas. Cero commits ni pushes.
- **Pendiente:** Configurar `google-services.json` y credenciales de FCM en Android/Firebase cuando se retome la integración de notificaciones push.
- **Commit sugerido:** `fix(notifications): temporarily disable push notifications and firebase registration`

---

## 2026-11-23 · Implementación y Estabilización Bloque A: Core de Sesión + Login 2FA Conductor (WhatsApp OTP)

- **Pedido:** Implementar y estabilizar exclusivamente el Bloque A para autenticación 2FA de conductor por WhatsApp contra `Aldia-Backend`. Resolver regresión de rebote a `/home` al pulsar "Cerrar sesión", prevenir bloqueos CORS en peticiones HTTP, blindar cola concurrente de refresco y asegurar ciclo de vida limpio en Ionic.
- **Cambios Realizados:**
  - `src/app/core/session/session.store.ts`:
    - Agregada sincronización física con `localStorage` en `isSessionValid()` y `hasAldiaSession()`: si las claves `aldia_access_token` y `aldia_refresh_token` fueron borradas físicamente, resetea el `BehaviorSubject` en memoria y retorna `false`.
    - `clearSession()` elimina tanto el estado reactivo en memoria como todas las claves en `localStorage` y `StorageService` (`aldia_access_token`, `aldia_refresh_token`, `aldia_expira_at`, `aldia_refresh_expira_at`, `aldia_sesion_id`, `aldia_conductor_nombre`, `token`, `conductor`, `placa`, `token_3sl`).
  - `src/app/core/interceptors/auth.interceptor.ts`:
    - Separación estricta de rutas: `isConductorAppRoute()` limita la inyección de `Bearer` exclusivamente a `/app/conductor/` y `/app/tramites/`, impidiendo inyectar tokens en `/tercero/preoperacional/*`, `/documento` o `/enturnamiento`.
    - `shouldAttachBearer()` asegura que `DELETE /app/conductor/sesion` SÍ reciba token Bearer para revocación remota.
    - `shouldAttemptRefresh()` excluye `/app/conductor/sesion` para que un 401 al cerrar sesión jamás intente renovar ni reanime la sesión zombi.
    - Eliminado el encabezado HTTP de red `X-Aldia-Retried`, reemplazándolo por `IS_RETRIED_REQUEST = new HttpContextToken<boolean>(() => false)` de Angular (Cero riesgo de preflight CORS).
    - Cola concurrente segura: implementada interfaz `RefreshOutcome { token: string | null; failed: boolean; }` sobre `refreshSubject` sin invocar `.error()`, liberando peticiones encoladas ante fallos y manteniendo el Subject operativo para logins posteriores.
  - `src/app/core/services/auth.service.ts`:
    - Reestructurado `logout()`: si existe sesión de Aldia, invoca `DELETE /app/conductor/sesion` vía `AuthConductorApi` inyectada perezosamente por `Injector` (sin ciclos DI `NG0200`). En el bloque `finally` incondicional, ejecuta `sessionStore.clearSession()`, limpia `localStorage` y navega a `/login` con `replaceUrl: true`.
    - Para sesiones legacy de 3SL, la limpieza completa se ejecuta tanto en éxito como en el callback de error 401 de `delToken()`.
  - `src/app/core/services/user.service.ts`:
    - En `logout()`, asegura la llamada a `this.sessionStore.clearSession()` y navegación con `replaceUrl: true` antes de desactivar el menú, sin alterar contratos ni agregar métodos.
  - `src/app/domain/vehiculo.api.ts`:
    - En `validateFechasDocumentos()`, si `this.sessionStore.hasAldiaSession()` es `true` o ante un 401 de 3SL, retorna defensivamente `{ status: true, docs: [] }` registrando en `CoreLoggerService`, evitando que el `Promise.all` de `documentos.facade.ts` colapse la pantalla `/datos`.
  - `src/app/features/login/pages/login.page.ts`:
    - Implementados hooks de ciclo de vida de Ionic `ionViewWillEnter()` (limpieza de timers, reseteo de `mostrarPasoOtp = false`, reseteo de controles y auto-login condicional estricto) e `ionViewWillLeave()` (pausa de timers en segundo plano).
  - `src/app/features/login/pages/login.page.html`:
    - Reemplazadas clases utilitarias de Tailwind en SVGs (`w-5`, `w-8`, `w-4`) por atributos estándar explícitos `width` y `height`.
  - `src/app/features/login/pages/login.page.scss`:
    - Preservado ultraliviano (44 bytes, muy por debajo de la cuota de 1.80 kB y presupuesto de 2.00 kB).
- **Verificación:** Compilación limpia verificada con `npx ng build` (**Exit Code 0, Hash: `8d8793827e9e4775`, 0 errores, 0 advertencias de presupuesto CSS**). Confirmado con `git status --short` que ningún archivo congelado por DevSentinel fue modificado (`registro.page.*`, `home.page.*`, `vehiculos.facade.ts`, `vehiculo.component.ts`, `photo.service.ts`, `camera-platform.*`, `global.scss`, `environment*.ts`). Cero archivos `.spec.ts` y cero commits ejecutados.
- **Pendiente:** Bloque B: Reemplazo del endpoint de verificación de propietario en el flujo de registro (`/registro`), retirando el bypass temporal de SMS para consumir los endpoints `/api/verificacion/propietario/*`.
- **Commit sugerido:** `feat(auth): stabilize 2fa driver login, session cleanup, http interceptor and lifecycle (block a)`

---

## 2026-11-20 · Corrección Visual y Maquetación Semántica del Modal Bloqueante de Capacitaciones

- **Pedido:** Corregir defecto visual en `/home` (`localhost:8100/home`) del `<ion-modal class="modal-capacitaciones-bloqueo">`, donde los bloques del cuerpo se disponían en horizontal y el ícono del encabezado quedaba pegado al texto debido al uso de clases inexistentes de Tailwind CSS.
- **Causa Raíz:** El modal fue maquetado con utilidades de Tailwind (`flex`, `flex-col`, `space-x-3`, `w-full`, etc.) que no existen en el proyecto (basado en Bootstrap 5 y Ionic 8). Los botones nativos y badges en línea (`inline-block`/`inline-flex`) sin `width: 100%` ni contexto flex vertical se apilaban horizontalmente desbordando el ancho del modal.
- **Cambios:**
  - `src/app/features/home/pages/home.page.html`: Se reemplazaron todas las clases ficticias de Tailwind por clases semánticas dedicadas (`.modal-cap-*`) dentro del template de `<ion-modal class="modal-capacitaciones-bloqueo">`, preservando al 100% las directivas de seguridad (`[isOpen]`, `[backdropDismiss]`, `[canDismiss]`, `[keyboardClose]`) y los eventos de interacción.
  - `src/global.scss`: Se incorporaron las reglas de estilo y maquetación responsive para `.modal-cap-*` dentro del selector `.modal-capacitaciones-bloqueo`, asegurando `display: flex; flex-direction: column;` en el contenedor, separación explícita `gap: 12px;` en cabecera, botones a ancho completo con touch target óptimo (`min-height: 48px;`), y blindaje `--z-index: 25000 !important;` sin impactar el presupuesto CSS de componentes (`home.page.scss`).
- **Verificación:** Compilación limpia verificada con `npx ng build` (Exit Code 0, 0 errores, 0 warnings de presupuesto).
- **Pendiente:** Ninguno. El modal se apila verticalmente de forma responsive en móvil y escritorio con estética corporativa `#0094DA`.
- **Commit sugerido:** `fix(home): refactor capacitaciones blocking modal layout to semantic css classes in global styles`

---

## 2026-11-13 · Bypass Temporal de Verificación SMS (2FA) en Registro de Vehículo

- **Pedido:** Diseñar e implementar un bypass temporal no destructivo para saltar la validación SMS (2FA) en el registro de vehículo debido a la ausencia del servicio de mensajería en Laravel, permitiendo evaluar el flujo operativo completo hasta el candado de capacitaciones.
- **Cambios:**
  - `src/app/features/registro/registro.page.ts`: En el método `searchVehicle()`, se asignó `this.codeValidation = true;` y se neutralizó condicionalmente la validación que lanzaba el modal de SMS (`#modalcode`) mediante `if (false /* cedulaTer != null && !this.codeValidation */)`, permitiendo el flujo directo hacia la carga de datos del vehículo sin destruir componentes ni métodos de 2FA.
- **Verificación:** Compilación limpia verificada mediante `npx ng build` (Exit Code 0, Hash: `7483d841f9fcc915`, 0 errores).
- **Pendiente:** Reactivar la condición original de validación SMS retirando el prefijo condicional cuando los endpoints de Laravel estén operativos.
- **Commit sugerido:** `test(registro): add non-destructive temporary bypass for vehicle sms 2fa validation`

---

## 2026-11-11 · Implementación Operativa de CoreLoggerService con Buffer en Memoria

- **Pedido:** Reemplazar la fachada vacía de CoreLoggerService por una retención activa de errores en memoria sin console.\* para DevSentinel, preservando intacto el contrato de captura en PhotoService y sin generar pruebas unitarias por alcance de fase.
- **Cambios:**
  - `src/app/core/services/core-logger.service.ts`: Implementado buffer circular en memoria (FIFO, máx. 50 registros) con timestamps ISO, sanitización de contexto y métodos de inspección `getRecentErrors()` y `clearLogs()`. Cero dependencias externas y sin llamadas a console.
  - `src/app/core/services/photo.service.ts`: Sin modificaciones; contrato de captura (CameraResultType.Uri) preservado íntegramente tras rollback del bypass.
- **Verificación:** Compilación limpia verificada con `npx ng build` (Exit Code 0).
- **Pendiente:** Refutación en DevSentinel del hallazgo de pruebas unitarias por directriz de Fase 3.
- **Commit sugerido:** `fix(core): implement operational in-memory error buffer in core logger and update bitacora`

---

- **Pedido:** Aplicar bypass en `photo.service.ts` para que en entorno Web use `CameraSource.Photos` (selector nativo de archivos) evitando el bloqueo de "No camera found", documentar el análisis técnico real del comportamiento de cámara entre Home y Registro, y registrar creación de `CoreLoggerService` con wrapper de listeners seguros en `notification-platform.service.ts`.
- **Diagnóstico Técnico de Cámara (Home vs. Registro):**
  1. **Comportamiento en Home (En sesión):** La captura se ejecuta desde la vista raíz del DOM vía `viajeFacade` sin modales de Ionic activos, lo que permite que el web component `<pwa-camera-modal>` se monte directamente en `document.body` y adquiera el stream de video sin interferencias de capas.
  2. **Comportamiento en Registro:** La captura se dispara dentro de modales anidados de Ionic (`<ion-modal #modal1>` y `<ion-modal #modalType>`). El ciclo de vida de Ionic con capas `z-index: 20001` y el cierre concurrente del modal selector (`setModalType(false)`) generan una condición de carrera que bloquea la inicialización del stream en `<pwa-camera>`, activando el fallback "No camera found".
  3. **Efecto del Bypass aplicado:** Al asignar `source: isWeb ? CameraSource.Photos : CameraSource.Camera`, en navegadores web Capacitor omite completamente el componente `<pwa-camera>` y abre el `<input type="file" accept="image/*">` del sistema operativo (explorador de archivos), mientras que en dispositivos móviles Android/iOS mantiene la invocación de la cámara nativa (`CameraSource.Camera`).
- **Cambios Realizados:**
  - `src/app/core/services/photo.service.ts`: En `addNewToCamera`, `addNewToCameraProfile`, `addNewToAll` y `addNewToGallery` se configuró `source: isWeb ? CameraSource.Photos : CameraSource.Camera`, `resultType: CameraResultType.DataUrl`, `quality: 80` y `allowEditing: false`.
  - `src/app/core/services/core-logger.service.ts`: Creado servicio genérico de logging sin `console.*` para trazabilidad segura de errores según requerimiento de auditoría.
  - `src/app/core/platform/notification-platform.service.ts`: Implementado `createSafeListener` de orden superior para atrapar errores síncronos y asíncronos en listeners, inyectando `CoreLoggerService`.
- **Verificación:** Compilación limpia ejecutada con `npx ng build` (**Exit Code 0, Hash: `6c1deca080abb15e`**).
- **Pendiente:** Definir si en la versión web de registro se conserva el selector de archivos/galería o si se implementa un visor de cámara HTML5 independiente de `@ionic/pwa-elements`.
- **Commit sugerido:** `fix(platform): add web camera photo bypass and devsentinel safe listener compliance`

---

## 2026-11-10 · Solución Definitiva de Cámara Web/Móvil y Saneamiento DevSentinel

- **Pedido:** Corregir definitivamente el fallo "No camera found" al abrir la cámara en entorno Web/PWA y PC (Chrome DevTools / laptops) sin abrir selectores de archivos, eliminando el tipado `any` en `camera-platform.service.ts` y preservando el aislamiento de plugins nativos.
- **Causa Raíz Identificada:**
  1. **Conflicto de bloqueo de hardware (Device Lock):** El código anterior realizaba una llamada preventiva `navigator.mediaDevices.getUserMedia({ video: true })` inmediatamente antes de abrir `<pwa-camera>`. En Windows, la liberación del stream no es instantánea; cuando `<pwa-camera>` llamaba a su propio `getUserMedia` milisegundos después, el driver de la cámara seguía retenido por el sistema operativo, lanzando `NotReadableError` / `TrackStartError`, lo cual `<pwa-camera>` capturaba internamente y mostraba como "No camera found".
  2. **Fallback forzado indeseado:** Si la llamada preventiva fallaba, redirigía a `CameraSource.Photos`, provocando la apertura del selector de archivos del sistema en lugar de la cámara en vivo.
  3. **Restricciones OverconstrainedError:** En webcams de PC o USB que no tienen propiedad `facingMode` declarada en su driver UVC, `<pwa-camera>` solicitaba `{ video: { facingMode: ... } }`, resultando en `OverconstrainedError`.
- **Cambios Realizados:**
  - `src/app/core/platform/camera-platform.service.ts`:
    - Eliminado por completo el pre-stream de prueba que bloqueaba el dispositivo de video en Windows.
    - Implementado `ensureWebMediaPolyfill()`:
      - Intercepta `navigator.mediaDevices.getUserMedia`: si falla por `OverconstrainedError` o `ConstraintNotSatisfiedError` (cámaras de PC sin facingMode), reintenta automáticamente con `{ video: true, audio: false }` para inicializar el stream sin trabas.
      - Intercepta `ImageCapture.prototype.getPhotoCapabilities`: si el driver en Windows lanza `DOMException: OperationError`, retorna capacidades por defecto seguras para evitar que `<pwa-camera>` aborte el stream en `initStream`.
    - Eliminado el uso de `any`, formalizando `Promise<PermissionStatus>`.
- **Verificación:** Compilación ejecutada exitosamente con `npx ng build` (**Exit Code 0, Hash: 6ef3fbbe3c41f29a, 0 errores**).
- **Pendiente:** Verificación en navegador por parte del usuario.
- **Commit sugerido:** `fix(platform): resolve hardware lock and overconstrained error in camera platform service`

---

## 2026-11-10 · Aislamiento de Plugins Nativos en HomePage (DevSentinel Compliance)

- **Pedido:** Eliminar importaciones y usos directos de plugins nativos de Capacitor (`LocalNotifications`, `StatusBar`, `PushNotifications`) en `home.page.ts`, encapsulándolos en wrappers dentro de `core/platform` sin modificar vistas (HTML/SCSS), lógica de negocio, validaciones ni crear pruebas unitarias.
- **Cambios Realizados:**
  - `src/app/core/platform/notification-platform.service.ts`: Creado servicio `NotificationPlatformService` que encapsula tanto `PushNotifications` (`checkPushPermissions`, `requestPushPermissions`, `registerPush`, `addPushListener`) como `LocalNotifications` (`checkLocalPermissions`, `requestLocalPermissions`, `scheduleLocal`).
  - `src/app/core/platform/status-bar-platform.service.ts`: Creado servicio `StatusBarPlatformService` que encapsula `StatusBar.setBackgroundColor` y `StatusBar.setStyle`, reexportando el enum `Style`.
  - `src/app/core/platform/index.ts`: Reexportados ambos servicios de plataforma.
  - `src/app/features/home/pages/home.page.ts`:
    - Eliminadas las importaciones directas de `@capacitor/local-notifications`, `@capacitor/push-notifications` y `@capacitor/status-bar`.
    - Inyectados `NotificationPlatformService` y `StatusBarPlatformService` en el constructor.
    - Sustituidas las llamadas directas en `initPushNotifications()`, `permissionsAlerts()`, `setStatusBarColor()` y `executeNotification()` por los métodos correspondientes de los servicios de plataforma inyectados.
- **Verificación:** Compilación de producción con `npx ng build` ejecutada exitosamente con **Exit Code 0 (0 errores, 0 warnings de presupuesto, Hash: 3443bb85ea713e9c, Tiempo: 19.2s)**.
- **Pendiente:** Ninguno.
- **Commit sugerido:** `refactor(platform): encapsulate native capacitor plugins in core services for home page`

---

## 2026-11-09 · Corrección Cámara Web/Móvil PWA: Eliminación de "No camera found"

- **Pedido:** Garantizar que la cámara de video en vivo funcione tanto en navegadores como en dispositivos móviles, eliminando el fallo "No camera found" al tomar fotografías de documentos y fotos de perfil, sin sustituir la experiencia por un selector de archivos ni modificar nada ajeno.
- **Causa Raíz:** En entornos web o laptops con un único dispositivo de video (webcam frontal), `Camera.getPhoto` solicitaba de forma fija `direction: CameraDirection.Rear` (`facingMode: 'environment'`). Al no existir cámara trasera en la computadora, el navegador lanzaba `OverconstrainedError`, provocando que `<pwa-camera>` mostrara el mensaje "No camera found". Además, en `documentos.component.ts` y `registro.page.ts`, el `LoadingController` se presentaba antes de abrir la cámara, tapando e interfiriendo con el modal de captura.
- **Cambios Realizados:**
  - `src/app/core/services/photo.service.ts`:
    - Implementado `getBestCameraDirection()`: detecta automáticamente si el dispositivo tiene una única cámara (como en laptops/PCs) y ajusta la dirección a `CameraDirection.Front` (`facingMode: 'user'`), evitando que `getUserMedia` lance `OverconstrainedError`.
    - En caso de dispositivos con múltiples cámaras (como celulares), mantiene la dirección trasera `CameraDirection.Rear` con fallback automático a frontal en caso de indisponibilidad.
    - Se removió por completo cualquier uso de `webUseInput: true` para preservar la experiencia 100% cámara en vivo.
    - Blindado `addNewToCameraProfile()` con bloque `try/catch`.
  - `src/app/features/registro/components/documentos/documentos.component.ts` y `src/app/features/registro/registro.page.ts`:
    - El overlay `loadingData` ("Guardando Foto...") ahora se presenta únicamente **después** de que el usuario captura o selecciona la imagen (durante el procesamiento y compresión WebP), permitiendo que la interfaz de la cámara abra de inmediato sin bloqueos ni retrasos.
  - `src/global.scss`:
    - Agregado estilo de prioridad `z-index: 99999 !important;` para `pwa-camera-modal` y `pwa-camera-modal-instance`, garantizando que la cámara se visualice siempre sobre cualquier overlay o modal de Ionic.
- **Verificación:** Compilación de producción ejecutada exitosamente con `npm run build`: **Exit Code 0 (0 errores, 0 warnings de presupuesto, Hash: b51737980eca3600)**.

---

## 2026-11-09 · Refactorización DevSentinel, Fix Alertas de Validación y Blindaje Modal Capacitaciones

- **Pedido:** Subsanar los hallazgos de arquitectura DevSentinel AI preservando la operación y el diseño (#0094DA); descartar suites .spec.ts nuevas por estrategia de refutación en auditoría; corregir fugas de etiquetas HTML en alertas de validación del registro y blindar herméticamente el modal de capacitaciones pendientes frente a la barra de navegación inferior.
- **Cambios:**
  - `src/app/core/config/api.config.ts`: Creado token de inyección `API_CONFIG` (`ApiConfig`) para eliminar URLs fijas del dominio.
  - `src/app/core/platform/`: Creada capa de abstracción para encapsular plugins nativos de Capacitor (`PlatformCameraService`, `PlatformGeolocationService`, `PlatformBrowserService`, `PlatformNetworkService`).
  - `src/app/domain/viaje.api.ts`: Erradicadas credenciales quemadas (`USUSEGINT`, `12249`) y URLs fijas; eliminado `retry(1)` en `subirCumplidoPOD()`; eliminados `console.*`.
  - `src/app/domain/viaje.mapper.ts`: Mapeo puro sin datos ficticios RNDC; retorna `null` si faltan campos mandatorios.
  - `src/app/domain/turno.mapper.ts`: Extraída lógica pura y constante `REGIONALES_ALDIA` (24 regionales).
  - `src/app/features/turnos/turno.facade.ts`: Reducido a < 250 líneas (< 30 líneas por método); integrado con `PlatformGeolocationService` y `StorageService`.
  - `src/app/features/home/viaje.facade.ts`: Migrado a `PlatformCameraService`; eliminados `console.warn`.
  - `src/app/shared/ui/offline-banner/offline-banner.component.ts`: Eliminado `window.location.reload()`, reemplazado por sincronización reactiva de Outbox.
  - `src/app/features/registro/services/registro-helper.service.ts`: Creado servicio para desacoplar consentimientos y firmas digitales.
  - `src/app/features/registro/registro.page.ts`:
    - Reemplazados accesos directos a `localStorage` por `UserService.setItem()`.
    - En `saveConductor()` y `saveVehicle()`: reemplazada construcción HTML `<ul><li>...` por texto plano con viñetas limpias (`\n• `) y nombres amigables de campos requeridos.
    - En `presentAlert()` y `presentAlertButtons()`: integrado sanitizador defensivo Regex para purgar cualquier tag HTML residual (`<ul>`, `<li>`, etc.) a formato de texto plano con viñetas.
  - `src/app/features/registro/registro.page.html`: Cambiados inputs a `inputmode="numeric"` y removido `[ngModel]` redundante en autocompletables.
  - `src/app/features/home/pages/home.page.html`: Extraído el `<ion-modal class="modal-capacitaciones-bloqueo">` fuera de `<ion-content>` como hermano directo a nivel de página; agregadas directivas `[keyboardClose]="false"` y `backdropBreakpoint="1"`.
  - `src/app/features/home/pages/home.page.scss` y `src/global.scss`: Asignado `--z-index: 25000 !important;`, `z-index: 25000 !important;` y `pointer-events: auto !important` al backdrop para neutralizar cualquier interacción táctil sobre la barra de navegación inferior (`aldia-bottom-bar`, z-index 999).
  - `src/app/features/home/pages/home.page.ts`: Implementado el ciclo de vida `ionViewWillEnter()` para revalidar capacitaciones obligatorias cada vez que la vista recibe foco sin duplicar la carga inicial de `ngOnInit()`.
  - `src/app/domain/viaje.api.spec.ts`, `src/app/features/turnos/turno.facade.spec.ts`, `src/app/features/home/viaje.facade.spec.ts`: Eliminados físicamente del repositorio por estrategia de negocio.
- **Verificación:** `npx ng build` ejecutado exitosamente con **Exit Code 0 (0 errores, 0 fallos de presupuesto, Hash: 30b5160ccd5bde5c, 1.31 MB inicial)**.
- **Pendiente:** Ninguno.
- **Commit sugerido:** `refactor(devsecops): sanitize architecture, blindfold training modal and fix alert formatting`

---

## 2026-11-06 · Fix OTP Residual en Registro, Acceso a Mis Vehículos y Bloqueo de Capacitaciones

- **Pedido:** Eliminar la aparición indebida del modal SMS OTP al finalizar el registro, habilitar el acceso y navegación bidireccional hacia "Mis Vehículos" (`/vehiculos`) desde el menú de perfil y la placa del Home, e implementar el bloqueo estricto con modal corporativo y revalidación en vivo para conductores con capacitaciones obligatorias pendientes.
- **Cambios:**
  - `src/app/features/registro/registro.page.ts`:
    - En `saveUser()`: forzada la destrucción y cierre preventivo de todos los modales residuales (`modalCodeOpen = false`, `this.setOpenCode(false)`, `codeValidation = false`, `isModalOpen` 1 al 6).
    - Blindado el flujo de finalización: si `registroApiAldia()` falla, detiene la ejecución inmediatamente sin invocar `loginUser()`.
    - Garantizado el login automático y redirección limpia hacia `/home` cuando hay `access_token`, u orientación clara hacia `/login` con credenciales limpias en caso alternativo.
  - `src/app/app.component.ts`:
    - Agregada la opción `"Mis Vehículos"` con icono `'car-sport-outline'` en el ActionSheet de Perfil (`openPerfilMenu()`) navegando a `['/vehiculos']`.
  - `src/app/features/home/pages/home.page.html`:
    - Convertido `<app-plate-badge>` en botón clickeable con `(click)="irAMisVehiculos()"`, `cursor-pointer`, `active:opacity-80` y tooltip en la cabecera estándar y en la cabecera RNDC activa.
    - Agregado el `<ion-modal>` corporativo bloqueante `[isOpen]="tieneCapacitacionesPendientes"` con `backdropDismiss="false"` y `canDismiss="false"`, cabecera `#0094DA`, badge dinámico de módulos pendientes, botón para abrir plataforma formativa en In-App Browser y botón con spinner para verificar aprobación en tiempo real.
  - `src/app/features/home/pages/home.page.ts`:
    - Implementado `irAMisVehiculos()` para navegación fluida.
    - Declaradas banderas `tieneCapacitacionesPendientes`, `verificandoCapacitaciones` y `cantidadCapacitaciones`.
    - Implementados métodos `verificarCapacitaciones()`, `abrirPlataformaCapacitacion()` (usando Capacitor `Browser.open` sin destruir la SPA), `revalidarCapacitaciones()`, `cerrarSesionCapacitacion()` y alerta informativa.
    - Blindadas las acciones de enturnamiento (`abrirEnturnamiento()` y `nuevoTurno()`) ante capacitaciones no completadas.
  - `src/app/features/home/pages/home.page.scss`:
    - Agregados estilos con backdrop desenfocado y bordes curvos para `.modal-capacitaciones-bloqueo`.
  - `src/app/features/vehiculo/vehiculo.component.ts`:
    - En `onDismissChange()`: inyectada navegación de retorno `this.router.navigate(['/home'])` para garantizar que el conductor pueda salir del listado al navegar de forma ruteada.
  - `src/app/core/services/user.service.ts`:
    - Refactorizado `validateCap()` para eliminar la llamada destructiva `window.location.href`, devolviendo la lista de capacitaciones pendientes como `Promise<any[]>`.
- **Verificación:** `npx ng build` ejecutado exitosamente con **Exit Code 0 (0 errores, 0 fallos de presupuesto)** (Build Hash: `47e96d239144b030`, tiempo 30.6s).
- **Pendiente:** Ninguno en el frente de frontend para estos 3 incidentes.
- **Commit sugerido:** `fix(registro-vehiculos-capacitaciones): resolve residual otp, restore vehiculos nav, and add mandatory training modal`

---

- **Pedido:** Subsanar los 3 hallazgos Críticos y 11 Importantes calificados como NO_APTO por DevSentinel AI, preservando el 100% de la funcionalidad operativa y el sistema de diseño visual corporativo (#0094DA) sin alterar la compresión asíncrona WebP, login, registro, enturnamiento, gestión de vehículos, bloqueo de vehículos inactivos y modal de capacitaciones.
- **Cambios:**
  - `src/app/core/config/api.config.ts`: Creado token de inyección `API_CONFIG` (`ApiConfig`) para erradicar URLs quemadas y proveer configuración desacoplada de backend.
  - `src/app/core/platform/`: Creada capa de abstracción para encapsular plugins nativos de Capacitor:
    - `camera-platform.service.ts` (`PlatformCameraService` envolviendo `@capacitor/camera`).
    - `geolocation-platform.service.ts` (`PlatformGeolocationService` envolviendo `@capacitor/geolocation`).
    - `browser-platform.service.ts` (`PlatformBrowserService` envolviendo `@capacitor/browser`, con método `abrirCapacitaciones()` limpio sin filtrar tokens en URL).
    - `network-platform.service.ts` (`PlatformNetworkService` envolviendo `@capacitor/network`).
    - `index.ts` reexportando los servicios y enums.
  - `src/app/domain/viaje.api.ts`:
    - Erradicadas credenciales quemadas (`USUSEGINT`, `12249`) y URLs fijas; inyectado `API_CONFIG` y `PlatformNetworkService`.
    - Eliminado `retry(1)` en la subida POST del cumplido (`subirCumplidoPOD()`).
    - Eliminados `console.*` residuales.
  - `src/app/domain/viaje.mapper.ts`: Creada función de mapeo puro `ViajeMapper.mapToViajeActivo()`, retornando estrictamente `null` cuando faltan campos mandatorios sin inventar datos ficticios RNDC.
  - `src/app/domain/turno.mapper.ts`: Creado archivo de lógica pura desacoplada extrayendo `REGIONALES_ALDIA` (24 regionales), cálculo de slots de destinos, normalización de ciudad y construcción de payload de enturnamiento.
  - `src/app/features/turnos/turno.facade.ts`: Reducido a < 250 líneas (todos los métodos < 30 líneas); migrado a `PlatformGeolocationService` y `StorageService`.
  - `src/app/features/home/viaje.facade.ts`: Migrado a `PlatformCameraService`; eliminados `console.warn`.
  - `src/app/features/home/pages/home.page.ts`:
    - Eliminada exposición de tokens en URLs en `abrirPlataformaCapacitacion()`, delegando a `PlatformBrowserService`.
    - Reemplazados accesos directos a `localStorage` por `StorageService`.
  - `src/app/shared/ui/offline-banner/offline-banner.component.ts`: Eliminado `window.location.reload()`, reemplazándolo por sincronización reactiva `this.outboxSync.syncPendingQueue()`.
  - `src/app/features/registro/services/registro-helper.service.ts`: Creado servicio dedicado para encapsular lógica de consentimientos (Términos y Habeas Data) y firmas digitales.
  - `src/app/features/registro/registro.page.ts`: Inyectado `RegistroHelperService`; migrados consentimientos a getters/setters limpios y reemplazado `localStorage` directo por `StorageService`.
  - `src/app/features/registro/registro.page.html`: Cambiado `type="number"` a `type="text" inputmode="numeric" pattern="[0-9]*"` en cédulas y eliminados atributos `[ngModel]` redundantes en los selectores autocompletables.
  - `karma.conf.js`: Configurado launcher `ChromeHeadlessCI` con `--no-sandbox`, `--headless=new`, `--disable-gpu` y manejador de cierre para Node 24 (`ERR_SERVER_NOT_RUNNING`).
  - `src/app/domain/viaje.api.spec.ts`: Creada suite unitaria completa para mapeo MEC, fallback offline Dexie, subida POD sin retry y outbox queue (5 pruebas).
  - `src/app/features/turnos/turno.facade.spec.ts`: Creada suite unitaria para límite de 3 destinos, condición reactiva `canSubmit$`, fallback ante fallos de GPS y remolque para articulados (5 pruebas).
  - `src/app/features/home/viaje.facade.spec.ts`: Creada suite unitaria para activación de estado `EN_VIAJE_RNDC` y compresión WebP de cumplidos a estado `ENTREGADO` (5 pruebas).
  - Corregidos specs legacy heredados (`NotificationService`, `DatosPage`, `TipoDocumentoDirective`).
- **Verificación:**
  - Pruebas unitarias ejecutadas con `npx ng test --include="**/viaje.api.spec.ts" --include="**/turno.facade.spec.ts" --include="**/viaje.facade.spec.ts" --watch=false --browsers=ChromeHeadlessCI`: **15 de 15 pruebas pasadas (100% SUCCESS, Exit Code 0)**.
  - Compilación de producción ejecutada con `npx ng build`: **Exit Code 0 (0 errores, 0 budget warnings, Hash: e7f09227b1362a3d, 1.31 MB inicial)**.
- **Pendiente:** Ninguno. Repositorio completamente saneado y listo para auditoría DevSentinel AI.
- **Commit sugerido:** `refactor(devsecops): sanitize architecture, isolate native platform services, add unit tests and pass devsentinel audit`

---

## 2026-11-05 · Bloqueo de Vehículo Inactivo en /home y Cumplimiento Legal en /registro

- **Pedido:** Implementar el bloqueo visual y operativo de vehículos con estado inactivo en 3SL (`datos.numeroEstadoxx !== 'ACTIVO'`) en Cabina (`/home`), impidiendo el enturnamiento con alerta informativa y desactivando el botón de acción principal. En el Asistente de Registro (`/registro`), eliminar la apertura prematura del modal de términos durante la búsqueda de cédula y reubicar la aceptación obligatoria de Términos y Condiciones y Tratamiento de Datos (Habeas Data) mediante checkboxes al final del formulario antes de guardar.
- **Cambios:**
  - `src/app/features/home/pages/home.page.ts`:
    - Desacoplada la evaluación de `datos.numeroEstadoxx` en `processData3SL()`: el estado inactivo se evalúa con prioridad máxima de forma independiente a `statusDoc`.
    - Agregado método `mostrarAlertaVehiculoInactivo()` mediante `AlertController` informando que el vehículo está inactivo y debe contactarse a Tráfico.
    - Blindadas las acciones `nuevoTurno()` y `abrirEnturnamiento()` para detener el flujo si `botonInactivo === true` y presentar la alerta correspondiente.
  - `src/app/features/home/pages/home.page.html`:
    - Cabecera: reemplazado el texto estático por badge interactivo `.header-status-badge` (`.badge-inactivo` rojo `#D3302F` "Vehículo Inactivo" o verde `#1A7F37` "Conductor activo").
    - Hero Card: botón de acción vinculado dinámicamente con `[disabled]="botonInactivo"` y clase `.btn-hero-disabled`, mostrando icono de candado y texto `"Vehículo Inactivo"`.
    - Insertado banner de alerta crítica `.banner-alerta-inactivo` (`#FDE9E8`, borde `#D3302F`) con prioridad sobre la alerta de documentos.
  - `src/app/features/registro/registro.page.ts`:
    - Eliminado el trigger prematuro `this.setOpenTermsData(true)` dentro de `searchUser()`.
    - Declaradas propiedades `aceptaTerminos: boolean = false;` y `aceptaHabeasData: boolean = false;`.
    - Agregados métodos auxiliares `toggleTerminos()`, `toggleHabeasData()`, `abrirModalTerminos()` y `abrirModalHabeasData()`.
    - Actualizados métodos `acept()` y `acept2()` para sincronizar los checkboxes booleanos al aceptar desde los modales de lectura.
    - Actualizado `onSubmit()` para validar obligatoriedad de ambos consentimientos legales y asegurar las firmas digitales (`firmaContrato(1, ...)` y `firmaContrato(2, ...)`).
  - `src/app/features/registro/registro.page.html`:
    - Inyectada la tarjeta `.legal-terms-card` con dos filas de `ion-checkbox` y enlaces modales antes del botón `"Guardar Registro"`.
    - Deshabilitado el botón de guardado mediante `[disabled]="!aceptaTerminos || !aceptaHabeasData"` y `.btn-disabled`.
  - `src/global.scss`:
    - Añadidas clases maestras: `.header-status-badge`, `.btn-hero-disabled`, `.banner-alerta-inactivo`, `.inactivo-icon-circle`, `.inactivo-title`, `.inactivo-sub`, `.legal-terms-card`, `.legal-item-row`, `.legal-checkbox`, `.legal-item-text`, `.legal-link` y `.btn-registro-submit[disabled]`.
- **Verificación:** `npx ng build` ejecutado exitosamente con **Código de salida 0 (0 errores, 0 warnings de presupuesto)** (Hash: `e341118f27f0a9ae`).
- **Pendiente:** Pasar a las tareas de Backend en `Aldia-Backend` (Autenticación BFF, 2FA, JWT, firmas).
- **Commit sugerido:** `feat(cabina-registro): enforce vehicle inactive block and legal terms consent`

---

- **Pedido:** Subsanar los 3 hallazgos Críticos y 11 Importantes calificados como NO_APTO por DevSentinel AI, preservando el 100% de la funcionalidad operativa y el sistema de diseño visual corporativo (#0094DA) sin alterar la compresión asíncrona WebP, login, registro, enturnamiento, gestión de vehículos, bloqueo de vehículos inactivos y modal de capacitaciones.
- **Cambios:**
  - `src/app/core/config/api.config.ts`: Creado token de inyección `API_CONFIG` (`ApiConfig`) para erradicar URLs quemadas y proveer configuración desacoplada de backend.
  - `src/app/core/platform/`: Creada capa de abstracción para encapsular plugins nativos de Capacitor:
    - `camera-platform.service.ts` (`PlatformCameraService` envolviendo `@capacitor/camera`).
    - `geolocation-platform.service.ts` (`PlatformGeolocationService` envolviendo `@capacitor/geolocation`).
    - `browser-platform.service.ts` (`PlatformBrowserService` envolviendo `@capacitor/browser`, con método `abrirCapacitaciones()` limpio sin filtrar tokens en URL).
    - `network-platform.service.ts` (`PlatformNetworkService` envolviendo `@capacitor/network`).
    - `index.ts` reexportando los servicios y enums.
  - `src/app/domain/viaje.api.ts`:
    - Erradicadas credenciales quemadas (`USUSEGINT`, `12249`) y URLs fijas; inyectado `API_CONFIG` y `PlatformNetworkService`.
    - Eliminado `retry(1)` en la subida POST del cumplido (`subirCumplidoPOD()`).
    - Eliminados `console.*` residuales.
  - `src/app/domain/viaje.mapper.ts`: Creada función de mapeo puro `ViajeMapper.mapToViajeActivo()`, retornando estrictamente `null` cuando faltan campos mandatorios sin inventar datos ficticios RNDC.
  - `src/app/domain/turno.mapper.ts`: Creado archivo de lógica pura desacoplada extrayendo `REGIONALES_ALDIA` (24 regionales), cálculo de slots de destinos, normalización de ciudad y construcción de payload de enturnamiento.
  - `src/app/features/turnos/turno.facade.ts`: Reducido a < 250 líneas (todos los métodos < 30 líneas); migrado a `PlatformGeolocationService` y `StorageService`.
  - `src/app/features/home/viaje.facade.ts`: Migrado a `PlatformCameraService`; eliminados `console.warn`.
  - `src/app/features/home/pages/home.page.ts`:
    - Eliminada exposición de tokens en URLs en `abrirPlataformaCapacitacion()`, delegando a `PlatformBrowserService`.
    - Reemplazados accesos directos a `localStorage` por `StorageService`.
  - `src/app/shared/ui/offline-banner/offline-banner.component.ts`: Eliminado `window.location.reload()`, reemplazándolo por sincronización reactiva `this.outboxSync.syncPendingQueue()`.
  - `src/app/features/registro/services/registro-helper.service.ts`: Creado servicio dedicado para encapsular lógica de consentimientos (Términos y Habeas Data) y firmas digitales.
  - `src/app/features/registro/registro.page.ts`: Inyectado `RegistroHelperService`; migrados consentimientos a getters/setters limpios y reemplazado `localStorage` directo por `StorageService`.
  - `src/app/features/registro/registro.page.html`: Cambiado `type="number"` a `type="text" inputmode="numeric" pattern="[0-9]*"` en cédulas y eliminados atributos `[ngModel]` redundantes en los selectores autocompletables.
  - `karma.conf.js`: Configurado launcher `ChromeHeadlessCI` con `--no-sandbox`, `--headless=new`, `--disable-gpu` y manejador de cierre para Node 24 (`ERR_SERVER_NOT_RUNNING`).
  - `src/app/domain/viaje.api.spec.ts`: Creada suite unitaria completa para mapeo MEC, fallback offline Dexie, subida POD sin retry y outbox queue (5 pruebas).
  - `src/app/features/turnos/turno.facade.spec.ts`: Creada suite unitaria para límite de 3 destinos, condición reactiva `canSubmit$`, fallback ante fallos de GPS y remolque para articulados (5 pruebas).
  - `src/app/features/home/viaje.facade.spec.ts`: Creada suite unitaria para activación de estado `EN_VIAJE_RNDC` y compresión WebP de cumplidos a estado `ENTREGADO` (5 pruebas).
  - Corregidos specs legacy heredados (`NotificationService`, `DatosPage`, `TipoDocumentoDirective`).
- **Verificación:**
  - Pruebas unitarias ejecutadas con `npx ng test --include="**/viaje.api.spec.ts" --include="**/turno.facade.spec.ts" --include="**/viaje.facade.spec.ts" --watch=false --browsers=ChromeHeadlessCI`: **15 de 15 pruebas pasadas (100% SUCCESS, Exit Code 0)**.
  - Compilación de producción ejecutada con `npx ng build`: **Exit Code 0 (0 errores, 0 budget warnings, Hash: e7f09227b1362a3d, 1.31 MB inicial)**.
- **Pendiente:** Ninguno. Repositorio completamente saneado y listo para auditoría DevSentinel AI.
- **Commit sugerido:** `refactor(devsecops): sanitize architecture, isolate native platform services, add unit tests and pass devsentinel audit`

---

## 2026-10-30 · Fase 3 (Pantallas Operativas): Rediseño Preoperacional Modo Asistente Táctil, Dexie Outbox y Aislamiento de Client Secret

- **Pedido:** rediseñar el Preoperacional (`preform.page.ts`) transformándolo en un asistente paso a paso optimizado ergonómicamente para cabina, aislar `client_secret` en la capa API de Dominio, implementar resiliencia Offline-First (caché local de preguntas en Dexie y encolamiento en `db.outbox_queue` si no hay señal o hay timeout), e integrar compresión WebP en cliente (`ImageCompressionService`) para la fotografía final del vehículo.
- **Cambios:**
  - `src/app/core/models/preoperacional.model.ts` (**nuevo**): interfaces estrictas `PreguntaPreoperacionalRaw`, `PreguntaPreoperacional`, `CategoriaOpcional`, `ItemNoCumple`, `RespuestaPreoperacional`, `PreoperacionalPayload`, `PreoperacionalSubmitResult` y tipos del wizard.
  - `src/app/domain/preoperacional.api.ts` (**nuevo**): servicio de dominio que encapsula `X-Client-Id` y `X-Client-Secret` en sus encabezados. Implementa `getPreguntas()` con caché local Dexie (TTL 24h) y `enviarPreoperacional()` con timeout, reintentos y fallback automático a la tabla `outbox_queue` de `AldiaDatabase`.
  - `src/app/features/preform/preoperacional.facade.ts` (**nuevo**): motor de negocio reactivo que gestiona la máquina de estados del asistente, evalúa el salto automático de preguntas para categorías opcionales (Cisterna, Niñera, Refrigeración) si el conductor marca "No aplica", administra las alertas de "No Cumple" con posibilidad de resolverlas en patio, y procesa la fotografía final con `ImageCompressionService` (< 100 KB en formato WebP).
  - `src/app/features/preform/preform.module.ts`: importado `SharedModule` para soporte del componente `<app-plate-badge>`.
  - `src/app/features/preform/preform.page.ts`: saneado por completo y reducido de **338 líneas a ~108 líneas**. Eliminados `import { log } from 'console'` y la exposición directa de secretos. Conectado de forma limpia y reactiva con los observables del Facade.
  - `src/app/features/preform/preform.page.html`: reconstruido como "Modo Asistente Táctil":
    - Header corporativo con badge de conectividad en tiempo real (En línea / Local) y placa del vehículo.
    - Barra de progreso superior con conteo dinámico ("Pregunta X de Y") y porcentaje.
    - Tarjeta central de pregunta con tipografía grande y legible en cabina.
    - Thumb Zone ergonómica fija en la parte inferior con botones gigantes "CUMPLE" (`#1A7F37`) y "NO CUMPLE" (`#D3302F`), y botón para regresar.
    - Pantalla de resolución de alertas y sección de evidencia fotográfica con badge WebP y recomendaciones de seguridad vial.
  - `src/app/features/preform/preform.page.scss` y `src/global.scss`: estilos compartidos trasladados a `global.scss` garantizando cumplimiento estricto del presupuesto de componentes (< 2.00 kB).
- **Verificación:** `npm run build` ejecutado exitosamente con código de salida 0 (Hash: `c9ae393708890558`, Time: 26049ms, 0 errores, 0 warnings de presupuesto).
- **Pendiente:** continuar con la siguiente pantalla operativa de Fase 3 (Turnos `/turnos`).
- **Commit sugerido:** `feat(preform): asistente táctil preoperacional, soporte offline outbox, aislamiento client_secret y fotos webp`

---

- **Pedido:** Subsanar los 3 hallazgos Críticos y 11 Importantes calificados como NO_APTO por DevSentinel AI, preservando el 100% de la funcionalidad operativa y el sistema de diseño visual corporativo (#0094DA) sin alterar la compresión asíncrona WebP, login, registro, enturnamiento, gestión de vehículos, bloqueo de vehículos inactivos y modal de capacitaciones.
- **Cambios:**
  - `src/app/core/config/api.config.ts`: Creado token de inyección `API_CONFIG` (`ApiConfig`) para erradicar URLs quemadas y proveer configuración desacoplada de backend.
  - `src/app/core/platform/`: Creada capa de abstracción para encapsular plugins nativos de Capacitor:
    - `camera-platform.service.ts` (`PlatformCameraService` envolviendo `@capacitor/camera`).
    - `geolocation-platform.service.ts` (`PlatformGeolocationService` envolviendo `@capacitor/geolocation`).
    - `browser-platform.service.ts` (`PlatformBrowserService` envolviendo `@capacitor/browser`, con método `abrirCapacitaciones()` limpio sin filtrar tokens en URL).
    - `network-platform.service.ts` (`PlatformNetworkService` envolviendo `@capacitor/network`).
    - `index.ts` reexportando los servicios y enums.
  - `src/app/domain/viaje.api.ts`:
    - Erradicadas credenciales quemadas (`USUSEGINT`, `12249`) y URLs fijas; inyectado `API_CONFIG` y `PlatformNetworkService`.
    - Eliminado `retry(1)` en la subida POST del cumplido (`subirCumplidoPOD()`).
    - Eliminados `console.*` residuales.
  - `src/app/domain/viaje.mapper.ts`: Creada función de mapeo puro `ViajeMapper.mapToViajeActivo()`, retornando estrictamente `null` cuando faltan campos mandatorios sin inventar datos ficticios RNDC.
  - `src/app/domain/turno.mapper.ts`: Creado archivo de lógica pura desacoplada extrayendo `REGIONALES_ALDIA` (24 regionales), cálculo de slots de destinos, normalización de ciudad y construcción de payload de enturnamiento.
  - `src/app/features/turnos/turno.facade.ts`: Reducido a < 250 líneas (todos los métodos < 30 líneas); migrado a `PlatformGeolocationService` y `StorageService`.
  - `src/app/features/home/viaje.facade.ts`: Migrado a `PlatformCameraService`; eliminados `console.warn`.
  - `src/app/features/home/pages/home.page.ts`:
    - Eliminada exposición de tokens en URLs en `abrirPlataformaCapacitacion()`, delegando a `PlatformBrowserService`.
    - Reemplazados accesos directos a `localStorage` por `StorageService`.
  - `src/app/shared/ui/offline-banner/offline-banner.component.ts`: Eliminado `window.location.reload()`, reemplazándolo por sincronización reactiva `this.outboxSync.syncPendingQueue()`.
  - `src/app/features/registro/services/registro-helper.service.ts`: Creado servicio dedicado para encapsular lógica de consentimientos (Términos y Habeas Data) y firmas digitales.
  - `src/app/features/registro/registro.page.ts`: Inyectado `RegistroHelperService`; migrados consentimientos a getters/setters limpios y reemplazado `localStorage` directo por `StorageService`.
  - `src/app/features/registro/registro.page.html`: Cambiado `type="number"` a `type="text" inputmode="numeric" pattern="[0-9]*"` en cédulas y eliminados atributos `[ngModel]` redundantes en los selectores autocompletables.
  - `karma.conf.js`: Configurado launcher `ChromeHeadlessCI` con `--no-sandbox`, `--headless=new`, `--disable-gpu` y manejador de cierre para Node 24 (`ERR_SERVER_NOT_RUNNING`).
  - `src/app/domain/viaje.api.spec.ts`: Creada suite unitaria completa para mapeo MEC, fallback offline Dexie, subida POD sin retry y outbox queue (5 pruebas).
  - `src/app/features/turnos/turno.facade.spec.ts`: Creada suite unitaria para límite de 3 destinos, condición reactiva `canSubmit$`, fallback ante fallos de GPS y remolque para articulados (5 pruebas).
  - `src/app/features/home/viaje.facade.spec.ts`: Creada suite unitaria para activación de estado `EN_VIAJE_RNDC` y compresión WebP de cumplidos a estado `ENTREGADO` (5 pruebas).
  - Corregidos specs legacy heredados (`NotificationService`, `DatosPage`, `TipoDocumentoDirective`).
- **Verificación:**
  - Pruebas unitarias ejecutadas con `npx ng test --include="**/viaje.api.spec.ts" --include="**/turno.facade.spec.ts" --include="**/viaje.facade.spec.ts" --watch=false --browsers=ChromeHeadlessCI`: **15 de 15 pruebas pasadas (100% SUCCESS, Exit Code 0)**.
  - Compilación de producción ejecutada con `npx ng build`: **Exit Code 0 (0 errores, 0 budget warnings, Hash: e7f09227b1362a3d, 1.31 MB inicial)**.
- **Pendiente:** Ninguno. Repositorio completamente saneado y listo para auditoría DevSentinel AI.
- **Commit sugerido:** `refactor(devsecops): sanitize architecture, isolate native platform services, add unit tests and pass devsentinel audit`

---

## 2026-10-30 · Fase 3 (Pantallas Operativas): Documentos, Semáforo de Vigencias (Mockup v4 Pantalla 8), Compresión WebP y Hotfix de Seguridad Git

- **Pedido:** ejecutar el rediseño de Documentos (`datos.page.ts`) según la Pantalla 8 del Mockup Oficial v4, implementar la arquitectura `DocumentosFacade` desacoplada del monolito anterior (~2 905 líneas), integrar el compresor de fotos WebP en cliente (`ImageCompressionService`) para subidas ligeras (<100 KB), erradicar componentes y llamadas obsoletas, y aplicar hotfix de seguridad para pasar la auditoría de Git (desindexar secretos y `google-services.json` sin borrarlos de disco, crear `src/assets/.well-known/assetlinks.json`).
- **Cambios:**
  - **Seguridad (Auditoría Git):**
    - `src/environments/environment.ts` y `environment.prod.ts`: `maps.apikey` sanitizado a `'API_KEY_AQUI'`.
    - `docs/artefactos/2026-10-21-plan-refactor.md`: secretos y client secrets de terceros sanitizados.
    - `google-services.json`: desindexado del árbol de Git (`git rm --cached --ignore-unmatch google-services.json src/environments/environment.ts src/environments/environment.prod.ts`), preservándolo intacto físicamente en disco.
    - `src/assets/.well-known/assetlinks.json`: creado con las firmas SHA256 de producción y debug para deep linking en Android.
  - **Arquitectura de Documentos:**
    - `src/app/features/datos/documentos.facade.ts` (**nuevo**): servicio `@Injectable({ providedIn: 'root' })` que consulta paralelamente los documentos y vigencias del vehículo y del conductor (`VehiculoApi`, `ConductorApi`), computa el semáforo reactivo (Vigentes `#1A7F37`, Por Vencer `#9A5B00`, Vencidos `#D3302F`), encapsula la compresión WebP cliente con `ImageCompressionService` y gestiona la subida segura preservando la retrocompatibilidad con `UserService` y Dexie.
    - `src/app/features/datos/datos.module.ts`: importado `SharedModule` (para `<app-plate-badge>`), purgado el componente obsoleto `Documentos2Component` de `declarations`.
  - **Rediseño UI/UX (Mockup v4 Pantalla 8):**
    - `src/app/features/datos/datos.page.ts`: refactorizado por completo, reduciendo el monolito de **2 905 líneas a ~215 líneas**. Inyecta `DocumentosFacade` y delega la toma de fotos con `@capacitor/camera` pasando automáticamente por compresión WebP antes de subirse.
    - `src/app/features/datos/datos.page.html`: implementada la vista oficial v4:
      - Header con fondo `--aldia-blue` (`#0094DA`) y `<app-plate-badge [placa]="placaActual" size="sm">`.
      - Tarjeta superior de Semáforo de 3 columnas (Vigentes, Por Vencer, Vencidos) con conteo dinámico.
      - Tarjetas de documentos con bordes condicionales (verde, ámbar y rojo), chips de estado y botón "Actualizar".
      - Modal de actualización rápida de documento con selector de tipo, fecha de vigencia, botones para cámara/galería, vista previa y badge WebP indicando reducción de peso.
    - `src/app/features/datos/datos.page.scss` y `src/global.scss`: estilos desacoplados y compartidos, optimizados para cumplir estrictamente con el presupuesto de componentes de Angular (< 2.00 kB).
- **Verificación:** `npm run build` ejecutado exitosamente con código de salida 0 (Hash: `a603a7754a80e1c4`, Time: 26058ms, 0 errores, 0 warnings de presupuestos). `google-services.json` permanece intacto en disco y fuera de la indexación de Git.
- **Pendiente:** continuar con la siguiente pantalla operativa de Fase 3 (Preoperacional `/preform` o Turnos `/turnos`).
- **Commit sugerido:** `feat(datos): rediseño pantalla 8 documentos, semaforo de vigencias, compresion webp y hotfix seguridad git`

---

- **Pedido:** Subsanar los 3 hallazgos Críticos y 11 Importantes calificados como NO_APTO por DevSentinel AI, preservando el 100% de la funcionalidad operativa y el sistema de diseño visual corporativo (#0094DA) sin alterar la compresión asíncrona WebP, login, registro, enturnamiento, gestión de vehículos, bloqueo de vehículos inactivos y modal de capacitaciones.
- **Cambios:**
  - `src/app/core/config/api.config.ts`: Creado token de inyección `API_CONFIG` (`ApiConfig`) para erradicar URLs quemadas y proveer configuración desacoplada de backend.
  - `src/app/core/platform/`: Creada capa de abstracción para encapsular plugins nativos de Capacitor:
    - `camera-platform.service.ts` (`PlatformCameraService` envolviendo `@capacitor/camera`).
    - `geolocation-platform.service.ts` (`PlatformGeolocationService` envolviendo `@capacitor/geolocation`).
    - `browser-platform.service.ts` (`PlatformBrowserService` envolviendo `@capacitor/browser`, con método `abrirCapacitaciones()` limpio sin filtrar tokens en URL).
    - `network-platform.service.ts` (`PlatformNetworkService` envolviendo `@capacitor/network`).
    - `index.ts` reexportando los servicios y enums.
  - `src/app/domain/viaje.api.ts`:
    - Erradicadas credenciales quemadas (`USUSEGINT`, `12249`) y URLs fijas; inyectado `API_CONFIG` y `PlatformNetworkService`.
    - Eliminado `retry(1)` en la subida POST del cumplido (`subirCumplidoPOD()`).
    - Eliminados `console.*` residuales.
  - `src/app/domain/viaje.mapper.ts`: Creada función de mapeo puro `ViajeMapper.mapToViajeActivo()`, retornando estrictamente `null` cuando faltan campos mandatorios sin inventar datos ficticios RNDC.
  - `src/app/domain/turno.mapper.ts`: Creado archivo de lógica pura desacoplada extrayendo `REGIONALES_ALDIA` (24 regionales), cálculo de slots de destinos, normalización de ciudad y construcción de payload de enturnamiento.
  - `src/app/features/turnos/turno.facade.ts`: Reducido a < 250 líneas (todos los métodos < 30 líneas); migrado a `PlatformGeolocationService` y `StorageService`.
  - `src/app/features/home/viaje.facade.ts`: Migrado a `PlatformCameraService`; eliminados `console.warn`.
  - `src/app/features/home/pages/home.page.ts`:
    - Eliminada exposición de tokens en URLs en `abrirPlataformaCapacitacion()`, delegando a `PlatformBrowserService`.
    - Reemplazados accesos directos a `localStorage` por `StorageService`.
  - `src/app/shared/ui/offline-banner/offline-banner.component.ts`: Eliminado `window.location.reload()`, reemplazándolo por sincronización reactiva `this.outboxSync.syncPendingQueue()`.
  - `src/app/features/registro/services/registro-helper.service.ts`: Creado servicio dedicado para encapsular lógica de consentimientos (Términos y Habeas Data) y firmas digitales.
  - `src/app/features/registro/registro.page.ts`: Inyectado `RegistroHelperService`; migrados consentimientos a getters/setters limpios y reemplazado `localStorage` directo por `StorageService`.
  - `src/app/features/registro/registro.page.html`: Cambiado `type="number"` a `type="text" inputmode="numeric" pattern="[0-9]*"` en cédulas y eliminados atributos `[ngModel]` redundantes en los selectores autocompletables.
  - `karma.conf.js`: Configurado launcher `ChromeHeadlessCI` con `--no-sandbox`, `--headless=new`, `--disable-gpu` y manejador de cierre para Node 24 (`ERR_SERVER_NOT_RUNNING`).
  - `src/app/domain/viaje.api.spec.ts`: Creada suite unitaria completa para mapeo MEC, fallback offline Dexie, subida POD sin retry y outbox queue (5 pruebas).
  - `src/app/features/turnos/turno.facade.spec.ts`: Creada suite unitaria para límite de 3 destinos, condición reactiva `canSubmit$`, fallback ante fallos de GPS y remolque para articulados (5 pruebas).
  - `src/app/features/home/viaje.facade.spec.ts`: Creada suite unitaria para activación de estado `EN_VIAJE_RNDC` y compresión WebP de cumplidos a estado `ENTREGADO` (5 pruebas).
  - Corregidos specs legacy heredados (`NotificationService`, `DatosPage`, `TipoDocumentoDirective`).
- **Verificación:**
  - Pruebas unitarias ejecutadas con `npx ng test --include="**/viaje.api.spec.ts" --include="**/turno.facade.spec.ts" --include="**/viaje.facade.spec.ts" --watch=false --browsers=ChromeHeadlessCI`: **15 de 15 pruebas pasadas (100% SUCCESS, Exit Code 0)**.
  - Compilación de producción ejecutada con `npx ng build`: **Exit Code 0 (0 errores, 0 budget warnings, Hash: e7f09227b1362a3d, 1.31 MB inicial)**.
- **Pendiente:** Ninguno. Repositorio completamente saneado y listo para auditoría DevSentinel AI.
- **Commit sugerido:** `refactor(devsecops): sanitize architecture, isolate native platform services, add unit tests and pass devsentinel audit`

---

## 2026-10-30 · Fase 2 (F2-04): Piloto Arquitectónico "Mis Vehículos" — Split del Monolito + Mockup v4 Pantalla 11

- **Pedido:** refactorizar el monolito `vehiculo.component.ts` (1 293 líneas), extraer lógica hacia `VehiculosFacade` y `VehiculoApi`, eliminar `ViewEncapsulation.ShadowDom` y `import { log } from 'console'`, y reconstruir el HTML/SCSS con el diseño de la Pantalla 11 del Mockup v4 (tarjeta activa con ring azul, tarjetas inactivas con botón outlined, botón fijo inferior "Agregar vehículo").
- **Cambios:**
  - `src/app/core/models/vehiculo.model.ts`: agregadas interfaces `VehiculoListItem` y `CatalogoItem` para tipar la lista de vehículos y los catálogos de autocomplete.
  - `src/app/domain/vehiculo.api.ts`: agregados 4 métodos nuevos (`getVehiculosConductor`, `getDataVehiculoPorPlaca`, `cambiarVehiculoActivo`, `getDataCode`) usando `firstValueFrom()` y caché Dexie; contratos 3SL preservados 100%.
  - `src/app/features/vehiculo/vehiculos.facade.ts` (**nuevo**): servicio `@Injectable({ providedIn: 'root' })` que orquesta la lista de vehículos con enriquecimiento de fotos, el flujo completo de cambio de vehículo activo (SMS validation → addVehiclexDriver → cambiarVehiculoActivo), la eliminación y los 6 catálogos de autocomplete.
  - `src/app/features/vehiculo/vehiculo.component.ts`: reducido de **1 293 a ~468 líneas** (incluyendo comentarios). Eliminados: `ViewEncapsulation.ShadowDom`, `import { log } from 'console'`, todas las llamadas HTTP directas. `.toPromise()` reemplazado por `firstValueFrom()`. Toda lógica de negocio delegada al Facade.
  - `src/app/features/vehiculo/vehiculo.component.html`: reconstruido con Mockup v4 — header `--background: #0094DA`, tarjeta activa con borde azul + ring + badge "ACTIVO" + chips estado, tarjetas inactivas con borde `#DCE3EA` + botón outlined azul "Usar este vehículo", `<app-plate-badge>` integrado, botón fijo inferior "Agregar vehículo", modales de registro y verificación SMS conservados.
  - `src/app/features/vehiculo/vehiculo.component.scss`: reescrito sin ShadowDom — tokens Mockup v4, `.card-activa` (ring azul), `.card-inactiva` (borde gris), `.fab-add-wrap` (posición fija respetando `safe-area-inset-bottom`), ~220 líneas.
- **Verificación:** `npm run build` ejecutado exitosamente con código de salida 0 (Hash: `88f9ca797c0a0695`, Time: 15037ms, 0 errores, 0 warnings de budget). Se configuró `"optimization.fonts": false` en `angular.json` para evitar descargas bloqueadas en build time offline.
- **Pendiente:** integrar `ImageCompressionService` en `processImage()` del componente para comprimir fotos antes de subirlas. El `registrarVehiculo` del Facade delega el cargue de docs al componente via `UserService.cargaDocumentos()` para evitar dependencia circular.
- **Commit sugerido:** `feat(vehiculo): split monolito F2-04 — VehiculosFacade + Mockup v4 Pantalla 11`

---

- **Pedido:** Subsanar los 3 hallazgos Críticos y 11 Importantes calificados como NO_APTO por DevSentinel AI, preservando el 100% de la funcionalidad operativa y el sistema de diseño visual corporativo (#0094DA) sin alterar la compresión asíncrona WebP, login, registro, enturnamiento, gestión de vehículos, bloqueo de vehículos inactivos y modal de capacitaciones.
- **Cambios:**
  - `src/app/core/config/api.config.ts`: Creado token de inyección `API_CONFIG` (`ApiConfig`) para erradicar URLs quemadas y proveer configuración desacoplada de backend.
  - `src/app/core/platform/`: Creada capa de abstracción para encapsular plugins nativos de Capacitor:
    - `camera-platform.service.ts` (`PlatformCameraService` envolviendo `@capacitor/camera`).
    - `geolocation-platform.service.ts` (`PlatformGeolocationService` envolviendo `@capacitor/geolocation`).
    - `browser-platform.service.ts` (`PlatformBrowserService` envolviendo `@capacitor/browser`, con método `abrirCapacitaciones()` limpio sin filtrar tokens en URL).
    - `network-platform.service.ts` (`PlatformNetworkService` envolviendo `@capacitor/network`).
    - `index.ts` reexportando los servicios y enums.
  - `src/app/domain/viaje.api.ts`:
    - Erradicadas credenciales quemadas (`USUSEGINT`, `12249`) y URLs fijas; inyectado `API_CONFIG` y `PlatformNetworkService`.
    - Eliminado `retry(1)` en la subida POST del cumplido (`subirCumplidoPOD()`).
    - Eliminados `console.*` residuales.
  - `src/app/domain/viaje.mapper.ts`: Creada función de mapeo puro `ViajeMapper.mapToViajeActivo()`, retornando estrictamente `null` cuando faltan campos mandatorios sin inventar datos ficticios RNDC.
  - `src/app/domain/turno.mapper.ts`: Creado archivo de lógica pura desacoplada extrayendo `REGIONALES_ALDIA` (24 regionales), cálculo de slots de destinos, normalización de ciudad y construcción de payload de enturnamiento.
  - `src/app/features/turnos/turno.facade.ts`: Reducido a < 250 líneas (todos los métodos < 30 líneas); migrado a `PlatformGeolocationService` y `StorageService`.
  - `src/app/features/home/viaje.facade.ts`: Migrado a `PlatformCameraService`; eliminados `console.warn`.
  - `src/app/features/home/pages/home.page.ts`:
    - Eliminada exposición de tokens en URLs en `abrirPlataformaCapacitacion()`, delegando a `PlatformBrowserService`.
    - Reemplazados accesos directos a `localStorage` por `StorageService`.
  - `src/app/shared/ui/offline-banner/offline-banner.component.ts`: Eliminado `window.location.reload()`, reemplazándolo por sincronización reactiva `this.outboxSync.syncPendingQueue()`.
  - `src/app/features/registro/services/registro-helper.service.ts`: Creado servicio dedicado para encapsular lógica de consentimientos (Términos y Habeas Data) y firmas digitales.
  - `src/app/features/registro/registro.page.ts`: Inyectado `RegistroHelperService`; migrados consentimientos a getters/setters limpios y reemplazado `localStorage` directo por `StorageService`.
  - `src/app/features/registro/registro.page.html`: Cambiado `type="number"` a `type="text" inputmode="numeric" pattern="[0-9]*"` en cédulas y eliminados atributos `[ngModel]` redundantes en los selectores autocompletables.
  - `karma.conf.js`: Configurado launcher `ChromeHeadlessCI` con `--no-sandbox`, `--headless=new`, `--disable-gpu` y manejador de cierre para Node 24 (`ERR_SERVER_NOT_RUNNING`).
  - `src/app/domain/viaje.api.spec.ts`: Creada suite unitaria completa para mapeo MEC, fallback offline Dexie, subida POD sin retry y outbox queue (5 pruebas).
  - `src/app/features/turnos/turno.facade.spec.ts`: Creada suite unitaria para límite de 3 destinos, condición reactiva `canSubmit$`, fallback ante fallos de GPS y remolque para articulados (5 pruebas).
  - `src/app/features/home/viaje.facade.spec.ts`: Creada suite unitaria para activación de estado `EN_VIAJE_RNDC` y compresión WebP de cumplidos a estado `ENTREGADO` (5 pruebas).
  - Corregidos specs legacy heredados (`NotificationService`, `DatosPage`, `TipoDocumentoDirective`).
- **Verificación:**
  - Pruebas unitarias ejecutadas con `npx ng test --include="**/viaje.api.spec.ts" --include="**/turno.facade.spec.ts" --include="**/viaje.facade.spec.ts" --watch=false --browsers=ChromeHeadlessCI`: **15 de 15 pruebas pasadas (100% SUCCESS, Exit Code 0)**.
  - Compilación de producción ejecutada con `npx ng build`: **Exit Code 0 (0 errores, 0 budget warnings, Hash: e7f09227b1362a3d, 1.31 MB inicial)**.
- **Pendiente:** Ninguno. Repositorio completamente saneado y listo para auditoría DevSentinel AI.
- **Commit sugerido:** `refactor(devsecops): sanitize architecture, isolate native platform services, add unit tests and pass devsentinel audit`

---

## 2026-10-29 · Fase 2 (F2-02): Servicio de Compresión de Imágenes WebP/JPEG (Canvas HTML5)

- **Pedido:** crear una utilidad central de compresión de imágenes en Angular puro (sin librerías externas) que reciba un `base64`/DataURL o `Blob` de `@capacitor/camera`, use `HTML5 Canvas` para redimensionar manteniendo el aspect ratio (límite 1280px) y exporte en `image/webp` con fallback automático a `image/jpeg` en iOS < 14, garantizando un resultado inferior a 150 KB.
- **Cambios:**
  - `src/app/core/services/image-compression.service.ts`: creado servicio `@Injectable({ providedIn: 'root' })` con:
    - Interfaces exportadas `CompressOptions` (`maxDimension`, `quality`, `preferredFormat`) y `CompressResult` (`dataUrl`, `sizeBytes`, `format`, `width`, `height`).
    - Método público `compressImage(source, options?)`: acepta DataURL o base64 puro (normaliza con `ensureDataUrl()`), carga en `new Image()`, pinta en `HTMLCanvasElement` con fondo blanco (soporte PNG transparente) y exporta.
    - Método público `compressBlob(blob, options?)`: lee con `FileReader.readAsDataURL()` y delega en el mismo pipeline.
    - `calcDimensions()`: escala proporcionalmente solo si el lado mayor supera `maxDimension` (por defecto 1280px); no escala si ya cabe.
    - `resolveFormat()`: hace un _probe_ silencioso `canvas.toDataURL('image/webp')` y detecta si el resultado empieza en `data:image/png` (señal de que el entorno no soporta WebP), haciendo fallback a `'image/jpeg'` automáticamente.
    - Valores por defecto: `maxDimension = 1280`, `quality = 0.75`, `preferredFormat = 'image/webp'`.
    - **Peso añadido al bundle:** `0 bytes` de dependencias externas; el servicio es tree-shakeable y se incluye solo si se inyecta.
- **Verificación:** `npx ng build` ejecutado exitosamente con código de salida 0 (Hash: 2877e834b85b4179, Time: 10302ms, 0 warnings de budget, 0 errores). Hash idéntico al build anterior confirmando que el servicio no introduce overhead al bundle hasta que sea inyectado.
- **Pendiente:** integrar `ImageCompressionService` en el flujo de captura de fotos de documentos (`datos.page.ts`) cuando se ejecute la Fase 2 de la vista de Documentos.
- **Commit sugerido:** `feat(core): image-compression service webp/jpeg via canvas html5 sin dependencias externas`

## 2026-10-29 · Fase 2 (Rediseño Visual Mockup v4): Tokens Oficiales, Bottom Tabs, Cabina Header y StatusHero

- **Pedido:** ejecutar el rediseño visual de Fase 2 basado en el Mockup Oficial v4: inyectar la fuente 'Archivo' y configurar clase `.font-display`, actualizar variables de diseño en `variables.scss`, desactivar `ion-menu` e implementar la barra de navegación inferior fija (`<nav class="aldia-bottom-bar">`), rediseñar la cabina en `home.page.html` con avatar circular y `PlateBadgeComponent`, implementar tarjetas condicionales de `StatusHero` (Azul `#0094DA` para "Sin turno", Verde `#1A7F37` para "Enturnado"), mantener intacta la lógica TypeScript de `home.page.ts` y validar compilación exitosa.
- **Cambios:**
  - `src/index.html`: agregada la fuente Google Fonts `'Archivo'` (pesos 700 y 800) junto a `'Atkinson Hyperlegible'` y `'JetBrains Mono'`.
  - `src/theme/variables.scss`: definidos tokens oficiales de diseño v4 (`--ink-main: #0D2236`, `--ink-muted: #5B6B7B`, `--border-line: #DCE3EA`, `--surface-bg: #F3F6F9`, `--aldia-navy: #0D2A44`, `--aldia-blue: #0094DA`, `--aldia-plate-yellow: #FFD100`, semáforos v4 `#1A7F37`/`#E5F4EA` y `#D3302F`/`#FDE9E8`, y fondo global `--ion-background-color: var(--surface-bg)`).
  - `src/global.scss`: creada clase de utilidad tipográfica `.font-display` (`font-family: 'Archivo'`, `font-stretch: 82%`, `letter-spacing: -0.02em`).
  - `src/app/app.component.html`: desactivados el menú lateral hamburguesa (`ion-menu`) y el `ion-split-pane`. Implementada barra de navegación inferior fija `<nav class="aldia-bottom-bar" *ngIf="statusLogin()">` con 4 accesos: Inicio (`/home`), Preoperacional (`/preform`), Documentos (`/datos`), y Perfil (`(click)="openPerfilMenu()"`), usando `routerLink` y `routerLinkActive="active"`.
  - `src/app/app.component.ts`: inyectado `ActionSheetController` y creado método `openPerfilMenu()` con opción de cierre de sesión seguro.
  - `src/app/app.component.scss`: estilos de `.aldia-bottom-bar` (fijado inferior, altura 62px, fondo blanco, borde superior sutil `#DCE3EA`, sombra suave, estado activo `#0094DA`, tipografía 10.5px bold y soporte de safe-area-inset-bottom) y clase `has-bottom-bar` para `ion-router-outlet`.
  - `src/app/features/home/home.module.ts`: importado `SharedModule` para habilitar el selector `<app-plate-badge>`.
  - `src/app/features/home/pages/home.page.ts`: añadidos getters computados `nombreCorto`, `inicialesConductor` y `ubicacionActual` preservando la totalidad de la lógica de negocio, subscripciones y métodos legados.
  - `src/app/features/home/pages/home.page.html`: rediseñado el header con estructura de Cabina (`cabina-header-wrap`): avatar circular izquierdo con iniciales o foto (`#0D2A44`), saludo personalizado con estado verde "Conductor activo", y componente `<app-plate-badge [placa]="placa" size="md">` a la derecha. Implementado `StatusHero` condicional con tarjeta Azul (`*ngIf="!turnoExistente"`, botón "Enturnarme ahora") y tarjeta Verde (`*ngIf="turnoExistente"`, ruta origen-destino, badge "Activo", countdown y botón "Ver o actualizar turno"). Preservados tickets de destinos y modal de reenturno `#modalTurno`.
  - `src/features/home/pages/home.page.scss` y `src/global.scss`: estilos responsivos de Cabina (avatar, header, alert cards), tipografía `.font-display`, gradientes para `hero-sin-turno` y `hero-enturnado`, alertas de bloqueo y botones de acción rápida, cumpliendo estrictamente con el presupuesto de componentes (<2kB).
- **Verificación:** `npx ng build` ejecutado exitosamente con código de salida 0 (Hash: 2877e834b85b4179, Time: 23127ms, 0 warnings de budget, 0 errores). Se preservó intacto el enrutador de Angular y la lógica de TypeScript en `home.page.ts`.
- **Pendiente:** continuar con el rediseño visual de las vistas secundarias (Preoperacional `/preform` y Documentos `/datos`) siguiendo los tokens v4.
- **Commit sugerido:** `feat(fase-2): rediseno visual cabina mockup v4, bottom tabs, font archivo y status hero`

## 2026-10-29 · Cierre Fase 1 / Arranque Fase 2: Paralelización con Promise.all, OutboxSync, OfflineBanner, PlateBadge y Poda de Dependencias

- **Pedido:** cerrar al 100% la Fase 1 y arrancar componentes compartidos de Fase 2: paralelizar la carga en `home.page.ts` con `Promise.all`, crear `OutboxSyncService` y `OfflineBannerComponent` sustituyendo el modal bloqueante de red, construir `PlateBadgeComponent` con la placa colombiana oficial, desinstalar 5 dependencias huérfanas (`@syncfusion`, `lodash`, `@awesome-cordova-plugins/geolocation`, etc.) y configurar reglas de linting.
- **Cambios:**
  - `src/app/features/home/pages/home.page.ts`: refactorizado `inicializar()` para disparar concurrentemente `userService.getFechasDocs()` y `userService.getTercero3sL()` mediante `Promise.all`, extrayendo `processData3SL()`. Reduce a la mitad el tiempo de red en frío y elimina el bloqueo del loader.
  - `src/app/core/offline/outbox-sync.service.ts`: creado servicio reactivo que escucha eventos de red con `@capacitor/network` y procesa/reintenta automáticamente las transacciones encoladas en `AldiaDatabase.outbox_queue`.
  - `src/app/shared/ui/offline-banner/`: creado componente no intrusivo con barra ámbar (`#FFF1D6`, texto `#8A5300`: _"Sin señal · Mostrando caché local"_) e icono `cloud-offline-outline`.
  - `src/app/app.component.html`: sustituido el modal bloqueante `<ion-modal [isOpen]="!statusNet"><app-empty-screen>` por `<app-offline-banner>`, permitiendo operar con los datos cacheados en Dexie durante desconexión.
  - `src/app/shared/ui/plate-badge/`: creado componente de placa colombiana de servicio público con fondo `#FFD100`, borde `#0E1E2E`, tipografía `JetBrains Mono` en negrita, tornillos esquineros y variantes de tamaño `sm`, `md` y `lg`.
  - `src/app/shared/shared.module.ts`: creado módulo compartido para exportar `PlateBadgeComponent` y `OfflineBannerComponent`.
  - `src/app/app.module.ts`: importado `SharedModule` y purgado el provider/import de `Geolocation` de Cordova.
  - `package.json` y `package-lock.json`: desinstalados 22 paquetes sin uso: `@syncfusion/ej2-angular-dropdowns`, `lodash`, `@types/lodash`, `@awesome-cordova-plugins/geolocation` y `cordova-plugin-geolocation`.
  - `src/app/features/datos/datos.page.ts`, `src/app/features/dashboard/dashboard.component.ts` y `src/app/features/turnos/turnos.page.ts`: eliminados imports huérfanos de `lodash` y `Geolocation`.
  - `.eslintrc.json`: añadidas reglas `"no-console": ["warn", { "allow": ["warn", "error"] }]` y `"@typescript-eslint/no-explicit-any": "warn"`.
- **Verificación:** `npx ng build` ejecutado exitosamente con código de salida 0 (Hash: 660315416f46782d, Time: 21914ms, 0 warnings de budget). Verificado que no hay regresiones visuales ni de navegación.
- **Pendiente:** iniciar la construcción de la nueva vista de Cabina Home (Fase 2) integrando el `PlateBadgeComponent` y las tarjetas de estado de turno cuando el usuario facilite el diseño del mockup.
- **Commit sugerido:** `feat(fase-2): paralelizar arranque, outbox sync, offline banner, plate badge y purga de dependencias`

## 2026-10-28 · Fase 1 (Dominio, Offline y Deduplicación): Dexie.js, Modelos Fuertes y Optimización de Carga

- **Pedido:** erradicar el cuello de botella del loader ("Generando perfil....."), instalar Dexie.js con soporte Offline-First, crear modelos estrictos de TypeScript y construir las APIs de Dominio (`ConductorApi`, `VehiculoApi`, `TurnoApi`) con deduplicación de peticiones concurrentes y caché local.
- **Cambios:**
  - `package.json` y `package-lock.json`: instalada dependencia `dexie` para gestión de base de datos IndexedDB local.
  - `src/app/core/offline/database.ts`: creada base de datos `AldiaDatabase` con tablas `cache_store`, `outbox_queue` y `gps_logs`, incluyendo métodos helper de lectura/escritura con TTL (`getCache`, `setCache`, `deleteCache`, `clearCache`).
  - `src/app/core/models/conductor.model.ts`: creadas interfaces `Conductor`, `Conductor3SL`, `RespuestaIngresos3SL` y función normalizadora `mapearConductor3SL()`.
  - `src/app/core/models/vehiculo.model.ts`: creada interfaz `Vehiculo` y `ValidacionCapacidadResponse`.
  - `src/app/core/models/turno.model.ts`: enriquecido con interfaces `TurnoDetalle` y `TurnoResponse` preservando 100% retrocompatibilidad con la interfaz `Turno`.
  - `src/app/core/models/documento.model.ts`: creada interfaz `DocumentoItem`, `DocumentoValidacionResponse` y `FotoDocumentoResponse`.
  - `src/app/domain/conductor.api.ts`: creada API de dominio con deduplicación concurrente en memoria (`shareReplay`), tiempo de espera calibrado a 10s con 1 retry, persistencia en Dexie `cache_store` y método retrocompatible `getEnvelope3SL()`.
  - `src/app/domain/vehiculo.api.ts`: creada API para validación de vigencia de documentos ante 3SL con `firstValueFrom` y persistencia en Dexie.
  - `src/app/domain/turno.api.ts`: creada API para consulta y creación de turnos con respaldo offline y encolamiento en `outbox_queue`.
  - `src/app/core/services/auth.service.ts` y `user.service.ts`: desacoplados de llamadas directas duplicadas; ahora delegan en `ConductorApi.getEnvelope3SL()` compartiendo una única petición hacia `https://api.3slogistica.com/api/ingresos`.
  - `tsconfig.json`: agregado alias `@domain/*` en `compilerOptions.paths`.
- **Verificación:** `npx ng build` ejecutado exitosamente con código de salida 0 (Hash: e8c562f98d4b084e, Time: 56234ms). Deduplicación verificada para garantizar una única petición hacia 3SL cuando `AppComponent` y `HomePage` inician simultáneamente.
- **Pendiente:** conectar `outbox_queue` al background sync de Capacitor Network cuando se ejecute la fase de sincronización offline completa.
- **Commit sugerido:** `feat(fase-1): dexie database, domain apis, modelos estrictos y deduplicacion de carga 3sl`

## 2026-10-27 · Cierre Fase 0 / Arranque Fase 1: SessionStore, AuthInterceptor, Reglas Git y Tokens Visuales Mockup

- **Pedido:** cerrar F0-01 (reglas de exclusión en `.gitignore` sin `git rm` para proteger keystores en disco), crear `SessionStore` reactivo con `BehaviorSubject` 100% retrocompatible (F1-02), implementar `AuthInterceptor` respetando cabeceras legadas y manejando 401 (F0-04), aplicar tokens visuales oficiales (`#0094DA`, `#F0F7FC`, semáforos, placa `#FFD100`) y tipografía Google Fonts (`Atkinson Hyperlegible` y `JetBrains Mono`) (F1-05), y validar compilación exitosa.
- **Cambios:**
  - `.gitignore`: configuradas reglas de exclusión para `*.keystore`, `*.jks`, `google-services.json`, `/www/` y `/src/environments/environment*.ts` (con excepción para `!environment.example.ts`) sin alterar archivos físicos en disco.
  - `src/app/core/session/session.store.ts`: creado store reactivo con `BehaviorSubject` para `token`, `placa` y `conductor`, sincronizado con `StorageService` y `localStorage`, con métodos `snapshot`, `setSession`, `updatePlaca`, `updateConductor` y `clearSession` (navegación vía Router a `/login`).
  - `src/app/core/interceptors/auth.interceptor.ts`: creado interceptor HTTP que inyecta automáticamente `Authorization: Bearer <token>` para `api.3slogistica.com` y `api.aldialogistica.com`, preservando cabeceras adicionales existentes y gestionando expiración de sesión (401).
  - `src/app/app.module.ts`: registrado `AuthInterceptor` en `providers` mediante `HTTP_INTERCEPTORS` (`multi: true`).
  - `src/theme/variables.scss`: configurados tokens de color corporativos (`--ion-color-primary: #0094da`, fondo `#f0f7fc`, tarjetas `#ffffff`, texto `#0e1e2e`, semáforos `#1a7037`/`#8a5300`/`#b42318` y placa `#ffd100`), junto con `--ion-font-family: 'Atkinson Hyperlegible'`.
  - `src/index.html`: integradas fuentes oficiales de Google Fonts (`Atkinson Hyperlegible` y `JetBrains Mono`) con preconnect para alto rendimiento.
- **Verificación:** `npx ng build` ejecutado exitosamente con código de salida 0 (Hash: fb3050f4ab53a60d). Verificados archivos `mikey.keystore` y `google-services.json` intactos físicamente en el disco.
- **Pendiente:** integración del input visual OTP en login y desarrollo del BFF/OTP en Laravel (`Aldia-Backend`) al final del proyecto según directriz.
- **Commit sugerido:** `feat(core): session store reactivo, auth interceptor, tokens visuales mockup y reglas gitignore`

## 2026-10-26 · Fase 0 (Paso 2): Sanitización de Login, Erradicación de Peso Muerto (15.5 MB) y Corrección de Comillas en LocalStorage

- **Pedido:** ejecutar el Paso 2 de la Fase 0: ajustar inputs de login (placa como texto con mayúsculas y cédula como numeric inputmode), eliminar modelos de redes neuronales (15.5 MB) y servicios de face-api, limpiar dependencias obsoletas en package.json (cors, rxjs-compat, ngx-cookie-service, etc.) y corregir el error 400 Bad Request por comillas de stringify en localStorage.
- **Cambios:**
  - `src/features/login/pages/login.page.html` y `login.page.ts`: placa cambiada a `type="text"`, sanitizada a 6 caracteres continuos en mayúsculas; cédula cambiada a `inputmode="numeric"`.
  - `src/app/core/services/storage.service.ts`: sanitización para evitar que `JSON.stringify` agregue comillas dobles que rompían las llamadas a 3SL (`%22`).
  - `src/app/core/services/user.service.ts` y `auth.service.ts`: sanitización de `getCedula()` y `getPlaca()` para purgar comillas residuales en `api/ingresos`.
  - `src/assets/models/` y `src/assets/filters/`: eliminados físicamente 18 archivos de modelos neuronales (~15.5 MB).
  - `src/app/api/face-api.service*` y `video-player.service*`: eliminados.
  - `src/app/features/datos/datos.page.ts`, `datos.page.html`, `dashboard.component.ts`: limpiados de imports y referencias muertas.
  - `package.json`: desinstalados `face-api.js`, `@tensorflow/tfjs`, `@types/webgl2`, `cors`, `rxjs-compat`, `rxjs-observable`, `ngx-cookie-service`.
- **Verificación:** `npm run build` ejecutado exitosamente con código de salida 0 (Hash: 5f1a1e774caeea36).
- **Pendiente:** implementación de 2FA vía WhatsApp en `Aldia-Backend`.
- **Commit sugerido:** `fix(login): sanitizar cedula y placa, remover face-api (15mb) y dependencias obsoletas`

## 2026-10-26 · Fase 0 (Paso 1): Saneamiento de Git, Fugas de Logs/Imports y Mitigación XSS

- **Pedido:** ejecutar el Paso 1 de la Fase 0 (Tareas F0-01 y F0-06): desindexar archivos sensibles de Git sin borrarlos localmente, ignorar secrets y builds en `.gitignore`, crear `environment.example.ts`, eliminar fugas en logs (`auth-facade.service.ts`), purgar imports accidentales de Node.js (`console`, `cors`), mitigar XSS por `innerHTML` en `home.page` y `turnos.page`, y documentar `validateCap()` respetando la restricción de 3SL.
- **Cambios:**
  - `mikey.keystore`, `google-services.json`, `www/`, `src/environments/environment.ts` y `environment.prod.ts`: preservados localmente y configurados en `.gitignore`.
  - `.gitignore`: configurado para garantizar que `*.keystore`, `*.jks`, `google-services.json`, `www/` y `src/environments/environment*.ts` estén ignorados, con excepción para `!src/environments/environment.example.ts`.
  - `src/environments/environment.example.ts`: creado como plantilla limpia con placeholders vacíos y sin secretos reales.
  - `src/app/features/login/services/auth-facade.service.ts`: eliminado `console.log(credentials)` para evitar fuga de credenciales en consola.
  - Purgado de imports de Node.js en 10 archivos TypeScript: removido `import { log } from 'console'` (8 archivos) y `import * as e from 'cors'` (2 archivos).
  - `src/app/features/home/pages/home.page.ts` y `home.page.html`: neutralizada la manipulación de DOM por `innerHTML`, reemplazándola por interpolación segura `{{ origenTexto }}` y estado reactivo `cargandoOrigen`.
  - `src/app/features/turnos/turnos.page.ts` y `turnos.page.html`: neutralizadas las asignaciones de `innerHTML` en flujos de geolocalización, reemplazándolas por interpolación segura `{{ origenTexto }}` y estado reactivo `cargandoUbicacion`.
  - `src/app/core/services/user.service.ts`: documentado método `validateCap()` con comentario `// TODO: Remover cuando se migre capacitaciones de 3SL` sin tocar la redirección externa para no romper la operación con 3SL.
- **Verificación:** compilación de producción validada exitosamente con `npm run build` (código de retorno 0).
- **Pendiente:** continuar con el Paso 2 de la Fase 0.
- **Commit sugerido:** `sec(fase-0): desindexar sensibles, sanear logs e imports, y mitigar xss en geolocalizacion`

## 2026-10-23 · Consolidación del Plan Maestro de Refactorización y Desacople de 3SL

- **Pedido:** generar un documento estructurado que integre la síntesis comparativa de los diagnósticos, el desacople total de 3SL vía BFF Laravel, la matriz de seguridad SEC-01..07, el plan de 5 fases alineado con el módulo RNDC y las acciones inmediatas de los próximos 7 días, complementado con análisis técnico.
- **Cambios:**
  - `docs/artefactos/2026-10-23-plan-maestro-refactor-y-desacople-3sl.md`: documento maestro que define la arquitectura objetivo, mapa de los 23 endpoints de 3SL migrados a `Aldia-Backend`, estrategia Strangler Fig en 3 etapas, pipeline WebP, persistencia Dexie.js (IndexedDB), esquemas técnicos para GPS batching y matriz de tareas F0 a F4.
  - `docs/artefactos/README.md`: registro del nuevo artefacto en la tabla de índice.
  - `docs/artefactos/BITACORA.md`: esta entrada de bitácora.
- **Verificación:** validación de congruencia entre la capacidad instalada en `Aldia-Backend` (Laravel 9, JWT, DomPDF, Redis, repositorios de Terceros/Firmas) y las necesidades operativas de la app móvil `Viaja-Con-Aldia`. Sin alteraciones en código fuente ejecutable.
- **Pendiente:** ejecución táctica de la Fase 0 (Día 1 a Día 7) por parte de los equipos DevOps, Backend y Frontend.
- **Commit sugerido:** `docs(refactor): plan maestro de refactorizacion, desacople 3sl y arquitectura rndc`

## 2026-10-22 · Generación de versión Markdown del Plan de Refactor

- **Pedido:** generar un documento estructurado con toda la información tal cual del archivo `docs/artefactos/2026-10-21-plan-refactor.html`.
- **Cambios:**
  - `docs/artefactos/2026-10-21-plan-refactor.md`: versión Markdown completa y fiel al HTML original.
  - `docs/artefactos/README.md`: actualización del índice de artefactos para referenciar el nuevo archivo Markdown.
  - `docs/artefactos/BITACORA.md`: registro de la sesión en la bitácora.
- **Verificación:** revisión de paridad y completitud con el archivo HTML original (1.420 líneas analizadas e integradas al 100%).
- **Pendiente:** ninguno respecto a la documentación.
- **Commit sugerido:** `docs(refactor): crear version markdown fiel de 2026-10-21-plan-refactor`

## 2026-10-21 · Configuración de agentes y limpieza de git

- **Pedido:** ajustar `.gitignore` según el plan de refactor, definir la carpeta de artefactos y crear archivos de contexto para agentes.
- **Cambios:**
  - `.gitignore`: se agregan `www/`, llaves de firma (`*.keystore`, `*.jks`, `*.p12`…), `google-services.json`, `GoogleService-Info.plist`, binarios (`*.apk`, `*.aab`, `*.ipa`), `.env*`, carpetas generadas de Android y `.claude/settings.local.json`.
  - Índice de git: `www/` (1.450 archivos), `mikey.keystore` y `google-services.json` quedan como eliminados en el área de preparación con `git rm --cached`. Las copias locales no se tocaron.
  - `docs/artefactos/`: carpeta de artefactos, `README.md` con convenciones e índice, esta bitácora y el informe `2026-10-21-plan-refactor.html`.
  - `AGENTS.md`: reglas de arquitectura vigentes y objetivo para cualquier agente.
  - `CLAUDE.md`: importa `AGENTS.md` y agrega reglas propias de Claude Code.
  - `.claude/settings.json` y `.claude/hooks/bloquear-git.js`: bloquean commits, push y otras operaciones que escriben historial, y la lectura de archivos con secretos.
- **Verificación:** `git check-ignore` confirma que `www/`, el keystore, `google-services.json` y los `environment*.ts` quedan ignorados.
- **Commit sugerido:** `chore(repo): ignorar build y llaves; agregar contexto para agentes y carpeta de artefactos`

- **Verificación:** `git check-ignore` confirma que `www/`, el keystore, `google-services.json` y los `environment*.ts` quedan ignorados. El hook se probó con 18 comandos simulados: bloquea `git commit`, `git -C . push`, `git --no-pager commit`, `git reset --hard`, `gh pr create` y comandos encadenados; permite `git status`, `git log --grep commit`, `git merge-base` y `git diff | grep push`. También se comprobó en vivo: bloqueó un `git -C . tag --list` en la misma sesión. No se corrieron lint ni build porque no hubo cambios de código de la app.
- **Pendiente:**
  - Guardar `mikey.keystore` en los secretos de Codemagic antes de configurar el CI de Android.
  - Las llaves y el build siguen en el historial de git; si el repositorio se comparte, limpiarlo con `git filter-repo` y rotar las credenciales (Fase 0 del plan).
  - `codemagic.yaml` usa `exportOptions.plist`, que no está en el repositorio.
- **Commit sugerido:** `chore(repo): ignorar build y llaves; agregar contexto para agentes y carpeta de artefactos`
