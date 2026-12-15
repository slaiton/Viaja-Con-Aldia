# Artefactos de arquitectura y refactorización

Carpeta que centraliza los documentos técnicos, planes de refactorización y la bitácora de trabajo de agentes para el proyecto `Viaja-Con-Aldia`.

## Índice de Artefactos

| Fecha | Archivo | Descripción |
|---|---|---|
| 2026-12-07 | [2026-12-07-terminos-condiciones-registro.html](./2026-12-07-terminos-condiciones-registro.html) | Integración de Términos y Condiciones después de verificar el OTP en el registro. |
| 2026-11-19 | [DOCUMENTACION_TECNICA_ARQUITECTURA_Y_REFACTORIZACION.md](../DOCUMENTACION_TECNICA_ARQUITECTURA_Y_REFACTORIZACION.md) | Documento maestro de arquitectura, estado actual, comparativa de refactorización y Technical Handover. |
| 2026-10-27 | [2026-10-27-especificaciones-mockup-prototipo-figma.md](./2026-10-27-especificaciones-mockup-prototipo-figma.md) | Especificaciones de diseño, flujos y componentes para el prototipo interactivo en Figma. |
| 2026-10-27 | [2026-10-27-auditoria-base-visual-design-system.md](./2026-10-27-auditoria-base-visual-design-system.md) | Auditoría visual de la app actual: tokens, paleta de colores, tipografía, híbrido Bootstrap y navegación. |
| 2026-10-27 | [2026-10-27-auditoria-checkpoint-fase-0.md](./2026-10-27-auditoria-checkpoint-fase-0.md) | Auditoría de avance de la Fase 0 (Seguridad): estado por tarea (F0-01 a F0-07) en frontend y backend. |
| 2026-10-23 | [2026-10-23-plan-maestro-refactor-y-desacople-3sl.md](./2026-10-23-plan-maestro-refactor-y-desacople-3sl.md) | Plan maestro consolidado: arquitectura objetivo, desacople de 3SL vía BFF Laravel, matriz SEC-01..07 y plan de 5 fases. |
| 2026-10-22 | [2026-10-21-plan-refactor.md](./2026-10-21-plan-refactor.md) | Versión Markdown del plan de refactorización inicial (UX cabina, métricas de deuda técnica). |
| — | [BITACORA.md](./BITACORA.md) | Registro cronológico obligatorio de sesiones de trabajo de agentes. |
# Artefactos

Carpeta única para la documentación que producen los agentes (Claude Code, Cursor, Codex u otros): análisis, planes, decisiones de arquitectura, diseños de pantalla y la bitácora de cambios.

Los agentes **no hacen commits**. Documentan aquí y la persona responsable revisa, versiona y publica.

## Convenciones

- **Nombre:** `AAAA-MM-DD-tema-en-kebab.html` (o `.md` para notas cortas). La fecha es la de creación; si el artefacto se actualiza, se conserva el nombre y se anota la revisión en la tabla.
- **Formato:** HTML autocontenido (sin dependencias locales; solo fuentes de Google Fonts) o Markdown. En español.
- **Sin secretos:** nunca valores de credenciales, tokens, cédulas o placas reales de conductores. Usar datos de ejemplo.
- **Publicación:** si el artefacto se publica en claude.ai, se publica desde este mismo archivo y el enlace se anota en la tabla. Para actualizarlo desde otra sesión se usa ese enlace, no se crea uno nuevo.
- **Índice:** todo artefacto nuevo agrega una fila a la tabla de abajo en el mismo cambio.

## Tipos

| Tipo | Uso |
|---|---|
| Análisis | Diagnóstico de código, seguridad, dependencias o rendimiento |
| Plan | Fases, tareas y criterios de "listo cuando" |
| ADR | Decisión de arquitectura: contexto, opciones, decisión, consecuencias |
| Diseño | Maquetas y especificación de pantallas o componentes |
| Bitácora | Registro de lo que hizo cada sesión de agente ([BITACORA.md](BITACORA.md)) |

## Índice

| Fecha | Artefacto | Tipo | Estado | Publicado | Resumen |
|---|---|---|---|---|---|

| 2026-12-09 | [Endpoints de Mis vehículos](2026-12-09-endpoints-mis-vehiculos.html) | Análisis · Plan | Vigente | [claude.ai](https://claude.ai/artifact/N9j3NgYdViB4jC9Zn7GfkW) (privado) | Qué endpoints de Aldia usa Mis vehículos desde el 15 dic 2026, qué falta para apagar 3SL en el resto de la app y puntos del contrato por confirmar. Conserva la propuesta inicial como referencia |

| 2026-12-04 | [Arquitectura de la aplicación y flujos](../ARQUITECTURA_APP_Y_FLUJOS.md) | Documento maestro | Vigente | — | Arquitectura actual, comparación anterior/actual y brechas de reenturnamiento verificadas en frontend y backend |

| 2026-10-21 | [Plan de refactor Viaja con Aldia](2026-10-21-plan-refactor.html) | Análisis · Plan · Diseño | Vigente | [claude.ai](https://claude.ai/artifact/HxUEDuphEj56A14bWsFpj2) (privado) | Diagnóstico de la app, patrón de arquitectura objetivo, plan en 5 fases y maquetas de 10 pantallas |
