# Plan de implementación — Kiin v2 (Multi-facultad · Incremento v1)

**Fecha:** 2026-12-24
**Especificación base:** [DESIGN.md](./DESIGN.md) · **Registro de decisiones:** [LOGBOOK.md](./LOGBOOK.md)
**Modo de ejecución objetivo:** Orquestación multi-agente en **Antigravity** (olas secuenciales con agentes paralelos, propiedad estricta de archivos y gates de verificación automáticos entre olas).

---

## 1. Estrategia de orquestación en Antigravity

Para ejecutar este rediseño con múltiples agentes sin pisarse archivos ni romper el build, el trabajo se organiza en **6 olas (Ola 0 → Ola 5)**.

### Reglas del orquestador

1. **Contratos congelados primero:** la **Ola 0** define los tipos compartidos (`src/lib/offers/types.ts`), las reglas de ids congeladas (`src/lib/offers/ids.ts`), las migraciones SQL y la limpieza inicial (retiro de `AdSense` + migración a `@supabase/ssr`). Ningún agente de olas posteriores modifica estos contratos sin volver al orquestador.
2. **Propiedad exclusiva de archivos (File Ownership):** dentro de una misma ola, dos agentes paralelos **nunca editan el mismo archivo**. Cada agente declara:
   - **Escribe:** rutas exactas bajo su propiedad.
   - **Solo lectura:** contratos y código existente que puede consultar.
   - **Prohibido tocar:** archivos fuera de su ámbito.
3. **Aislamiento de ejecución:** los agentes autores que corren en paralelo dentro de una misma ola trabajan con límites de archivos disjuntos (o en workspaces aislados `share`/`branch` que el orquestador integra antes del gate). Los agentes verificadores corren siempre en modo lectura (`inherit`).
4. **Gates obligatorios entre olas:** el orquestador **no dispara la Ola N+1** hasta que el **Agente Verificador** confirme en verde:
   - `npx tsc --noEmit`
   - `npm test` (unit + fixtures)
   - `npm run lint`
   - `npm run build` (en Olas 0, 2, 3, 4 y 5)
5. **Modelo de delegación sugerido:**
   - **Orquestador:** coordina olas, integra resultados, resuelve bloqueos y ejecuta gates.
   - **Agentes Autores (paralelos por ola):** implementan su track con tests unitarios incluidos.
   - **Agente Verificador / QA:** revisa diffs contra [DESIGN.md](./DESIGN.md) (ADRs), ejecuta la suite completa y reporta desviaciones.

### Mapa de dependencias entre olas

```mermaid
flowchart TB
  subgraph W0["Ola 0 · Fundaciones y contratos (secuencial / 3 tracks)"]
    T0A["0A · Higiene Hobby<br/>Retirar AdSense (dejar Buy Me a Coffee)<br/>Migrar a @supabase/ssr"]
    T0B["0B · Contratos TypeScript<br/>CommonOffer · Manifest · CSV · IDs congelados"]
    T0C["0C · Esquema Supabase SQL<br/>faculties · faculty_members · periods<br/>offers · audit_events · RLS · RPCs · v3"]
  end

  G0{{"Gate 0 · tsc + jest + lint + build"}}

  subgraph W1["Ola 1 · Núcleo de ingestión y APIs (3 tracks paralelos)"]
    T1A["1A · Codec CSV RFC 4180 + Validator<br/>columna Profesor · Sábado · multi-rango<br/>tests vs 13 xlsx históricos"]
    T1B["1B · OfferService + Storage/PG<br/>Storage → Postgres · SHA-256 bytes<br/>cleanup compensatorio"]
    T1C["1C · App Router APIs<br/>import · manifest · publish<br/>setCurrent · rollback · archive"]
  end

  G1{{"Gate 1 · E2E import + manifest + tests"}}

  subgraph W2["Ola 2 · Parsers cliente y Admin UI (3 tracks paralelos)"]
    T2A["2A · Spike ExcelJS/Turbopack<br/>+ Parser estático FMAT v3<br/>Web Worker + fixtures Jest"]
    T2B["2B · Auth & Rutas Admin<br/>/admin/fac/[id] · login SSR<br/>selector de versiones · publish/rollback"]
    T2C["2C · Hoja tipo Excel + Diff<br/>proyección reversible 1:1<br/>edición derivada + audit log"]
  end

  G2{{"Gate 2 · Flujo admin completo + build"}}

  subgraph W3["Ola 3 · IndexedDB y Generador multi-facultad (3 tracks paralelos)"]
    T3A["3A · Motor IndexedDB + cacheFill<br/>offers[fac,period,ver] · subjects · courses<br/>SHA-256 bytes + evicción"]
    T3B["3B · Frontera generator.ts + Sábado<br/>CourseRow / SubjectRow<br/>regresión combinatoria 100%"]
    T3C["3C · Enlaces v3 + useWorkspace<br/>retrocompat v2 · pinnedProfessors<br/>badge histórica + migrar a current"]
  end

  G3{{"Gate 3 · Regresión generador + enlaces v2/v3"}}

  subgraph W4["Ola 4 · Rutas multi-facultad, isDevMode y retiro legacy (2 tracks paralelos)"]
    T4A["4A · Rutas /generador/fac/[id]<br/>redirect /generador?c= · selector facultades<br/>fixture local isDevMode"]
    T4B["4B · Limpieza legacy<br/>retirar src/pages/api/catalog.ts y version.ts<br/>limpiar @supabase/auth-helpers-react"]
  end

  G4{{"Gate 4 · Build producción + smoke tests"}}

  subgraph W5["Ola 5 · Endurecimiento operativo (2 tracks paralelos)"]
    T5A["5A · Keepalive Cron + vercel.json<br/>/api/cron/keepalive con CRON_SECRET<br/>headers Cache-Control verificados"]
    T5B["5B · Auditoría final + Runbook<br/>script de respaldo · checklist RLS/cuotas<br/>verificación cero AdSense"]
  end

  W0 --> G0 --> W1 --> G1 --> W2 --> G2 --> W3 --> G3 --> W4 --> G4 --> W5
```

---

## 2. Detalle por Ola y Briefs de Agentes

---

### Ola 0 — Fundaciones, contratos congelados e higiene Hobby

**Objetivo:** dejar listos los contratos TypeScript, el esquema SQL en Supabase, el retiro de `AdSense` y la base de autenticación `@supabase/ssr` para desbloquear el paralelismo total desde la Ola 1.

#### Track 0A — Retiro de AdSense y base `@supabase/ssr` (`Platform Hygiene Engineer`)
- **Alcance:**
  1. Eliminar `<AdSense ... />` de `src/app/layout.tsx` y borrar `src/app/components/AdSense.tsx`. Verificar que el botón de *Buy Me a Coffee* permanezca intacto.
  2. Crear helpers SSR de Supabase (`src/lib/supabase/server.ts`, `src/lib/supabase/client.ts`, `src/lib/supabase/middleware.ts`) usando `@supabase/ssr` y preparar la migración de `src/app/components/SupabaseProvider.tsx` (sin romper `isDevMode` en `src/utils/supabaseClient.ts`).
- **Propiedad de archivos (Escribe):**
  - `src/app/layout.tsx`
  - `src/app/components/AdSense.tsx` (eliminar)
  - `src/lib/supabase/*`
  - `src/app/components/SupabaseProvider.tsx`
- **Solo lectura:** `src/utils/supabaseClient.ts`, `package.json`.
- **Criterio de Done:** `grep -ri "adsense" src/` devuelve 0 resultados; *Buy Me a Coffee* intacto; `npx tsc --noEmit` y `npm run build` en verde.

#### Track 0B — Contratos canónicos y reglas de IDs congeladas (`Domain Contracts Engineer`)
- **Alcance:**
  1. Definir tipos canónicos en `src/lib/offers/types.ts`: `CanonicalDay` (incluye `"Sábado"`), `CommonOffer` (sin `checksum`), `Course` (`professor` único, `programs: string[]`, `semesters: number[]`, `sessions: Session[]`), `OfferManifest`, `OfferProvenance`, `CourseRow`, `SubjectRow`, `WorkspaceConfigV3`.
  2. Congelar en `src/lib/offers/ids.ts` las funciones exactas de `subjectId` (compatible con `catalog.ts` actual: normalizado con espacios), `professorKey` y `courseId` determinístico, acompañadas de **fixtures Jest** (`src/lib/offers/ids.test.ts`) verificados contra la salida actual de `catalog.ts`.
- **Propiedad de archivos (Escribe):**
  - `src/lib/offers/types.ts`
  - `src/lib/offers/ids.ts`
  - `src/lib/offers/ids.test.ts`
- **Solo lectura:** `src/lib/catalog/types.ts`, `src/lib/catalog/catalog.ts`, `docs/DESIGN.md`.
- **Criterio de Done:** todos los tests de congelamiento de IDs pasan; 0 dependencias de React/DOM/Node `fs`.

#### Track 0C — Migraciones SQL de Supabase (`Supabase DB Architect`)
- **Alcance:**
  1. Nueva migración `supabase/migrations/<timestamp>_multifaculty_offers_v1.sql`:
     - Tablas: `faculties`, `faculty_members` (FK a `auth.users` y `faculties`), `periods` (incluyendo `kind: 'semester' | 'summer'`), `offers` (sin `COURSE`/`SESSION`), `audit_events`.
     - Constraints e índices: `UNIQUE (faculty_id, period_code, seq)`, `UNIQUE (faculty_id, period_code, version_id)`, índice único parcial `WHERE is_current = true`, `offers_manifest_idx`, índices en FKs.
     - RLS completo en todas las tablas usando `(select auth.uid())`.
     - RPCs transaccionales: `reserve_offer_seq`, `publish_offer`, `set_current_offer` (soporta rollback desde `superseded`), `archive_offer`.
     - Configuración de bucket Storage `offers` (público en lectura, escritura restringida a servicio/miembros).
     - Seed inicial de `fmat` y periodos activos (incluyendo ejemplo de Verano).
  2. Nueva migración `supabase/migrations/<timestamp>_shared_workspaces_v3.sql`:
     - Actualizar `public.create_shared_workspace` para aceptar `version IN ('2', '3')`, validando `faculty`, `period` y `offerVersion` en v3.
- **Propiedad de archivos (Escribe):**
  - `supabase/migrations/*` (nuevos archivos)
- **Solo lectura:** `supabase/migrations/20261203213000_shared_workspaces.sql`, `docs/DESIGN.md`.
- **Criterio de Done:** SQL válido, idempotente, sin errores de sintaxis y verificado contra las reglas de `supabase-postgres-best-practices` (RLS con `(select auth.uid())`, `set search_path = ''` en `SECURITY DEFINER`, índices en FKs).

#### Gate 0 (`QA Verifier`)
- Ejecutar `npx tsc --noEmit`, `npm test`, `npm run lint`, `npm run build`.
- Confirmar ausencia total de `AdSense` y presencia de *Buy Me a Coffee*.

---

### Ola 1 — Núcleo de ingestión, Validator y App Router APIs

**Dependencia:** Gate 0 en verde.
**Paralelismo:** 1A y 1B corren en paralelo; 1C puede iniciar en paralelo usando las firmas de 0B e integrarse con 1A/1B al cierre de la ola.

#### Track 1A — Códec CSV RFC 4180 reversible + `Validator` (`Ingestion Core Engineer`)
- **Alcance:**
  1. Implementar parser/serializador CSV RFC 4180 (soporte de comillas y `\n` internos) con columna única `Profesor` y `Sábado / Aula sábado` opcionales.
  2. Implementar `Validator` (`schemaVersion: "1"`):
     - Errores bloqueantes por `{ row, column, message }` (para HTTP 422).
     - Warnings no bloqueantes (`provenance.warnings`), incluyendo celdas multi-rango RFC 4180 y discrepancia en `weeklyHours`.
     - Normalización de `programs[]`, `semesters[]`, `sessions[]` (permitiendo `[]` en cursos asíncronos) y `pes[]`.
  3. Implementar conversor inverso `CommonOffer → CSV canónico` (reversibilidad 1:1 probada con test round-trip `CSV → CommonOffer → CSV`).
  4. Suite de regresión contra los 13 `.xlsx` históricos de `public/data/` (verificando que todos validan sin regresiones frente a `catalog.ts`).
- **Propiedad de archivos (Escribe):**
  - `src/lib/offers/csvCodec.ts`
  - `src/lib/offers/validator.ts`
  - `src/lib/offers/validator.test.ts`
  - `src/lib/offers/csvCodec.test.ts`
- **Solo lectura:** `src/lib/offers/types.ts`, `src/lib/offers/ids.ts`, `src/lib/catalog/catalog.ts`, `public/data/*`.
- **Criterio de Done:** 100 % de tests unitarios y round-trip en verde; reporte explícito de los 13 `.xlsx` históricos.

#### Track 1B — `OfferService`, `FacultyRegistry` y persistencia Storage→Postgres (`Backend Domain Engineer`)
- **Alcance:**
  1. `FacultyRegistry`: consulta `faculties`/`periods` en Postgres y resuelve parser estático si existe.
  2. `OfferService`:
     - `importOffer`: serializa `CommonOffer` a UTF-8 canónico → calcula SHA-256 sobre los bytes crudos → reserva `seq` → sube a Storage con `cacheControl: "31536000"` → inserta en Postgres + `audit_events` (con `DELETE` compensatorio en Storage si Postgres falla).
     - `computeOfferDiff`: diff entre snapshot padre e hijo para `audit_events.details`.
     - `getManifest`, `publishOffer`, `setCurrentOffer` (incluye rollback), `archiveOffer`.
- **Propiedad de archivos (Escribe):**
  - `src/lib/offers/facultyRegistry.ts`
  - `src/lib/offers/offerService.ts`
  - `src/lib/offers/offerDiff.ts`
  - `src/lib/offers/offerService.test.ts`
- **Solo lectura:** `src/lib/offers/types.ts`, `src/lib/supabase/*`.
- **Criterio de Done:** tests con mocks de Storage/Postgres cubriendo camino feliz, fallo de Storage, fallo de Postgres con cleanup compensatorio y diff de derivación.

#### Track 1C — App Router Route Handlers (`API Engineer`)
- **Alcance:**
  1. `POST /api/offers/import` (`src/app/api/offers/import/route.ts`): auth SSR, guarda 2 MB (`413`), invoca `Validator` (`422` con reporte) y `OfferService` (`201`).
  2. `GET /api/manifest` (`src/app/api/manifest/route.ts`): lee `OfferManifest` por `faculty` y `period`, responde con `Cache-Control: public, s-maxage=30, stale-while-revalidate=60` (soporta fallback `isDevMode`).
  3. `POST /api/offers/[id]/publish`, `POST /api/offers/[id]/set-current`, `POST /api/offers/[id]/archive`: auth SSR + verificación de rol en `faculty_members`.
  4. `GET /api/faculties` y `GET /api/periods`: catálogo público ligero para selectores.
- **Propiedad de archivos (Escribe):**
  - `src/app/api/offers/**`
  - `src/app/api/manifest/route.ts`
  - `src/app/api/faculties/route.ts`
  - `src/app/api/periods/route.ts`
- **Solo lectura:** `src/lib/offers/*`, `src/lib/supabase/*`.
- **Criterio de Done:** tests de handlers (401/403/413/422/201 y headers `Cache-Control`).

#### Gate 1 (`QA Verifier`)
- `npx tsc --noEmit`, `npm test`, `npm run lint`.
- Verificar que ningún handler expone `service_role` al cliente ni omite validación de rol.

---

### Ola 2 — Parsers estáticos cliente y Admin UI (`/admin/fac/[id]`)

**Dependencia:** Gate 1 en verde.
**Paralelismo:** 2A, 2B y 2C corren en paralelo con propiedad disjunta de archivos.

#### Track 2A — Spike ExcelJS/Turbopack + Parser estático FMAT v3 (`Parser Engineer`)
- **Alcance:**
  1. **Spike inicial:** probar `exceljs` en Web Worker bajo `next dev --turbopack` y `next build`. Si hay problemas de polyfills/bundle >1.5 MB, evaluar e integrar lector browser-native ligero (documentando la decisión en `docs/LOGBOOK.md`).
  2. Crear `src/lib/parsers/registry.ts` y `src/lib/parsers/fmat/v3.ts` (concatena `Nombre(s)` + `Apellidos` → columna única `Profesor`, emite CSV canónico RFC 4180 + warnings).
  3. Crear fixtures Jest en `src/lib/parsers/__fixtures__/` basados en `public/data/`.
- **Propiedad de archivos (Escribe):**
  - `src/lib/parsers/**`
- **Solo lectura:** `src/lib/catalog/catalog.ts`, `src/lib/offers/csvCodec.ts`, `public/data/*`.
- **Criterio de Done:** parser FMAT produce CSV que pasa `Validator` con 0 errores y reproduce los datos del `catalog.ts` actual; `npm run build` exitoso sin polyfills rotos.

#### Track 2B — Auth Admin y Consola `/admin/fac/[id]` (`Admin Platform Engineer`)
- **Alcance:**
  1. Login / logout admin con `@supabase/ssr` (`/admin/login`) y protección de rutas `/admin/**`.
  2. Página `/admin/fac/[id]`: selector de periodo (`periods`), selector de versiones con estado (`imported`, `published`, `current`, `superseded`, `archived`), importador drag-and-drop (CSV universal + Excel con preview si la facultad tiene parser en `PARSERS`, tope 2 MB CSV / 15 MB XLSX).
  3. Acciones de ciclo de vida con confirmación: Publicar, Marcar como actual, Rollback desde `superseded`, Archivar borrador, y descarga/exportación de CSV canónico.
- **Propiedad de archivos (Escribe):**
  - `src/app/admin/login/**`
  - `src/app/admin/page.tsx`
  - `src/app/admin/fac/[id]/page.tsx`
  - `src/app/admin/components/ImportModal.tsx`
  - `src/app/admin/components/VersionSelector.tsx`
  - `src/app/admin/components/ValidationReport.tsx`
- **Solo lectura:** `src/lib/parsers/registry.ts`, `src/lib/offers/types.ts`, `src/lib/supabase/*`.
- **Criterio de Done:** flujo completo de importación, reporte de errores 422 y transiciones de estado funcionando contra la API.

#### Track 2C — Hoja tipo Excel reversible y visor de Diff/Auditoría (`Admin Sheet Engineer`)
- **Alcance:**
  1. Componente de hoja editable (`OfferSheet.tsx`): proyecta `CommonOffer.courses` a tabla con `Profesor` único y `Lunes / Aula lunes … Sábado / Aula sábado`.
  2. Abre en modo lectura por defecto; activar "Editar" crea un borrador local en estado React; celdas multi-sesión (si existen) se muestran en solo lectura con badge "Multi-sesión".
  3. Al guardar, convierte a CSV canónico con `csvCodec` y envía a `POST /api/offers/import` con `parentOffer` y lista informativa de cambios.
  4. Visor de diff (`OfferDiffModal.tsx`) mostrando cambios entre versiones y `audit_events`.
- **Propiedad de archivos (Escribe):**
  - `src/app/admin/components/OfferSheet.tsx`
  - `src/app/admin/components/OfferDiffModal.tsx`
  - `src/app/admin/hooks/useOfferSheet.ts`
- **Solo lectura:** `src/lib/offers/csvCodec.ts`, `src/lib/offers/offerDiff.ts`, `src/lib/offers/types.ts`.
- **Criterio de Done:** edición de una celda genera versión derivada `v_n+1` sin alterar `v_n`; diff visible y tests unitarios del hook en verde.

#### Gate 2 (`QA Verifier`)
- `npx tsc --noEmit`, `npm test`, `npm run lint`, `npm run build`.
- Verificar que el bundle de `/generador` **no** incluye `exceljs` ni parsers de `/admin`.

---

### Ola 3 — IndexedDB, frontera del generador y enlaces cortos v3

**Dependencia:** Gate 2 en verde (o desde Gate 1 si se desea adelantar en paralelo con Ola 2).
**Paralelismo:** 3A y 3B corren en paralelo; 3C integra ambos sobre `useWorkspace`.

#### Track 3A — Motor IndexedDB y `cacheFill` (`Client Storage Engineer`)
- **Alcance:**
  1. Implementar `src/app/generador/lib/offerDb.ts` conforme a W3C IDB:
     - `offers`: `keyPath: ["faculty", "period", "versionId"]`, índice `byFacultyPeriod`.
     - `subjects`: `keyPath: ["offerKey", "subjectId"]`, índice `byOffer`.
     - `courses`: `keyPath: ["offerKey", "courseId"]`, índice `offerSubject`.
  2. Implementar `src/app/generador/lib/offerClient.ts`: consulta `/api/manifest`, descarga `ArrayBuffer` desde Storage, verifica SHA-256 sobre bytes crudos (con manejo de fallback en dev HTTP sin Secure Context), ejecuta `cacheFill` en una sola transacción `readwrite` y evicta versiones antiguas del mismo `(faculty, period)`.
- **Propiedad de archivos (Escribe):**
  - `src/app/generador/lib/offerDb.ts`
  - `src/app/generador/lib/offerClient.ts`
  - `src/app/generador/lib/offerDb.test.ts`
- **Solo lectura:** `src/lib/offers/types.ts`, `src/lib/offers/ids.ts`.
- **Criterio de Done:** tests con `fake-indexeddb` validando cache hit, cache miss, verificación de checksum corrupto (rechazo), evicción por `(faculty, period)` y cero fugas entre facultades.

#### Track 3B — Frontera de `generator.ts` y soporte opcional de Sábado (`Combinatorics Engineer`)
- **Alcance:**
  1. Adaptar `src/app/generador/lib/generator.ts`, `subjects.ts`, `ics.ts`, `pdf/scheduleLayout.ts` y `ScheduleGrid.tsx` para consumir `CourseRow` / `SubjectRow` (`sessions[]` en lugar de `slots[]`, sin `Catalog` en runtime).
  2. Extender `DAYS` a `CanonicalDay` (`Sábado` opcional: el grid solo muestra columna Sábado si existe al menos una sesión en sábado en la oferta/horario activo).
  3. Mantener algoritmo de backtracking intacto y verificar 100 % de igualdad en `generator.test.ts`, `generationFilters.test.ts`, `ics.test.ts` y `scheduleLayout.test.ts`.
- **Propiedad de archivos (Escribe):**
  - `src/app/generador/lib/generator.ts`
  - `src/app/generador/lib/generator.test.ts`
  - `src/app/generador/lib/subjects.ts`
  - `src/app/generador/lib/subjects.test.ts`
  - `src/app/generador/lib/ics.ts`
  - `src/app/generador/lib/pdf/scheduleLayout.ts`
  - `src/app/generador/components/ScheduleGrid.tsx`
- **Solo lectura:** `src/lib/offers/types.ts`.
- **Criterio de Done:** toda la suite combinatoria y de exportación pasa sin regresiones.

#### Track 3C — `WorkspaceConfig` v3, retrocompatibilidad v2 y `useWorkspace` (`Workspace State Engineer`)
- **Alcance:**
  1. Actualizar `urlState.ts` y `shortLinks.ts` para `WorkspaceConfigV3` (`faculty`, `period`, `offerVersion`, `pinnedProfessors` con `professorKey`) y namespace `kiin-workspace-v3:${faculty}` en `localStorage` (con migración de lectura desde `kiin-workspace-v2` para `fmat`).
  2. Resolver payloads v2 legacy hacia `fmat` + `current`, normalizando `pinnedProfessors` de nombre visible → `professorKey`.
  3. Refactorizar `useWorkspace.ts` para operar contra `offerClient` + IDB (`offerSubject` async con cancelación en selección de materias).
  4. Agregar UI de versión histórica: badge de versión base no-current + botón **Migrar a versión actual** con reporte explícito de materias/profesores descartados.
- **Propiedad de archivos (Escribe):**
  - `src/app/generador/lib/urlState.ts`
  - `src/app/generador/lib/urlState.test.ts`
  - `src/app/generador/lib/shortLinks.ts`
  - `src/app/generador/lib/shortLinks.test.ts`
  - `src/app/generador/hooks/useWorkspace.ts`
  - `src/app/generador/components/SharedPreviewBanner.tsx`
  - `src/app/generador/components/VersionBadge.tsx`
- **Solo lectura:** `src/app/generador/lib/offerClient.ts`, `src/app/generador/lib/offerDb.ts`, `src/app/generador/lib/generator.ts`.
- **Criterio de Done:** enlaces v2 reales restauran materias y profesores fijados sin pérdida; enlaces v3 abren su versión exacta; "Migrar a current" reporta diferencias claramente.

#### Gate 3 (`QA Verifier`)
- `npx tsc --noEmit`, `npm test`, `npm run lint`, `npm run build`.
- Verificación manual/automatizada de compatibilidad v2 → v3 y caché IDB.

---

### Ola 4 — Rutas multi-facultad, modo dev local y retiro legacy

**Dependencia:** Gate 3 en verde.
**Paralelismo:** 4A y 4B corren en paralelo.

#### Track 4A — Rutas `/generador/fac/[id]` y `isDevMode` (`Routing & DX Engineer`)
- **Alcance:**
  1. Crear `src/app/generador/fac/[id]/page.tsx` montando `Workspace` parametrizado por `facultyId`.
  2. Actualizar `src/app/generador/page.tsx`: si viene `?c=...`, redirigir a `/generador/fac/fmat?c=...`; si no viene `?c=`, mostrar selector de facultades (o redirigir a la última facultad visitada).
  3. Crear fixture local `public/fixtures/fmat-dev-offer.json` (generado desde un `.xlsx` real) para que `isDevMode` (sin `.env.local`) permita desarrollar `/generador/fac/fmat` sin credenciales de Supabase.
- **Propiedad de archivos (Escribe):**
  - `src/app/generador/fac/[id]/page.tsx`
  - `src/app/generador/page.tsx`
  - `src/app/generador/Workspace.tsx`
  - `public/fixtures/fmat-dev-offer.json`
- **Solo lectura:** `src/app/generador/hooks/useWorkspace.ts`, `src/utils/supabaseClient.ts`.
- **Criterio de Done:** `/generador?c=abc1234` redirige correctamente; `npm run dev` sin `.env.local` levanta `/generador/fac/fmat` funcional.

#### Track 4B — Retiro de código y dependencias legacy (`Cleanup Engineer`)
- **Alcance:**
  1. Retirar `src/pages/api/catalog.ts`, `src/pages/api/version.ts` y `src/app/generador/lib/catalogClient.ts`.
  2. Retirar `@supabase/auth-helpers-react` de `package.json` y referencias residuales.
  3. Verificar que no queden imports rotos de `src/lib/catalog/catalog.ts` en producción (conservar solo si algún test de regresión lo requiere temporalmente, o moverlo a fixtures).
- **Propiedad de archivos (Escribe):**
  - `src/pages/api/catalog.ts` (eliminar)
  - `src/pages/api/version.ts` (eliminar)
  - `src/app/generador/lib/catalogClient.ts` (eliminar)
  - `package.json`
- **Solo lectura:** todo el repositorio (para auditoría de imports).
- **Criterio de Done:** `npm run build` y `npm test` en verde sin dependencias legacy.

#### Gate 4 (`QA Verifier`)
- `npx tsc --noEmit`, `npm test`, `npm run lint`, `npm run build`.
- Smoke test de `/generador`, `/generador/fac/fmat`, `/generador?c=...` y `/admin/fac/fmat`.

---

### Ola 5 — Endurecimiento operativo y salida a producción

**Dependencia:** Gate 4 en verde.
**Paralelismo:** 5A y 5B corren en paralelo.

#### Track 5A — Keepalive Cron y configuración Vercel (`Infra & Ops Engineer`)
- **Alcance:**
  1. Crear `src/app/api/cron/keepalive/route.ts`: valida `Authorization: Bearer ${process.env.CRON_SECRET}`, consulta Postgres con `no-store` y devuelve `{ ok: true, timestamp }`.
  2. Configurar `vercel.json` con cron diario (`0 12 * * *`).
  3. Actualizar `.env.example` con las variables nuevas (`CRON_SECRET`, `SUPABASE_SERVICE_ROLE_KEY` si aplica, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).
- **Propiedad de archivos (Escribe):**
  - `src/app/api/cron/keepalive/route.ts`
  - `vercel.json`
  - `.env.example`
- **Criterio de Done:** test unitario de `keepalive` (401 sin token, 200 con token válido); `vercel.json` válido.

#### Track 5B — Script de respaldo, documentación operativa y auditoría final (`Release & Security Verifier`)
- **Alcance:**
  1. Crear script documentado `scripts/export-backup.ts` (o `.mjs`) para exportar metadatos de Postgres y manifiestos/versiones activas como respaldo manual en Supabase Free.
  2. Actualizar `CONTRIBUTING.md` con instrucciones de desarrollo local (`isDevMode` y Supabase CLI local) y flujo para agregar una nueva facultad / subir `parsingVersion`.
  3. Ejecutar auditoría final de seguridad y cumplimiento:
     - Confirmar 0 referencias a `AdSense` y presencia de *Buy Me a Coffee*.
     - Confirmar RLS activo en todas las tablas nuevas.
     - Confirmar `Cache-Control` en `/api/manifest` (`s-maxage=30, stale-while-revalidate=60`) y `cacheControl: "31536000"` en subidas a Storage.
- **Propiedad de archivos (Escribe):**
  - `scripts/export-backup.mjs`
  - `CONTRIBUTING.md`
  - `docs/LOGBOOK.md` (entrada de cierre de v1)
- **Criterio de Done:** checklist de lanzamiento 100 % en verde; `npm test && npm run lint && npm run build` limpio.

---

## 3. Plantilla de invocación para el Orquestador de Antigravity

Cuando se decida iniciar la implementación, el orquestador puede ejecutar cada ola con el siguiente patrón:

1. **Antes de lanzar una ola:** leer `docs/DESIGN.md` y confirmar que el Gate anterior esté en verde.
2. **Al lanzar los tracks paralelos de la ola:** asignar a cada subagente su **Track ID**, su lista exacta de **archivos permitidos**, las referencias a `docs/DESIGN.md` (secciones y ADRs aplicables) y el **criterio de Done**.
3. **Al terminar los tracks:** lanzar un subagente **Verificador** (solo lectura) que ejecute `npx tsc --noEmit`, `npm test`, `npm run lint` y `npm run build`, y audite que los cambios respetan los ADRs y no tocan archivos fuera de alcance.
4. **Si el gate falla:** reenviar únicamente al subagente dueño del archivo afectado (reutilizando su conversación si sigue activo) con el error exacto, y volver a correr el gate antes de avanzar a la siguiente ola.
5. **Al cerrar cada ola:** registrar cualquier ajuste técnico relevante en [LOGBOOK.md](./LOGBOOK.md) y hacer commit atómico por ola (`feat(ola-N): ...`).

---

## 4. Checklist maestro de aceptación (Definition of Done de Kiin v2 / Incremento v1)

- [ ] `AdSense` retirado completamente del código; *Buy Me a Coffee* conservado y funcional.
- [ ] CSV canónico (`schemaVersion: "1"`) con columna única `Profesor` y `Sábado` opcional validado server-side; los 13 `.xlsx` históricos de `public/data/` pasan sin regresiones.
- [ ] Postgres v1 almacena únicamente metadatos (`faculties`, `faculty_members`, `periods`, `offers`, `audit_events`) con RLS y escritura atómica Storage → Postgres.
- [ ] `offer.json` inmutable servido desde Supabase Storage Smart CDN (`cacheControl: "31536000"`), sin `checksum` circular y verificado por SHA-256 sobre bytes UTF-8 crudos.
- [ ] IndexedDB conforme a W3C (`offers[faculty, period, versionId]`, `subjects`, `courses`) sin `Catalog` en runtime.
- [ ] Enlaces cortos v3 anclados a `(faculty, period, offerVersion)` con retrocompatibilidad 100 % para enlaces v2 (incluyendo `subjectId` y `pinnedProfessors`) y botón "Migrar a versión actual".
- [ ] Admin `/admin/fac/[id]` operativo con `@supabase/ssr`, parser FMAT en Web Worker, hoja reversible 1:1, derivación con `audit_events` y rollback `Superseded → Current`.
- [ ] Cron diario `/api/cron/keepalive` con `CRON_SECRET` y modo local `isDevMode` funcional sin credenciales.
