# Logbook de decisiones y ajustes de diseño — Kiin

Registro cronológico de revisiones, auditorías y cambios aplicados al diseño en [DESIGN.md](./DESIGN.md).

---

## 2026-12-24 — Auditoría técnica del rediseño v1 y creación de `DESIGN.md`

**Base auditada:** [revision-diseno-kiin.md](./revision-diseno-kiin.md) (2026-12-21) contrastada contra el repositorio actual (`src/`, `supabase/migrations/`, `public/data/`).
**Resultado:** se genera [DESIGN.md](./DESIGN.md) como especificación viva consolidada para el incremento v1 (sin cambios de código todavía).

### Ajustes críticos aplicados

1. **Esquema IndexedDB corregido y simplificado (C1 · §15, ADR-007):**
   - **Problema detectado:** `offerDayStart` se especificó como índice `multiEntry` compuesto (`[[dia, minInicio], ...]`), lo cual es ilegal en la especificación W3C de IndexedDB (`InvalidAccessError`). Además, `offerPrograms.getAll(pe)` y `offerDays.getAll(x)` no estaban acotados por `offerKey` (fuga entre facultades/versiones), y el store `offers` omitía `period` en su `keyPath` (riesgo de colisión entre periodos de la misma facultad).
   - **Ajuste:** `offers` pasa a `keyPath: ["faculty", "period", "versionId"]` con índice `byFacultyPeriod`. Se eliminan `offerDayStart`, `offerDays` y `offerProfessor` (filtros sobre el working set quedan en TS en memoria). `courses` conserva `offerSubject` (`["offerKey", "subjectId"]`) y, de necesitarse índice por programa, se define con `keyPath` simple `"programKeys"` (`multiEntry: true`) usando claves prefijadas `"${offerKey}::${pe}"`.

2. **Retrocompatibilidad de `WorkspaceConfig` y enlaces cortos asegurada (C2 · §4.2, §4.3, §4.5, ADR-013):**
   - **Problema detectado:** el diseño previo asumía que `pinnedProfessors` v2 guardaba `professorKey` (en código real guarda `group.professor` con acentos y mayúsculas) y trataba `subjectId` como un slug URL (en código real es texto normalizado con espacios). Además, `create_shared_workspace` en SQL rechaza cualquier `version != '2'` y §4.2 contradecía a §4.5 afirmando que C3/C4/C5 no cambiaban.
   - **Ajuste:** se alinea §4.2 con §4.5 marcando C3/C4/C5 como contratos que evolucionan; se agrega la migración SQL de `create_shared_workspace` para aceptar `version IN ('2', '3')` en F1; se congela la regla exacta actual de `subjectId` para no romper enlaces existentes; y el restaurador v2→v3 normaliza `pinnedProfessors` a `professorKey`.

3. **Eliminación de checksum circular en `CommonOffer` (C3 · §4.2, §6.3, ADR-006):**
   - **Problema detectado:** `CommonOffer` incluía un campo `checksum` definido como el SHA-256 del propio JSON canónico, lo cual es circular y frágil al re-serializar en cliente.
   - **Ajuste:** `checksum` se retira de `offer.json` y vive exclusivamente en Postgres (`offers.checksum`) y en `OfferManifest`. Se calcula y verifica como SHA-256 sobre los **bytes UTF-8 crudos** del archivo almacenado en Storage.

4. **Eliminación de tablas `COURSE`/`SESSION` en Postgres v1 y atomicidad Storage↔Postgres (C4 · §6.1, §8, ADR-014):**
   - **Problema detectado:** duplicar ~3,200 filas por versión inmutable/derivada en Postgres contradecía §2 ("KB de metadatos"), no tenía consumidores en v1 y amenazaba el límite de 500 MB de Supabase Free. Además, faltaba atomicidad entre `INSERT` en Postgres y `PUT` en Storage, así como prevención de carreras en `seq` e `is_current`.
   - **Ajuste:** Postgres v1 almacena únicamente metadatos (`faculties`, `faculty_members`, `periods`, `offers`, `audit_events`); `offer.json` en Storage es la única fuente de verdad del contenido. Se establece orden de escritura **Storage → Postgres** con borrado compensatorio si falla Postgres, reserva atómica de `seq` e índice único parcial `WHERE is_current = true`.

### Ajustes altos aplicados

5. **Modelo de Auth y RLS modernizado (A1 · §5, §8, ADR-015):**
   - Se reemplaza el campo `FACULTY.roles` (string) por tabla puente `faculty_members (faculty_id, user_id, role)` con políticas RLS usando `(select auth.uid())`.
   - Se planifica retirar `@supabase/auth-helpers-react` (deprecado en `package.json`) y estandarizar autenticación server-side en `@supabase/ssr`.

6. **Contratos N1/N2 completados y sin regresiones (A2 · §4.2, §4.4, §15.4, ADR-012):**
   - Se agregan columnas opcionales `Sábado, Aula sábado` desde `schemaVersion: "1"` para soportar múltiples facultades sin migración temprana de esquema.
   - Se adopta la columna única `Profesor` en el CSV canónico (N1) y en `CommonOffer.Course` (`professor: string`), garantizando reversibilidad 1:1 en el códec plano↔anidado (hoja del admin y exportación CSV). Los parsers de fuentes con columnas separadas (como Excel FMAT) concatenan `Nombre(s)` + `Apellidos` → `Profesor` al generar el CSV canónico.
   - `programs: string[]` y `semesters: number[]` pasan a almacenarse ya normalizados por el `Validator` server-side en `CommonOffer`, y se explicita que cursos con `sessions: []` (en línea/asíncronos) son válidos.
   - Dado que `catalog.ts` actual ya soporta celdas multi-rango, el `Validator` v1 acepta multi-rango RFC 4180 (con warning) para evitar regresión funcional; la hoja del admin muestra esas celdas en modo solo lectura hasta v2.

7. **Cumplimiento de licencia Vercel Hobby con monetización activa (A3 · §2, H1, ADR-011):**
   - Se identificó que `AdSense` ya está montado en `src/app/layout.tsx` (junto con *Buy Me a Coffee*). **Decisión confirmada:** retirar `AdSense` del código (`layout.tsx` y `AdSense.tsx`) y conservar únicamente *Buy Me a Coffee*. Se programa en la Ola 0 de [PLAN-KINNV2-MULTIFACULTY.md](./PLAN-KINNV2-MULTIFACULTY.md).

### Ajustes medios y de higiene aplicados

8. **Ciclo de vida y auditoría completados (M1 · §7, §8, ADR-002):**
   - Se explicita que la derivación crea una nueva oferta `Imported` con `parent_offer_id` desde `Imported`, `Published` o `Current`.
   - Se habilita rollback `Superseded → Current` (auditado) y descarte de borradores `Imported → Archived`.
   - Se clarifica que el servidor computa y sella el diff en `audit_events.details` al importar derivaciones de la hoja.

9. **Periodos dinámicos incluyendo Verano (M2 · §4.2, §8, §10, ADR-008):**
   - Se reemplaza la constante hardcodeada `PERIODS` por la tabla `periods (code, label, kind, starts_at, active)` en Postgres, contemplando semestres y periodos de Verano (ya presentes en `public/data/`).

10. **Resiliencia en picos y bundle de ExcelJS (M3 · §2, §5, §9, H6–H7):**
    - `GET /api/manifest` pasa de `no-cache` estricto a `Cache-Control: public, s-maxage=30, stale-while-revalidate=60`; las subidas a Storage fijan `cacheControl: "31536000"` (`immutable`); el keepalive usa `/api/cron/keepalive` autenticado con `CRON_SECRET` y `no-store`.
    - Se agrega un spike en F3 para validar `exceljs` en Web Worker bajo Next.js 15 / Turbopack con alternativa de lector browser-native ligero.

11. **Alineación con el repositorio actual y limpieza documental (M4, B1 · §4.1, §5, §14):**
    - Se corrige la descripción de C2 (`GET /api/version` devuelve `"1.6.0_DD.MM.YYYY[_version]"`).
    - Se define la migración de APIs a App Router (`src/app/api/*`), el comportamiento de `/generador` sin `?c=` y el soporte de `isDevMode` con fixture local para contribuidores sin `.env.local`.
    - Se elimina el bloque crudo de compactación de conversación en inglés que figuraba al final de `revision-diseno-kiin.md`.


---

## 2026-12-24 — Implementación completa de Kiin v2 Multi-facultad (Olas 0–5)

**Rama:** `KiinV2-multifaculty`
**Plan ejecutado:** [PLAN-KINNV2-MULTIFACULTY.md](./PLAN-KINNV2-MULTIFACULTY.md)

### Resumen de entregables completados

- **Ola 0 (Fundaciones):**
  - `AdSense` retirado de `src/app/layout.tsx` y `src/app/components/AdSense.tsx` eliminado; *Buy Me a Coffee* conservado intacto.
  - Helpers `@supabase/ssr` creados en `src/lib/supabase/{client,server,middleware}.ts`.
  - Contratos congelados en `src/lib/offers/types.ts` y `src/lib/offers/ids.ts` con tests (`ids.test.ts`).
  - Migraciones SQL idempotentes: `20261224180000_multifaculty_offers_v1.sql` (solo metadatos + RLS + RPCs atómicos + rollback + Storage `offers`) y `20261224180500_shared_workspaces_v3.sql` (v2/v3).
- **Ola 1 (Ingestión y APIs):**
  - Códec CSV RFC 4180 reversible (`csvCodec.ts`) con columna única `Profesor` y `Sábado / Aula sábado` opcionales.
  - `Validator` (`validator.ts`) validado contra el CSV real de Arquitectura `temp/CAHAD_semestres_aleatorios.csv` (523 cursos, 23 con sesiones en `Sábado`, 16 asíncronos con 0 sesiones, columnas extra `Actualizado`/`Nota` ignoradas con aviso).
  - `OfferService` (`offerService.ts`) con SHA-256 sobre bytes UTF-8 crudos, orden **Storage → Postgres** y delete compensatorio; `offerDiff.ts` y `facultyRegistry.ts`.
  - App Router Route Handlers: `/api/offers/import`, `/api/offers`, `/api/offers/[id]/{publish,set-current,archive}`, `/api/manifest` (`s-maxage=30, stale-while-revalidate=60`), `/api/faculties`, `/api/periods`.
- **Ola 2 (Parser cliente y Admin UI):**
  - Parser estático `src/lib/parsers/fmat/v3.ts` con import dinámico de `exceljs` aislado fuera de `/generador`. **Hallazgo real en Excel FMAT 2027:** las filas 329–338 contienen anotaciones al pie en `Horas a la semana` (`"8 (**)"`); el parser las normaliza a `"8"` y emite aviso, manteniendo estricto al `Validator`.
  - Middleware SSR (`src/middleware.ts`), `/admin/login`, `/admin`, `/admin/fac/[id]`, `ImportModal`, `VersionSelector`, `ValidationReport`, `OfferSheet` reversible 1:1 (celdas multi-sesión solo lectura) y `OfferDiffModal`.
- **Ola 3 (IndexedDB, Sábado y Enlaces v3):**
  - Motor `offerDb.ts` (`kiin-offers-v1`, `offers[faculty, period, versionId]`, `subjects`, `courses` con `offerSubject`) y `offerClient.ts` con verificación SHA-256 sobre bytes crudos y evicción por `(faculty, period)`.
  - Soporte dinámico de `Sábado` en `DAYS`, `generator.ts` y `ScheduleGrid.tsx` (solo muestra columna Sábado cuando hay sesiones en sábado).
  - `WorkspaceConfigV3` (`urlState.ts`, `shortLinks.ts`) con retrocompatibilidad v2 (normalización de `pinnedProfessors` a `professorKey`), `VersionBadge` y acción "Migrar a versión actual".
- **Ola 4 (Rutas multi-facultad y retiro legacy):**
  - `/generador/fac/[id]`, selector de facultades en `/generador` y redirect `/generador?c=…` → `/generador/fac/fmat?c=…`.
  - Fixtures reales en `public/fixtures/fmat-dev-offer.json` y `public/fixtures/arqui-dev-offer.json` para desarrollo local sin credenciales (`isDevMode`).
  - Retirados `src/pages/api/catalog.ts`, `src/pages/api/version.ts`, `src/app/generador/lib/catalogClient.ts` y dependencia `@supabase/auth-helpers-react`.
- **Ola 5 (Endurecimiento operativo):**
  - Cron diario `/api/cron/keepalive` autenticado con `CRON_SECRET` (`vercel.json`, `.env.example`, `route.test.ts`).
  - Script de respaldo manual `scripts/export-backup.mjs` y documentación actualizada en `CONTRIBUTING.md`.
