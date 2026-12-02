# Informe Oficial de Control de Avance, Desacople de 3SL y Hoja de Ruta — "Viaja Con Aldia"

> **Fecha de corte:** 30 de noviembre de 2026  
> **Documentos base contrastados:** `2026-10-21-plan-refactor.md` (Diagnóstico Técnico v2.0) y `2026-10-23-plan-maestro-refactor-y-desacople-3sl.md`  
> **Línea base original (ANTES):** `C:\Users\Andres.Espinosa\proyectos_Aldia\Viaja-Con-Aldia-main`  
> **Estado actual auditado (DESPUÉS):** `C:\Users\Andres.Espinosa\proyectos_Aldia\Viaja-Con-Aldia`  
> **Backend Gateway / BFF:** `C:\Users\Andres.Espinosa\proyectos_Aldia\Aldia-Backend` (Laravel 9.19 / PHP 8.0+)  
> **Avance Global Ponderado:** **65.0%** · **Deuda Técnica Cerrada:** **67.4%** (15.5 de 23 ítems)  
> **Última certificación de calidad (DevSentinel):** **96/100 · Riesgo: low** (`38/38` pruebas unitarias aprobadas en `ChromeHeadlessCI`)

> **Nota de control de ramas:** La auditoría técnica se ejecutó sobre `feature/recaudo`, mientras que el cierre del módulo `tramite-registro` (96/100) se trabajó en `fix/soporte`. Antes de iniciar el siguiente sprint, confirmar con `git branch -a` y `git log --oneline -5` que ambas ramas estén sincronizadas para evitar sobrescribir trabajo.

---

## 1. Guía de Onboarding: Cómo Entender Este Proyecto Hoy

Esta sección resume en lenguaje directo cómo opera el sistema para que cualquier desarrollador (junior o recién llegado al equipo) pueda orientarse sin perderse entre código nuevo y código heredado.

### 1.1 Por qué esta app tiene reglas especiales (Logística Colombiana)
**Viaja Con Aldia** no es una aplicación de mensajería urbana. La usan conductores de tractocamión en carreteras nacionales colombianas (La Línea, Magdalena Medio, Cañón del Chicamocha, Loboguerrero, Vía al Llano) en celulares Android de gama baja/media con planes de datos prepago y zonas sin señal celular.

Cada pantalla responde a una obligación legal o financiera real:
1. **Habilitación (Registro):** Cumple control de asociados de negocio (**BASC / OEA**) y recolección de datos personales (**Ley 1581 de 2012 — Habeas Data**).
2. **Enturnamiento:** Asigna turno virtual por ubicación regional para recibir despacho.
3. **Preoperacional Diario:** Inspección vehicular obligatoria antes de arrancar (**Resolución 40595/2022 — PESV**).
4. **Despacho y Manifiesto (MEC):** Contrato legal de transporte que exige la Policía de Carreteras (DITRA) en retenes (**Resolución 20223040045515/2022 — RNDC**).
5. **Ruta y Novedades:** Trazabilidad ante Torre de Control (seguridad vial, tiempos de espera y prevención de piratería terrestre).
6. **Cumplido (POD):** Foto de la remesa firmada al entregar la carga. Sin esa foto legible no se le paga al conductor el **30%–40% del saldo del flete** ni Aldia puede facturar al cliente (**SICETAC**).

### 1.2 Por qué hoy conviven archivos "viejos" y "nuevos" (Patrón Strangler Fig)
No podemos apagar la app mientras se refactoriza porque los camiones siguen rodando todos los días. Por eso se aplica el patrón **Strangler Fig (Higo Estrangulador)**:
* **Lo nuevo (estándar obligatorio):** Sigue una arquitectura en capas limpia:
  * **Page / Componentes hijos puros** (`ChangeDetectionStrategy.OnPush`, solo `@Input()` / `@Output()`, sin llamadas HTTP).
  * **Facade** (`*.facade.ts`, < 400 líneas, maneja estado reactivo y coordina UI vía `core/ui/ui-feedback.service.ts`).
  * **Domain API + Mapper** (`src/app/domain/*.api.ts` y `*.mapper.ts`, convierten `snake_case` del backend a `camelCase` tipado).
  * **Core** (`AuthInterceptor`, `SessionStore`, `AldiaDatabase` con Dexie.js).
* **Lo viejo (en retiro progresivo):** Servicios monolíticos (`user.service.ts`, `registro.service.ts`, `auth.service.ts`, `geodata.service.ts`) que todavía llaman a `api.3slogistica.com` o al ERP SIAT con credenciales quemadas. Conforme cada módulo pasa al nuevo BFF (`/api/app/*` en `Aldia-Backend`), el servicio viejo se elimina.

---

## 2. Comparativa Técnica Exacta: App Original vs. Estado Actual

### 2.1 Evolución del Stack y Poda de Dependencias (`package.json`)

| Paquete / Componente | ANTES (`Viaja-Con-Aldia-main`) | DESPUÉS (`Viaja-Con-Aldia`) | Estado | Impacto real y pendiente |
|---|---|---|---|---|
| `@angular/core` | `^15.0.0` (EOL) | `^18.2.0` | **RESUELTO** *(parche pendiente)* | Eliminó incompatibilidad con Capacitor 7. **Pendiente:** actualizar parche menor de Angular 18 en PR aislado para cerrar CVEs reportados por Trivy (`CVE-2025-66035`, `CVE-2026-22610`). |
| `@ionic/angular` | `^6.1.9` | `^8.3.0` | **RESUELTO** | Soporte completo Material 3 / iOS moderno y componentes standalone. |
| `@capacitor/core` | `^7.4.4` | `^7.4.4` | **RESUELTO** | Ya alineado oficialmente con Angular 18 y TypeScript 5.4. |
| `typescript` / `zone.js` | `~4.8.4` / `~0.11.4` | `~5.4.5` / `~0.14.10` | **RESUELTO** | Mejor verificación de tipos y estabilidad de detección de cambios. |
| `dexie` (IndexedDB) | Ausente | `^4.4.7` | **RESUELTO** | Motor offline local (`cache_store`, `outbox_queue`, `gps_logs`). |
| `@tensorflow/tfjs` + `face-api.js` | `^3.9.0` + `^0.22.2` (+5 MB) | **ELIMINADOS** | **RESUELTO** | Ya no descarga modelos de IA sin uso sobre el plan de datos del conductor. |
| `rxjs-compat` + `rxjs-observable` | `^6.6.7` + `^0.0.7` | **ELIMINADOS** | **RESUELTO** | Eliminadas librerías legacy abandonadas. |
| `@awesome-cordova-plugins/geolocation` | `^6.3.0` (duplicado) | **ELIMINADO** | **RESUELTO** | Estandarizado en `@capacitor/geolocation`. |
| `@syncfusion/ej2-angular-dropdowns` | `^23.2.6` (comercial) | **ELIMINADO** | **RESUELTO** | Eliminado riesgo de licenciamiento y fugas de memoria. |
| `cors` + `lodash` | `^2.8.5` + `^4.17.21` | **ELIMINADOS** | **RESUELTO** | `cors` era paquete de servidor Node.js mal instalado en frontend. |
| `bootstrap` | `^5.2.3` | `^5.2.3` | **PENDIENTE** | Sigue instalado por vistas legacy; falta retirar sus clases CSS y desinstalarlo. |
| `Aldia-Backend` (`composer.json`) | Laravel `^9.19` / PHP `^8.0.2` | Laravel `9.19` / PHP `8.0+` | **PENDIENTE** | Laravel 9 está en EOL desde agosto 2024; plan objetivo: **Laravel 11 + PHP 8.3**. |

### 2.2 Enrutamiento, Precarga y Tamaños de Pantallas

* **Estrategia de precarga (`app-routing.module.ts`):** Migrada de `PreloadAllModules` a `NoPreloading` (**RESUELTO**). Ahorra datos móviles al abrir la app.
* **Ruta `/registro`:** Desconectada del monolito antiguo y enrutada a `features/tramite-registro/tramite-registro.module` (**RESUELTO**). La carpeta antigua `src/app/features/registro/` (11 archivos, 2,816 líneas en `registro.page.ts`) sigue en disco como código muerto listo para borrar.
* **Rutas `/vehiculos` y `/pruebas`:** Todavía cargan `VehiculoComponent` y `DashboardComponent` de forma directa en el bundle inicial (**PENDIENTE** convertir a lazy loading).

| Pantalla / Módulo | Líneas ANTES | Líneas DESPUÉS | Variación | Diagnóstico y acción requerida |
|---|---|---|---|---|
| **Registro principal** | 2,653 (`registro.page.ts`) | 134 (`tramite-registro.page.ts`) | **-94.9%** | **Completado.** Dividido en 27 archivos (`tramite-registro/`): 5 pasos puros, Facade (358 lín.), Mappers y 38 tests. Falta borrar carpeta vieja `features/registro/`. |
| **Datos / Documentos** | 2,341 (`datos.page.ts`) | 237 (`datos.page.ts`) | **-89.9%** | **Avanzado.** Lógica movida a `documentos.facade.ts`. Pendiente validar separación final `/documentos` y `/perfil` + corte de endpoints 3SL. |
| **Turnos** | 324 (`turnos.page.ts`) | 81 (`turnos.page.ts`) | **-75.0%** | **UI lista / API pendiente.** Delegado a `TurnoFacade`, pero `turno.api.ts` aún llama a 3SL y lanza `throw err;` en offline. |
| **Preoperacional (PESV)** | 255 (`preform.page.ts`) | 98 (`preform.page.ts`) | **-61.5%** | **Casi completo.** Delegado a `PreoperacionalFacade` con WebP y cola offline Dexie. Pendiente retirar `client_secret` de `preoperacional.api.ts`. |
| **Vehículos** | 993 (`vehiculo.component.ts`) | 431 (`vehiculo.component.ts`) | **-56.6%** | **Parcial.** Delegado a `VehiculosFacade`, pero supera 400 líneas, no es lazy y `vehiculo.api.ts` aún usa `USUSEGINT` + `baseUrl3SL`. |
| **Home (Inicio)** | 561 (`home.page.ts`) | 865 (`home.page.ts`) | **+54.2%** | **Alerta de crecimiento.** Creció al sumar tarjetas y estados; debe dividirse en subcomponentes y conectar `ViajeFacade` (RNDC). |

### 2.3 Métricas de Higiene de Código (`src/app/`)

| Métrica | ANTES | DESPUÉS | Avance | Dónde sigue el pendiente |
|---|---|---|---|---|
| `: any` / `as any` | 943 | 662 | **-29.8%** | ~200 desaparecen al borrar `features/registro/`; el resto vive en `user.service.ts` y `home.page.ts`. |
| `.toPromise()` (deprecado RxJS 7) | 62 | 38 | **-38.7%** | Servicios legacy (`registro.service.ts` tiene 7, `user.service.ts` tiene 2, resto en legacy). Migrar a `firstValueFrom()`. |
| Suscripciones `.subscribe` sin cancelar | 33 | 19 | **-42.4%** | Aplicar `takeUntilDestroyed()` en componentes/servicios legacy. |
| `console.log()` en producción | 209 | 103 | **-50.7%** | 0 en `tramite-registro` y `session.store`; limpiar los 103 restantes en legacy. |
| `location.href` | 4 | 0 | **-100%** | **Cerrado.** 100% navegación SPA con Angular Router. |
| `window.location.reload` | 4 | 2 | **-50.0%** | Reemplazar los 2 últimos por reactividad en `SessionStore`. |
| `innerHTML` (riesgo XSS) | 37 | 19 | **-48.6%** | Reemplazar los 19 restantes por interpolación `{{ }}`. |
| `import { log } from 'console'` | 8 | 0 | **-100%** | **Cerrado.** |
| `import * as e from 'cors'` | 2 | 1 | **-50.0%** | La única línea restante muere al eliminar `src/app/features/registro/`. |
| Pruebas unitarias (`.spec.ts`) | 24 vacías | 28 (7 reales, **38 tests**) | **38 PASS** | Agregar pruebas a `TurnoFacade`, `PreoperacionalFacade`, `ViajeFacade` y `OutboxSyncService`. |

---

## 3. Radiografía Completa de Desacople: 3SL (48 líneas exactas), SIAT y Credenciales

Esta es la auditoría línea por línea de todas las dependencias externas que impiden hoy desconectar a **3S Logística** y cerrar los riesgos **BASC/OEA**.

### 3.1 Resumen de las 48 apariciones exactas de `3slogistica.com` (`grep -rn "3slogistica.com" src/app/`)

No todas las 48 líneas son llamadas activas en producción. Se clasifican exactamente en **5 bloques**:

| Bloque | Cantidad de líneas | ¿Es tráfico real hoy? | Prioridad / Cómo se elimina |
|---|---:|---|---|
| **Bloque 1 · Nuevas APIs de dominio (`domain/*.api.ts`)** | **3** | **SÍ (crítico)** | Migrar los endpoints que consumen `conductor.api.ts`, `turno.api.ts` y `vehiculo.api.ts` hacia `/api/app/*` en `Aldia-Backend`. |
| **Bloque 2 · Servicios Legacy activos (`geodata`, `auth`, `user`)** | **17** *(16 activas + 1 comentada)* | **SÍ (crítico)** | Absorber cada endpoint en `Aldia-Backend` bajo `auth.conductor` (JWT) y retirar `token_3sl`. |
| **Bloque 3 · `registro.service.ts` (Híbrido: Registro viejo + Mis Vehículos)** | **18** | **PARCIAL** | 13 endpoints ya fueron reemplazados en `/registro` por `tramite-registro`. **5 endpoints** (`/mis-vehiculos` y `/vehiculo/change` + OTP de cambio) deben verificarse contra `VehiculoComponent` antes de borrar el archivo. |
| **Bloque 4 · Configuración global, `AppComponent` y `runner.js`** | **4** | **SÍ (ojo con `runner.js`)** | **`src/app/utils/runner.js:13`** dispara `fetch` de GPS directo a 3SL (`/api/geo`). `app.component.ts:82` y `api.config.ts` se limpian al final del corte. |
| **Bloque 5 · Pruebas unitarias (`.spec.ts`)** | **6** | **NO (solo mocks)** | Son objetos mock que replican la estructura de `API_CONFIG`. Se borran en 1 minuto cuando se elimine `baseUrl3SL` de `api.config.ts`. |
| **TOTAL AUDITADO** | **48** | — | **100% inventariado archivo por archivo** |

---

### 3.2 Detalle Línea por Línea de las 48 Referencias a `3slogistica.com`

#### Bloque 1 — Nuevas APIs de Dominio que aún conservan `baseUrl3SL` (3 líneas)
> *Explicación para el equipo:* Aunque las pantallas de Turnos, Vehículos y Datos ya fueron refactorizadas a Facades + APIs de dominio, sus clases `.api.ts` todavía apuntan a 3SL como paso intermedio.

| Archivo y Línea | Código exacto detectado | Qué falta para eliminarlo |
|---|---|---|
| `src/app/domain/conductor.api.ts:16` | `private readonly baseUrl3SL = 'https://api.3slogistica.com/api';` | Exponer en `Aldia-Backend` los endpoints `/api/app/conductor/perfil`, `/documentos/vencimientos` y `/firma`, y apuntar a `API_CONFIG.baseUrlAldia`. |
| `src/app/domain/turno.api.ts:14` | `private readonly baseUrl3SL = 'https://api.3slogistica.com/api';` | Exponer `/api/app/turnos` y `/api/app/geodata/regional-by-gps` en `Aldia-Backend` (aprovechando `LogCiudadesGpsController`). |
| `src/app/domain/vehiculo.api.ts:16` | `private readonly baseUrl3SL = 'https://api.3slogistica.com/api';` | Exponer `/api/app/vehiculos` y `/api/app/vehiculos/cambiar` en `Aldia-Backend`. |

#### Bloque 2 — Servicios Legacy Activos (`geodata.service.ts`, `auth.service.ts`, `user.service.ts` — 17 líneas)

| Archivo y Línea | Método / Endpoint 3SL | Función de Negocio | Estado y Destino en `Aldia-Backend` |
|---|---|---|---|
| `src/app/api/geodata.service.ts:85` | `GET /api/zonas/gps` | Geocodificación inversa (lat/lon → regional) | **PENDIENTE** → `GET /api/app/geodata/regional-by-gps` (`LogCiudadesGpsController`). |
| `src/app/api/geodata.service.ts:108` | `GET /api/zonas` | Listado de regionales/zonas | **PENDIENTE** → `GET /api/app/geodata/regionales`. |
| `src/app/core/services/auth.service.ts:35` | `POST /api/auth/driver` | Login legacy para obtener `token_3sl` | **EN TRANSICIÓN** → Se retira cuando mueran las llamadas 3SL de Bloques 1, 2 y 3. |
| `src/app/core/services/auth.service.ts:69` | `POST /api/auth/token` | Validar vigencia de `token_3sl` | **EN TRANSICIÓN** → Se retira junto con `token_3sl`. |
| `src/app/core/services/auth.service.ts:81` | `DELETE /api/auth/token` | Cerrar sesión en 3SL | **EN TRANSICIÓN** → Se retira junto con `token_3sl`. |
| `src/app/core/services/user.service.ts:301` | `POST /api/load/token` | Registrar token Push FCM del celular | **PENDIENTE** → `POST /api/app/push/token` en `Aldia-Backend`. |
| `src/app/core/services/user.service.ts:374` | `GET /api/document/validate` | Validar vencimientos (SOAT, Tecno, Licencia — PESV) | **PENDIENTE** → `GET /api/app/documentos/vencimientos`. |
| `src/app/core/services/user.service.ts:402` | `GET /api/ingresos` | Consultar datos consolidados del conductor | **PENDIENTE** → `GET /api/app/conductor/perfil`. |
| `src/app/core/services/user.service.ts:417` | `GET /api/ingresos` | Consulta duplicada de ingresos | **PENDIENTE** → Unificar en `GET /api/app/conductor/perfil`. |
| `src/app/core/services/user.service.ts:428` | `GET /api/ip` | Obtener IP pública del dispositivo *(hallazgo nuevo)* | **PENDIENTE** → Reemplazar por lectura de `$request->ip()` directo en el servidor Laravel (cero llamadas externas desde el móvil). |
| `src/app/core/services/user.service.ts:441` | `POST /api/ingresos` | Actualizar datos del conductor | **PENDIENTE** → Verificar si `/datos` aún lo invoca; migrar a `PUT /api/app/conductor/perfil`. |
| `src/app/core/services/user.service.ts:467` | `// POST .../ingresoApp` | Código comentado muerto | **BORRAR YA** (limpieza directa sin impacto). |
| `src/app/core/services/user.service.ts:483` | `GET /api/firma` | Consultar estado de firma de contrato | **PENDIENTE EN FRONT** → Conectar al módulo de firmas ya existente en `Aldia-Backend` (`FirmaRepository` / `firmas_trayectos`). |
| `src/app/core/services/user.service.ts:505` | `POST /api/firma` *(usa `.toPromise()`)* | Registrar firma electrónica de contrato | **PENDIENTE EN FRONT** → Conectar a `Aldia-Backend` y eliminar `.toPromise()`. |
| `src/app/core/services/user.service.ts:590` | `GET https://api.3slogistica.com/ + url` | Llamada dinámica genérica (ej. `capacitaciones`) | **PENDIENTE** → Auditar qué valores recibe `url` (ej. `api/capacitaciones`) y migrar cada destino a `/api/app/*`. |
| `src/app/core/services/user.service.ts:688` | `POST /api/auth/driver` *(duplicado + `.toPromise()`)* | Login 3SL duplicado de `auth.service.ts:35` | **PENDIENTE DE RETIRO** → Eliminar duplicación y luego retirar con `token_3sl`. |
| `src/app/core/services/user.service.ts:707` | `POST /api/auth/login` | Login 3SL alterno *(hallazgo nuevo)* | **PENDIENTE** → Verificar quién invoca esta línea; retirar si está en desuso o migrar al login OTP de Aldia. |

#### Bloque 3 — `src/app/core/services/registro.service.ts` (18 líneas)
> **Atención importante:** Aunque el módulo viejo `features/registro/` ya fue desconectado, **no borres `registro.service.ts` sin antes verificar si `vehiculo.component.ts` o `datos.page.ts` siguen inyectando alguno de los 5 métodos de "Mis Vehículos"**.

| Líneas en `registro.service.ts` | Endpoint 3SL | Estado respecto al nuevo `tramite-registro` | Acción exacta |
|---|---|---|---|
| `L28`, `L40`, `L52` *(con `.toPromise()`)* | `GET / POST / PUT /api/vehiculo/validation` | **REEMPLAZADO en `/registro`** por OTP de `Aldia-Backend` (`/api/app/registro/*`). | Verificar si `vehiculo.component.ts` aún lo usa para validar cambio de vehículo; si no, eliminar. |
| `L63`, `L109` | `POST / GET /api/tercero` | **REEMPLAZADO en `/registro`** por `/api/app/tramites/{id}/items/conductor`. | Eliminar cuando se borre `features/registro/` y se confirme que `datos.page.ts` no lo llama. |
| `L121`, `L152` | `POST / GET /api/vehiculo` | **REEMPLAZADO en `/registro`** por `/api/app/tramites/{id}/items/vehiculo`. | Confirmar que `VehiculosFacade` no lo llama antes de borrar. |
| `L77`, `L92`, `L227` | `POST /api/mis-vehiculos`, `DELETE /api/mis-vehiculos/1`, `GET /api/mis-vehiculos` | **NO CUBIERTO POR `/registro`** (pertenece a gestión de vehículos del conductor activo). | **Migrar a `Aldia-Backend` (`/api/app/vehiculos`)** antes de borrar `registro.service.ts`. |
| `L134` *(con `.toPromise()`)* | `POST /api/vehiculo/change` *(hallazgo nuevo)* | **NO CUBIERTO POR `/registro`** (cambio de placa activa del conductor). | **Migrar a `Aldia-Backend` (`/api/app/vehiculos/cambiar`)** con validación OTP. |
| `L177`, `L195`, `L211`, `L243`, `L259`, `L275`, `L292` | `GET /satelital`, `/clasevehiculo`, `/marcavehiculo`, `/carroceriavehiculo`, `/claselinea`, `/color`, `/parentes` | **100% REEMPLAZADOS en `/registro`** por `CatalogosAppApi` (`/api/app/catalogos/*` con caché `shareReplay(1)`). | Redirigir cualquier uso en `vehiculo.component.ts` hacia `CatalogosAppApi` y eliminar estos 7 métodos. |

#### Bloque 4 — Configuración Global, `AppComponent` y el Hallazgo Oculto `runner.js` (4 líneas)

| Archivo y Línea | Código detectado | Impacto y acción requerida |
|---|---|---|
| `src/app/utils/runner.js:13` | `fetch('https://api.3slogistica.com/api/geo', {` | **HALLAZGO CRÍTICO NUEVO:** Script de Capacitor Background Runner que intenta enviar geolocalización en segundo plano **directo a 3SL** saltándose Angular y el `AuthInterceptor`. **Acción:** Verificar si está activo en `capacitor.config.ts`; cuando se construya `POST /api/app/gps/batch` en `Aldia-Backend`, redirigir o reemplazar por el motor Dexie `gps_logs`. |
| `src/app/app.component.ts:82` | `const domain = 'www.3slogistica.com';` | **PENDIENTE:** Revisar su uso (normalmente ping de red o dominio de cookies/capacitaciones) y reemplazar por el dominio de Aldia. |
| `src/app/core/config/api.config.ts:14` | `baseUrl3SL: 'https://api.3slogistica.com/api'` | **SE ELIMINA AL FINAL:** Mantener solo mientras queden llamadas activas en Bloques 1–3. |
| `src/app/core/config/api.config.ts:15` | `urlCapacitaciones: 'https://www.3slogistica.com/tr_panel/process/capacitaciones/'` | **PENDIENTE DE NEGOCIO:** Definir con Operaciones si las capacitaciones migran a un portal de Aldia o siguen externas (sin `?token=` en URL, lo cual ya se corrigió). |

#### Bloque 5 — Pruebas Unitarias (6 líneas — Cero Tráfico Real)
* `src/app/core/interceptors/auth.interceptor.spec.ts:18-19`
* `src/app/domain/catalogos-app.api.spec.ts:15-16`
* `src/app/domain/tramite-registro.api.spec.ts:18-19`
* *Nota:* No hacen peticiones a 3SL; únicamente declaran mocks de `API_CONFIG`. Se limpian automáticamente cuando se retiren las propiedades de `api.config.ts`.

---

### 3.3 Endpoints SIAT Legado y Endpoints de `Aldia-Backend` aún con Credenciales Inseguras

Además de 3SL, estos son los puntos exactos donde todavía existen **credenciales quemadas o tráfico sin HTTPS** (riesgo mayor BASC/OEA):

| Archivo y Línea | Problema Exacto | Destino Seguro |
|---|---|---|
| `src/app/api/geodata.service.ts:141` | `POST http://siat.aldialogistica.com:8000/api/auth/login` (**HTTP sin SSL**, bloqueado en Android 9+) | **Eliminar del móvil.** `Aldia-Backend` consulta a SIAT :8000 por red privada interna. |
| `src/app/core/services/user.service.ts:547` | `POST https://siat.aldialogistica.net/aldia/recursos/operacion_enturnamiento/index.php` (PHP directo) | **Encapsular** en `POST /api/app/turnos` dentro de `Aldia-Backend`. |
| `geodata.service.ts:115`, `auth.service.ts:47`, `photo.service.ts:39`, `user.service.ts:282`, `turno.api.ts:90`, `vehiculo.api.ts:169` | **18 apariciones** de credenciales quemadas `USUSEGINT / 12249` hacia `/api/datos/*`, `/api/enturnamiento` y `/api/documento` | Migrar esos endpoints a `Route::prefix('app')->middleware('auth.conductor')` (Bearer JWT) y rotar la contraseña de `USUSEGINT` en SIAT. |
| `src/environments/environment.ts:14`, `environment.prod.ts:10`, `preoperacional.api.ts:31,101` | **6 apariciones** de `client_secret` OAuth compilado en el APK | Proteger `/api/app/preoperacional/*` con Bearer JWT (`auth.conductor`) y borrar `client_secret` del frontend. |
| `src/environments/environment.ts:8`, `environment.prod.ts:4` + `docs/artefactos/20...` (`6c03a3a7`) | Google Maps API Key expuesta + incidente `Triggered` de GitGuardian en PR #2 | Rotar clave en Google Cloud, restringir por huella **SHA-1 del APK**, sanear documento y cerrar alerta en GitGuardian. |
| Raíz del repo (`mikey.keystore`, commit `b5acaaa`) | Llave privada de firma de producción Android versionada en Git | Ejecutar `git rm --cached mikey.keystore`, añadir `*.keystore` a `.gitignore`, respaldar en Codemagic y evaluar limpieza de historial (`git filter-repo`). |

---

## 4. Estado de las 5 Bombas de Tiempo y Matriz Completa de Deuda Técnica (`DT-01` a `DT-23`)

### 4.1 Estado de las 5 Bombas de Tiempo (Sección 3 del Plan Original)

| Bomba | Diagnóstico Original (21 Oct) | Estado Hoy (30 Nov) | Detalle Técnico Exacto |
|---|---|---|---|
| **Bomba 1 · Offline en Carretera** | Cero IndexedDB, cero cola de reintentos; perder señal perdía el trabajo. | **MITIGADA (~80%)** | **Dexie 4.4.7** (`cache_store`, `outbox_queue`, `gps_logs`) + `OutboxSyncService` funcionando en **Preoperacional** (`preoperacional.api.ts:126-143`) y **Cumplido POD** (`viaje.api.ts:133-149`). **Falta:** corregir `throw err;` en `turno.api.ts:123` y configurar `ngsw-config.json`. |
| **Bomba 2 · Imágenes Base64 (3 MB)** | Base64 en JSON daba timeout en 2G/EDGE y frenaba cobros. | **DESARMADA (95%)** | `ImageCompressionService` comprime en Canvas a **WebP < 100 KB** (calidad 0.72) en `PhotoService` y `viaje.facade.ts:209-210`. **Falta:** endpoint BFF multipart JWT definitivo para cumplidos. |
| **Bomba 3 · GPS One-Shot vs. RNDC** | Solo leía 1 punto GPS al enturnar; cero rastreo en ruta. | **ACTIVA (10%)** | Tabla `gps_logs` creada en Dexie pero inactiva. `geodata.service.ts` solo usa `getCurrentPosition()` y `runner.js:13` apunta a 3SL. **Falta:** tracking en viaje activo y `POST /api/app/gps/batch`. |
| **Bomba 4 · Seguridad BASC / OEA** | Secretos en APK, HTTP :8000, sin interceptor, sin 2FA, keystore en Git. | **PARCIAL (~50%)** | **Cerrados:** 2FA OTP, `AuthInterceptor`, `LoginGuard`, sesión `REGISTRO` en RAM, `?token=` eliminado, `www/` y `google-services.json` en `.gitignore`. **Activos:** `mikey.keystore`, `http://siat:8000`, `USUSEGINT`, `client_secret` y alerta GitGuardian. |
| **Bomba 5 · Core Inestable y Peso ML** | Angular 15 + Capacitor 7, +5 MB ML, `PreloadAllModules`, 0 `unsubscribe`. | **DESARMADA (~90%)** | Angular 18.2 + Ionic 8.3 + Capacitor 7.4, `NoPreloading`, TensorFlow y `face-api.js` eliminados. **Falta:** limpiar 19 `.subscribe` legacy y aplicar parche menor de Angular 18. |

### 4.2 Checklist Completo `DT-01` a `DT-23`

**Fórmula de cierre consolidado:**
$$\text{Deuda Crítica (DT-01 a DT-08)} = \frac{3 + 2(0.5)}{8} = 50.0\%$$
$$\text{Deuda Alta (DT-09 a DT-17)} = \frac{4 + 4(0.5)}{9} = 66.7\%$$
$$\text{Deuda Baja (DT-18 a DT-23)} = \frac{5 + 1(0.5)}{6} = 91.7\%$$
$$\text{Cierre Global de Deuda Técnica} = \frac{15.5}{23} = \mathbf{67.4\%}$$

| ID | Sev. | Descripción Original | Estado | Evidencia exacta en el repositorio |
|---|---|---|---|---|
| **DT-01** | Crítica | Credenciales `USUSEGINT / 12249` | **PARCIAL** | Persiste en 6 archivos (18 apariciones): `geodata.service.ts:115`, `auth.service.ts:47`, `photo.service.ts:39`, `user.service.ts:282`, `turno.api.ts:90`, `vehiculo.api.ts:169`. |
| **DT-02** | Crítica | Google Maps API Key expuesta | **PENDIENTE** | `environment.ts:8`, `environment.prod.ts:4` + incidente GitGuardian (`docs/artefactos/20...`). |
| **DT-03** | Crítica | `client_secret` OAuth expuesto | **PENDIENTE** | `environment.ts:14`, `environment.prod.ts:10`, `preoperacional.api.ts:31,101`. |
| **DT-04** | Crítica | Sin `HttpInterceptor` | **RESUELTO** | `core/interceptors/auth.interceptor.ts` (83 lín.) cubriendo `/api/app/*` con pruebas. |
| **DT-05** | Crítica | Angular 15 + Capacitor 7 | **RESUELTO** | Angular `18.2.0` + Ionic `8.3.0` + Capacitor `7.4.4` + TS `5.4.5`. |
| **DT-06** | Crítica | Sin estrategia offline | **PARCIAL** | Dexie `4.4.7` + `OutboxSyncService` en Preoperacional y POD. Falta fix en `turno.api.ts:123` y `ngsw-config.json`. |
| **DT-07** | Crítica | `LoginGuard` superficial | **RESUELTO** | `guard/login.guard.ts` valida `isSessionValid()`, aísla `REGISTRO` y limpia expirados. |
| **DT-08** | Crítica | HTTP sin SSL (`http://siat:8000`) | **PENDIENTE** | `src/app/api/geodata.service.ts:141`. |
| **DT-09** | Alta | Imágenes POD Base64 pesadas | **RESUELTO** | `ImageCompressionService` WebP `< 100 KB` en `PhotoService` y `viaje.facade.ts:209-210`. |
| **DT-10** | Alta | GPS solo one-shot | **PENDIENTE** | `geodata.service.ts` solo usa `getCurrentPosition()`; `gps_logs` inactiva; `runner.js:13` apunta a 3SL. |
| **DT-11** | Alta | Memory leaks (0 `unsubscribe`) | **PARCIAL** | Suscripciones sin cancelar bajaron de 33 a 19; `tramite-registro` limpio. |
| **DT-12** | Alta | `.toPromise()` deprecado | **PARCIAL** | Reducido de 62 a 38; servicios nuevos usan `firstValueFrom()`. |
| **DT-13** | Alta | Tipado `: any` masivo | **PARCIAL** | Reducido de 943 a 662 (-29.8%); `tramite-registro` 100% tipado estricto. |
| **DT-14** | Alta | `PreloadAllModules` + ML (+5 MB) | **RESUELTO** | `NoPreloading` activo; `@tensorflow/tfjs` y `face-api.js` eliminados. |
| **DT-15** | Alta | Múltiples dominios sin BFF único | **PARCIAL** | `/api/app/*` centralizado; faltan los 48 residuos de 3SL (36 reales) y 2 de SIAT. |
| **DT-16** | Alta | `rxjs-compat` y `rxjs-observable` | **RESUELTO** | Desinstalados de `package.json`. |
| **DT-17** | Alta | `location.href` rompe SPA | **RESUELTO** | 0 apariciones (quedan 2 `window.location.reload`). |
| **DT-18** | Baja | `RegistroPage` monolítica (3,445 lín.) | **RESUELTO** | Reemplazada por `features/tramite-registro/` (134 lín. página base). Falta borrar carpeta vieja. |
| **DT-19** | Baja | Código comentado masivo en registro | **RESUELTO** | Módulo nuevo limpio. |
| **DT-20** | Baja | `console.log()` en producción | **PARCIAL** | Reducido de 209 a 103 (-50.7%); 0 en código nuevo. |
| **DT-21** | Baja | `import { log } from 'console'` | **RESUELTO** | 0 apariciones. |
| **DT-22** | Baja | `import * as e from 'cors'` | **RESUELTO** | Paquete borrado; última línea muere al borrar `features/registro/`. |
| **DT-23** | Baja | Términos con `document.createElement()` | **RESUELTO*** | Se borró el código malo, **pero dejó una brecha legal (Ley 1581)** al no recrear el consentimiento en plantilla Angular. |

---

## 5. Evaluación en Logística Colombiana y Normativa (6 Etapas del Viaje)

| Etapa del Viaje | Marco Legal / Negocio | Estado en App Móvil | Estado en `Aldia-Backend` | Brecha Real en Carretera |
|---|---|---|---|---|
| **1. Habilitación (KYC / Hojas de Vida)** | BASC/OEA · **Ley 1581 (Habeas Data)** | **Robusto:** `tramite-registro` modular, OTP, validaciones, compresión y estados AldiaOne. | **Completo:** `RegistroAppController`, `TramiteAppController`, `AppTramiteAprobacionService`. | **ALTA (Legal):** No existe checkbox ni constancia auditable (timestamp + IP) de autorización de datos personales (**sancionable por la SIC**). |
| **2. Enturnamiento** | Operación Agencias | **Parcial:** `TurnosPage` (81 lín.) + caché Dexie (6 h). | **Legacy:** `/enturnamiento` + PHP SIAT + 3SL con `USUSEGINT`. | **MEDIA:** `turno.api.ts:123` guarda en `outbox_queue` pero ejecuta `throw err;`, haciendo creer al conductor que falló. |
| **3. Preoperacional Diario** | **Res. 40595/2022 (PESV)** | **Excelente:** Wizard, alertas "NO CUMPLE", WebP < 100 KB y sincronización automática offline. | **Completo:** `preoperacionalController`. | **BAJA (Seguridad):** Funciona excelente en zonas sin señal, pero `preoperacional.api.ts` aún usa `client_secret` en lugar de Bearer JWT. |
| **4. Despacho y Manifiesto RNDC** | **Res. 20223040045515/2022 · DITRA** | **Desconectado:** `viaje.facade.ts` y `viaje.api.ts` tienen modelos listos, pero `HomePage` no los muestra y no tienen endpoints reales. | **Huérfano:** `ManifiestosController`, `RemesasController` y DomPDF/QR ya existen, pero **no** expuestos en `/api/app/*`. | **CRÍTICA (DITRA):** El conductor sigue sin poder exhibir el Manifiesto Electrónico con QR offline ante retenes policiales ni consultar sus remesas. |
| **5. Tránsito y Novedades en Vía** | Seguridad Vial · Torre de Control | **Deficiente:** Solo GPS puntual; sin botón de novedades; `runner.js:13` intenta enviar a 3SL. | **Parcial:** Controladores orientados a webhooks de aliados (`AliadoTrackingController`). | **CRÍTICA (Seguridad):** Sin trazabilidad en ruta ni reporte estructurado de varadas, derrumbes o desvíos. |
| **6. Entrega y Cumplido (POD)** | Cobro saldo 30–40% · **SICETAC** | **Robusto en cliente:** `viaje.facade.ts:208` comprime WebP y encola en Dexie en sótanos/bodegas sin red. | **Parcial:** Falta endpoint BFF dedicado `/api/app/viajes/{id}/cumplido` con JWT. | **MEDIA:** El cliente ya protege la foto offline, pero falta el endpoint BFF definitivo y visibilidad de liquidación/tarifa SICETAC. |

---

## 6. Valor Construido Más Allá del Plan Original

Estas 6 capacidades superan lo previsto el 21 de octubre y ya son el estándar del proyecto:
1. **Máquina de estados integrada con AldiaOne (`BORRADOR → ENVIADO → RECHAZADO / APROBADO`):** Con retroalimentación de causales de rechazo, reapertura y transición limpia a login formal al aprobarse.
2. **Aislamiento total de sesión `REGISTRO` en memoria RAM (`SessionStore`):** Cero escritura en `localStorage` o IndexedDB durante el registro; previene acceso indebido a `/home` y fugas XSS.
3. **Capa centralizada de feedback UI (`core/ui/ui-feedback.service.ts`):** Elimina controladores dispersos de alertas y toasts dentro de componentes presentacionales.
4. **Mappers bidireccionales de dominio (`tramite-registro.mapper.ts`, `turno.mapper.ts`, `viaje.mapper.ts`):** Aíslan el frontend de nombres legacy de la base de datos.
5. **Traductor centralizado de errores (`tramite-registro-error.helper.ts`):** Convierte códigos `401/404/422` y timeouts en mensajes accionables para el conductor.
6. **Suite de pruebas automatizadas en `ChromeHeadlessCI`:** 38 pruebas sustantivas (frente a 24 archivos vacíos iniciales) con score **96/100** en DevSentinel.

---

## 7. Control de Avance por Fase (Hoja de Ruta del Plan Original)

$$\text{Avance Global Ponderado} = (0.75 + 0.80 + 0.85 + 0.20) \times 0.25 = \mathbf{65.0\%}$$

* **Fase 1 — Seguridad y Estabilización (`75%`):**
  * `[x]` Angular 18.2 + Ionic 8.3 + Capacitor 7.4 + TS 5.4.
  * `[x]` Poda de TensorFlow, `face-api.js`, `rxjs-compat`, `rxjs-observable`, Cordova Geo, Syncfusion, `cors` y `lodash`.
  * `[x]` `AuthInterceptor` + `LoginGuard` con expiración real + `NoPreloading`.
  * `[ ]` Proxy SIAT en Laravel (retirar `USUSEGINT`, `http://siat:8000`, `siat.aldialogistica.net` y `client_secret`).
  * `[ ]` Sacar `mikey.keystore` de Git y cerrar alerta GitGuardian.
  * `[ ]` Convertir `/vehiculos` y `/pruebas` a lazy loading y retirar `bootstrap`.
* **Fase 2 — Motor Offline-First y Optimización de Archivos (`80%`):**
  * `[x]` Dexie.js `4.4.7` (`cache_store`, `outbox_queue`, `gps_logs`).
  * `[x]` `ImageCompressionService` (WebP `< 100 KB`).
  * `[~]` `OutboxSyncService` operando en Preoperacional y Cumplido (falta quitar `throw err;` en `turno.api.ts:123` y configurar `ngsw-config.json`).
* **Fase 3 — Descomposición del Monolito y Deuda RxJS (`85%`):**
  * `[x]` Monolito `registro.page.ts` reemplazado por `features/tramite-registro/` (5 pasos puros + `estado-tramite` + Facade).
  * `[x]` Reducción fuerte en `datos.page.ts` (-89.9%), `turnos.page.ts` (-75.0%), `preform.page.ts` (-61.5%) y `vehiculo.component.ts` (-56.6%).
  * `[ ]` Eliminar físicamente `src/app/features/registro/` (11 archivos muertos).
  * `[ ]` Limpiar 38 `.toPromise()`, 19 `.subscribe` sin cancelar, 103 `console.log()` y 19 `innerHTML` en legacy; modularizar `home.page.ts` (865 líneas).
* **Fase 4 — Operación RNDC, Viaje Activo y Stack Backend (`20%`):**
  * `[~]` Modelos y fachadas de viaje creados en frontend (`viaje.facade.ts`, `viaje.api.ts`), pero sin conexión real a `HomePage` ni a Laravel.
  * `[ ]` Exponer `/api/app/viajes/activo` (PDF/QR offline), `/hitos`, `/cumplido` y `/api/app/gps/batch` en `Aldia-Backend`.
  * `[ ]` Activar recolección GPS por lotes en viaje activo y corregir/retirar `runner.js`.
  * `[ ]` Actualizar parches Angular 18 (`package-lock.json`) y migrar `Aldia-Backend` de Laravel 9.19 a Laravel 11 + PHP 8.3.

---

## 8. Hoja de Ruta Ejecutable Paso a Paso (Siguientes 4 Sprints)

Cada sprint está redactado como una lista de tareas verificables para que cualquier desarrollador sepa exactamente **qué archivo tocar, qué cambiar y cómo probar que quedó bien**.

### Sprint 1 · Blindaje Legal (Ley 1581) y Seguridad BASC (Prioridad Crítica — Hacer Primero)

1. **Consentimiento Habeas Data (Ley 1581) en Registro (`Viaja-Con-Aldia` + `Aldia-Backend`)**
   * *Backend (`Aldia-Backend`):* Agregar columnas `habeas_data_aceptado` (boolean), `habeas_data_aceptado_at` (timestamp) y `habeas_data_ip` (string) en la tabla de trámites; exigir `acepto_habeas_data: true` al enviar el trámite en `TramiteAppController` y registrar `$request->ip()` y `now()`.
   * *Frontend (`Viaja-Con-Aldia`):* En `paso-documentos.component.html/.ts`, agregar checkbox obligatorio con enlace/modal a la Política de Tratamiento de Datos de Aldia; deshabilitar *"Enviar solicitud a ALDÍA"* hasta marcarlo y enviarlo desde `tramite-registro.facade.ts`.
   * *Criterio de cierre:* Imposible enviar trámite sin aceptar; la BD guarda timestamp e IP exactos.
2. **Saneamiento de Llaves en Git y PR #2**
   * Ejecutar `git rm --cached mikey.keystore`, añadir `*.keystore` a `.gitignore`, verificar respaldo en Codemagic y evaluar limpieza de historial con `git filter-repo`.
   * Abrir el incidente de GitGuardian (`docs/artefactos/20...`, commit `6c03a3a7`): si la clave de Maps es real, rotarla en Google Cloud restringiéndola por **SHA-1 del APK**, reemplazarla por placeholder en el archivo y marcarla como **Resolved (Revoked)** en GitGuardian.
3. **Eliminar Tráfico HTTP sin SSL (`DT-08`)**
   * En `Aldia-Backend`, crear el consumo interno hacia SIAT :8000 por red privada.
   * En `src/app/api/geodata.service.ts:141`, eliminar `http://siat.aldialogistica.com:8000/api/auth/login`.
   * *Criterio de cierre:* `grep -rn "http://siat" src/` devuelve **0 coincidencias**.

---

### Sprint 2 · Borrado de Código Muerto, Fix Offline de Turnos y Corte de 3SL / `USUSEGINT`

1. **Eliminar carpeta legacy muerta `src/app/features/registro/`**
   * Verificar antes con `grep -rn "features/registro" src/` que no haya imports vivos y borrar los 11 archivos.
   * *Ganancia inmediata:* -4,700 líneas muertas, ~-200 `: any` y 0 `import * as e from 'cors'`.
2. **Corregir bug de Turnos en zonas sin señal (`src/app/domain/turno.api.ts:123`)**
   * Cuando el catch guarde el turno en `this.db.outbox_queue`, retornar un resultado tipado `{ queuedOffline: true }` (igual que `preoperacional.api.ts:126-143`) en lugar de ejecutar `throw err;`, mostrando al conductor: *"Turno guardado en tu dispositivo. Se enviará al recuperar señal"*.
3. **Migrar los endpoints vivos de 3SL y `USUSEGINT` al BFF `/api/app/*` (`Aldia-Backend` + Frontend)**
   * **Grupo Turnos y Geodata:** Crear `/api/app/geodata/regional-by-gps`, `/api/app/geodata/regionales` y `/api/app/turnos` en Laravel → elimina 3SL de `geodata.service.ts` y `turno.api.ts`, elimina PHP SIAT de `user.service.ts:547` y elimina `USUSEGINT` de turnos.
   * **Grupo Perfil, Documentos, Push y Firma:** Crear `/api/app/conductor/perfil`, `/api/app/documentos/vencimientos`, `/api/app/documentos` (multipart WebP), `/api/app/push/token` y conectar `/api/app/firmas` → elimina 3SL de `conductor.api.ts` y `user.service.ts` (incluido `/api/ip`, que pasa a `$request->ip()`), y elimina `USUSEGINT` de `user.service.ts` y `photo.service.ts`.
   * **Grupo Mis Vehículos:** Crear `/api/app/vehiculos` (GET/POST/DELETE) y `/api/app/vehiculos/cambiar` (con OTP) → migra `vehiculo.api.ts`, desconecta los últimos 5 métodos de `registro.service.ts` y permite **borrar `registro.service.ts` completo**.
   * **Grupo Preoperacional:** Proteger `/api/app/preoperacional/*` con `auth.conductor` (Bearer JWT) y borrar `client_secret` de `preoperacional.api.ts` y `environment*.ts`.
4. **Desconexión final de `token_3sl` y limpieza de rutas**
   * Al llegar a 0 llamadas a 3SL en código productivo, retirar `auth.service.ts:35,69,81`, `app.component.ts:82`, `baseUrl3SL` de `api.config.ts` (y los 6 mocks en `.spec.ts`).
   * Convertir `/vehiculos` y `/pruebas` a lazy loading en `app-routing.module.ts` y retirar `bootstrap`.
   * *Criterio de cierre:* `grep -rnE "3slogistica\.com|USUSEGINT|12249|client_secret" src/` devuelve **0 coincidencias** (salvo `urlCapacitaciones` si negocio la mantiene externa).

---

### Sprint 3 · Cierre de la Gran Brecha Operativa: "Mi Viaje Activo" (RNDC + GPS Batch)

1. **Exponer BFF Operativo de Viajes en `Aldia-Backend` (sin reescribir lógica existente)**
   * Envolver `ManifiestosController`, `RemesasController` y `ActualizaEntregaController` bajo `Route::prefix('app')->middleware('auth.conductor')`:
     * `GET /api/app/viajes/activo` (Manifiesto MEC + PDF/QR descargable con DomPDF + lista de Remesas + información de liquidación SICETAC).
     * `PUT /api/app/viajes/{id}/hitos` (*Llegada a Cargue, Inicio/Fin Cargue, Salida a Ruta, Novedad en Vía, Llegada a Descargue*).
     * `POST /api/app/viajes/{id}/cumplido` (recepción de foto WebP `multipart/form-data` + coordenadas + timestamp real).
     * `POST /api/app/gps/batch` (recepción de arreglo de puntos GPS con timestamp y nivel de batería).
2. **Modularizar `HomePage` (865 líneas → < 300 líneas) y conectar `ViajeFacade`**
   * Extraer tarjetas presentacionales (`OnPush`): estado del conductor/turno, tarjeta **"Mi Viaje Activo"** con visor offline de Manifiesto + QR para DITRA, lista de remesas y botones táctiles grandes de hitos y novedades.
3. **Activar GPS Batching y reemplazar `src/app/utils/runner.js`**
   * Activar escritura en `db.gps_logs` (cada 5 min o 2 km solo durante viaje activo) y envío en lote cada 15 min hacia `POST /api/app/gps/batch`.
   * Redirigir o eliminar `src/app/utils/runner.js:13` para que nunca más envíe coordenadas a `api.3slogistica.com/api/geo`.

---

### Sprint 4 · Cierre de Stack, PWA y Calidad Final (PRs Aislados)

1. **PR exclusivo de actualización de parches de Angular 18** (`package-lock.json`) para cerrar los CVEs de Trivy sin mezclar cambios funcionales.
2. **Actualización de `Aldia-Backend` a Laravel 11 + PHP 8.3** con pruebas de regresión sobre todos los endpoints `/api/app/*`.
3. **Higiene final y cobertura:**
   * Llevar `.toPromise()` (38 → 0), `console.log()` (103 → 0), `innerHTML` (19 → 0) y suscripciones sueltas (19 → 0).
   * Configurar `ngsw-config.json` para carga offline completa de assets.
   * Ampliar suite de pruebas unitarias en `ChromeHeadlessCI` a `TurnoFacade`, `PreoperacionalFacade`, `ViajeFacade` y `OutboxSyncService`.