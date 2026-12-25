# Diseño de arquitectura — Kiin multi-facultad · Incremento v1

**Fecha:** 2026-12-24 (revisa y reemplaza [revision-diseno-kiin.md](./revision-diseno-kiin.md) del 2026-12-21 tras auditoría técnica)
**Alcance:** Rediseño multi-facultad de Kiin acotado a un primer incremento construible sobre infraestructura gratuita (Vercel Hobby + Supabase Free), con parsers estáticos compilados en la app e importación de CSV canónico como ruta única de ingestión.
**Historial de cambios:** ver [LOGBOOK.md](./LOGBOOK.md).
**Fuera de alcance de v1 (diferido):** almacenamiento de archivos crudos (`raw`), pipeline IA/OCR para PDF/PNG, quarantine, entorno de ejecución exclusivo de parsers, UI de administración de parsers.

---

## 1. Resumen ejecutivo

El rediseño conserva las decisiones estructurales clave —contrato canónico único, versiones de oferta inmutables con derivación, caché cliente invalidada por manifiesto— y las aterriza a las restricciones reales de la infraestructura gratuita, a la compatibilidad con el repositorio actual y a un alcance mínimo operable:

1. **Ingestión única por CSV canónico.** Toda oferta entra al sistema como CSV canónico (`schemaVersion: "1"`) validado por el servidor. Quien produce ese CSV queda fuera de la infraestructura crítica: hoy lo produce (a) un **parser estático** compilado en la app para facultades con fuente estructurada (Excel FMAT), ejecutado en el navegador del admin, o (b) un humano/IA fuera del sistema para facultades con fuentes no estructuradas (PDF/PNG de Arquitectura), que simplemente **importan el CSV**.
2. **Parsers como código, no como servicio.** `parsingVersion` se incrementa con cambio de código + recompilación + deploy. No hay runtime dedicado, sandbox ni registro dinámico: hay módulos TypeScript estáticos con fixtures de Jest.
3. **Un solo `OfferService` + registro de facultades.** Lo que varía por facultad es *dato* (`faculties` + `faculty_members` en Postgres) y *una función pura* (su parser estático), no comportamiento de servicio.
4. **Una sola fuente de verdad por rol de almacenamiento.** Postgres guarda únicamente metadatos, catálogo de facultades/periodos, membresías y auditoría (KB/pocos MB); el contenido completo de cursos y sesiones vive exclusivamente en `offer.json` inmutable en Supabase Storage servido por Smart CDN.
5. **Infraestructura gratuita como restricción de primer orden:** los límites de Vercel Hobby y Supabase Free determinan dónde corre el parseo (cliente), dónde se sirven los payloads (Storage público con `immutable`), el cacheo corto del manifiesto, el keepalive diario y el cumplimiento de la licencia no comercial.

---

## 2. Infraestructura: restricciones y consecuencias de diseño

Límites verificados (diciembre 2026) de los planes gratuitos:

| Recurso | Vercel Hobby | Consecuencia de diseño |
|---|---|---|
| Duración máx. de función | 300 s (Fluid compute) | Suficiente para validar CSV y escribir en Storage/Postgres; el parseo Excel vive en el cliente admin |
| Memoria de función | 2 GB / 1 vCPU fija | Evitar parseo Excel server-side; en el navegador del admin corre en Web Worker |
| Cuerpo de request/response | 4.5 MB (opt-in de 20 MiB requiere Pro) | Tope práctico de importación: ~2 MB de CSV con error amigable + guarda `413` en servidor; un CSV canónico real pesa 100–600 KB |
| Transferencia | 100 GB Fast Data Transfer + **10 GB Fast Origin Transfer** al mes | Payloads **nunca se proxean por funciones**, se sirven desde Storage público; el manifiesto (≈300 B) va por Route Handler con `s-maxage=30, stale-while-revalidate=60` |
| Invocaciones de función | 1 M/mes | Manifiesto cacheado 30 s en edge + imports admin: holgado incluso en picos de inscripción |
| Cron jobs | Hasta 100 por proyecto, **máx. 1 vez al día** | **Keepalive diario** autenticado con `CRON_SECRET` golpeando Postgres con `no-store` |
| Builds/deploy | 45 min, 1 build concurrente, 100 deploys/día | El flujo "cambio de parser → recompilar → deploy" encaja sin fricción |
| Licencia | **Uso no comercial** | **Decisión confirmada (2026-12-24):** retirar `AdSense` de [layout.tsx](../src/app/layout.tsx) y eliminar [AdSense.tsx](../src/app/components/AdSense.tsx), dejando únicamente el botón voluntario de *Buy Me a Coffee* mientras se opere en Hobby |

| Recurso | Supabase Free | Consecuencia de diseño |
|---|---|---|
| Base de datos | 500 MB por proyecto (disco fijo 2 GB, read-only al 95 %) | Postgres guarda **solo metadatos** (`faculties`, `faculty_members`, `periods`, `offers`, `audit_events`), sin duplicar `COURSE`/`SESSION`: consumo en KB–pocos MB |
| Conexiones Postgres | Pool limitado en Free | Las API routes consultan vía Supabase Data API (HTTP/PostgREST) o Supavisor (transaction pooler), evitando agotamiento en picos |
| Storage | 1 GB, subida máx. 50 MB por archivo | Ofertas inmutables de ~400 KB × cientos de versiones = decenas de MB; subir con `cacheControl: "31536000"` (`immutable`) |
| Egress | 5 GB sin caché + **5 GB con caché** (Smart CDN) al mes | Rutas inmutables + `max-age=31536000, immutable` maximizan hits de CDN; IndexedDB reduce descargas a ~1 por versión por cliente |
| Pausa por inactividad | Pausa tras ~1 semana sin actividad | Cron diario en Vercel (`/api/cron/keepalive`) con lectura ligera directa a Postgres (`no-store`) |
| Backups | Ninguno (sin PITR) | Versiones inmutables en Storage + CSV/fixtures en repo + script documentado de respaldo |
| Edge Functions | 500 k invocaciones | No se usan en v1; bastan App Router Route Handlers en Vercel |
| MAU Auth | 50 k | Auth de admins vía `@supabase/ssr` (retirando `@supabase/auth-helpers-react` deprecado) |

**Consecuencia transversal:** cada componente debe justificar su costo en cuota y complejidad. En v1 se descartan el bucket `raw`, el runner server-side de parsers, el agente IA y la duplicación de cursos/sesiones en Postgres.

---

## 3. Alcance del incremento v1

| Dentro | Fuera (diferido a v2+) |
|---|---|
| Importación de CSV canónico (`schemaVersion: "1"`) con validación server-side | Subida y almacenamiento de crudos (bucket `raw`) |
| Parsers estáticos por facultad (Excel), compilados en la app, ejecutados en el cliente admin | Pipeline IA/OCR para PDF/PNG y quarantine |
| Versiones de oferta inmutables + derivadas (hoja tipo Excel con audit log) | Entorno de ejecución dedicado o sandbox de parsers |
| Flag `current` único por `(facultad, periodo)` con rollback + manifiesto con checksum | UI de gestión dinámica de parsers |
| Rutas multi-facultad `/generador/fac/[id]` y `/admin/fac/[id]` + App Router API | Sincronización directa con Google Calendar |
| Tablas `faculties`, `faculty_members` (RLS por rol) y `periods` (incluye Verano) | Reprocesamiento automático de ofertas con parser nuevo |
| Caché IndexedDB invalidada por manifiesto/checksum (SHA-256 sobre bytes crudos) | Edición inline en hoja de celdas multi-sesión en un mismo día |
| Enlaces cortos v3 anclados a `(faculty, period, offerVersion)` con retrocompatibilidad v2 | Limpieza final de tipos legacy `Catalog*` si quedaran consumers |

Regla de oro de v1: **el sistema nunca ve un crudo.** El CSV canónico es la frontera; cómo se obtuvo (Excel parseado, IA, transcrito a mano) es provenance, no infraestructura.

---

## 4. Contratos

### 4.1 Contratos existentes hoy en la aplicación

Inventario verificado contra el repositorio actual (`C:\Users\rodri\Desktop\Kiin`):

| # | Contrato | Formato | Productor | Consumidor |
|---|---|---|---|---|
| C0 | Excel oficial FMAT (implícito, externo) | `.xlsx` con columnas `Tipo, Asignatura, Grupo, PE, Semestre, Horas, Modalidad, Créditos, Lugar, Nombre(s), Apellidos, <Día>, Aula <día>…` | La facultad | `src/lib/catalog/catalog.ts` (ExcelJS, server-side) |
| C1 | `GET /api/catalog` (Pages API) | JSON `Catalog` (`src/lib/catalog/types.ts`: `CatalogSubject`, `CatalogGroup`, `CatalogSlot`) | `catalog.ts` con caché en memoria por filename | `catalogClient.ts` → `useWorkspace` → UI y `generator.ts` |
| C2 | `GET /api/version` (Pages API) | string `"1.6.0_DD.MM.YYYY[_version]"` derivado del `.xlsx` más reciente | `src/pages/api/version.ts` | `catalogClient.ts`: clave del caché en `localStorage` |
| C3 | `localStorage kiin-workspace-v2` | `WorkspaceConfig` v2 (`pes`, `subjects`, `pinned`, `pinnedProfessors` con nombre visible, `k`, `conflicts`, `freeDays`, `sort`) | `useWorkspace` | `useWorkspace` (restauración) |
| C4 | RPC Supabase `create_shared_workspace` / `get_shared_workspace` | `jsonb` (`version = '2'` validado estrictamente en SQL); código de 7 chars | `shortLinks.ts` | `useWorkspace` (compartir/restaurar) |
| C5 | URL `?c=` | código corto o base64 legacy de `WorkspaceConfig` v2 | `urlState.ts` | `useWorkspace` |
| C6 | Exportación `.ics` | RFC 5545 | `ics.ts` | calendarios externos |

Flujo de consumo actual:

```mermaid
flowchart LR
  X[("public/data/*.xlsx")] --> CAT["catalog.ts<br/>ExcelJS en servidor"]
  CAT --> API1["GET /api/catalog<br/>JSON Catalog"]
  CAT --> API2["GET /api/version<br/>1.6.0_DD.MM.YYYY"]
  API2 --> CC["catalogClient<br/>clave en localStorage"]
  CC -->|miss| API1
  CC -->|hit| WS
  API1 --> WS["useWorkspace<br/>Sidebar · ScheduleGrid · SummaryPanel"]
  WS --> GENM["generator.ts<br/>backtracking con poda"]
  LS[("localStorage<br/>kiin-workspace-v2")] --> WS
  SB[("Supabase RPC<br/>shared_workspaces")] --> WS
```

Observaciones que motivan el cambio: C0 está acoplado a FMAT y a `public/data` (deploy = nueva oferta); C2 depende del nombre del archivo en disco; el caché en `localStorage` no tiene integridad verificable ni soporte multi-facultad; y todo el pipeline asume un único catálogo global.

### 4.2 Contratos nuevos y evolucionados en v1

| # | Contrato | Formato | Productor | Consumidor |
|---|---|---|---|---|
| N1 | **CSV canónico** (`schemaVersion: "1"`) | CSV RFC 4180 con encabezados oficiales (incluye columnas opcionales `Sábado, Aula sábado`) | Parser estático (cliente admin) o humano/IA fuera del sistema | `POST /api/offers/import` → `Validator` |
| N2 | **CommonOffer JSON** | Payload inmutable en Storage: cursos con `programs[]`, `semesters[]`, `sessions[]` y campo único `professor` para reversibilidad 1:1 (sin `checksum` embebido) | `OfferService` al importar | `cacheFill` del cliente (IDB), hoja del admin |
| N3 | **OfferManifest** por `(facultad, periodo)` | JSON ligero (`s-maxage=30, swr=60`): `current`, versiones publicadas con `checksum` (SHA-256 de bytes crudos) y URL inmutable | `GET /api/manifest` | Generador (invalidación de IDB), selector admin y generador |
| N4 | **FacultyConfig + Periods** | Tablas `faculties`, `faculty_members` y `periods` en Postgres + mapa estático `PARSERS` en código | Admin global / deploy | Rutas, UI, RLS, resolución de parser |
| N5 | **Provenance / reporte** (en Postgres y N2) | `kind: "csv-import" \| "parser"`, `parserId`, `parsingVersion`, `sourceName`, `sourceSha256`, `warnings`, `importedBy`, `importedAt` | Cliente admin (informativo) + servidor (lo sella) | Auditoría, hoja del admin, diffs |

Estado de contratos existentes:
- **Se retiran:** C1 y C2 (reemplazados por N2 + N3 y App Router API).
- **Evolucionan (con retrocompatibilidad):** C3 (`WorkspaceConfig` v3 + namespace por facultad en `localStorage`), C4 (migración SQL de `create_shared_workspace` para aceptar `version IN ('2', '3')`) y C5 (`/generador?c=…` redirige a `/generador/fac/fmat?c=…`).
- **Sin cambios:** C6 (exportación `.ics`).

Shape de los contratos N1/N2/N3:

```ts
// N1: CSV canónico (RFC 4180) — columna única "Profesor" + "Sábado" opcional.
// Tipo,Asignatura,Grupo,Programa (PE),Semestre,Horas a la semana,Modalidad,Créditos,
// Lugar,Profesor,Lunes,Aula lunes,Martes,Aula martes,Miércoles,Aula miércoles,
// Jueves,Aula jueves,Viernes,Aula viernes,Sábado,Aula sábado
// (Las columnas "Sábado" y "Aula sábado" son opcionales al importar; si faltan, se asumen vacías.
// Los parsers de fuentes como Excel FMAT concatenan "Nombre(s)" + "Apellidos" en "Profesor".)

// N2: CommonOffer JSON (archivo inmutable en Storage: offer.json)
// Nota: NO contiene el campo checksum (el SHA-256 se calcula sobre los bytes UTF-8 exactos
// de este archivo y se almacena en Postgres + OfferManifest para evitar referencia circular).
type CanonicalDay = "Lunes" | "Martes" | "Miércoles" | "Jueves" | "Viernes" | "Sábado";

interface CommonOffer {
  schemaVersion: "1";
  faculty: string;                            // "fmat" | "psic" | "arqui" | "fca"
  period: { code: string; label: string };    // p. ej. { code: "2027-1", label: "Enero–Mayo 2027" }
  offerVersion: { seq: number; date: string }; // "5_2026.12.22"
  provenance: {
    kind: "csv-import" | "parser";
    parserId?: string;                        // "fmat"
    parsingVersion?: number;                  // 3
    sourceName?: string;
    sourceSha256?: string;                    // informativo, no es garantía
    warnings: string[];
    importedBy: string;
    importedAt: string;
  };
  parentOffer?: string;                       // versión de la que deriva (edición manual)
  pes: string[];                              // lista normalizada de programas de la oferta
  courses: Course[];
}

interface Course {
  subject: string;
  group: string;                              // normalizado (no vacío; si origen es vacío/"0", se asigna determinísticamente)
  professor: string;                          // columna única "Profesor" (o "Profesor por asignar" si vacío); reversible 1:1
  type: string;
  programs: string[];                         // normalizado por Validator (ej. ["LIS", "LCC"])
  semesters: number[];                        // normalizado por Validator (ej. [3, 5])
  credits: number;
  modality: string;
  weeklyHours: number;
  location: string;
  sessions: Session[];                        // [] permitido para cursos en línea / asíncronos
}

interface Session {
  day: CanonicalDay;
  start: string;                              // "HH:MM" 24h
  end: string;                                // "HH:MM" 24h
  room: string;
}

// N3: Manifest (respuesta de GET /api/manifest?faculty=...&period=...)
interface OfferManifest {
  faculty: string;
  period: string;
  schemaVersion: "1";
  current: string | null;                     // "5_2026.12.22" o null si aún no hay current
  updatedAt: string;
  versions: {
    id: string;                               // "5_2026.12.22"
    status: "published" | "current" | "superseded";
    checksum: string;                         // sha256 hex de los bytes UTF-8 de offer.json
    url: string;                              // URL pública inmutable en Storage
    updatedAt: string;
  }[];
}
```

Tres ejes de versionado independientes:

| Eje | Qué versiona | Cambia cuando | Mecanismo v1 |
|---|---|---|---|
| `schemaVersion` | El contrato canónico N1/N2 | El equipo Kiin cambia columnas/shape | Constante `"1"`; el `Validator` la exige |
| `parsingVersion` | El parser estático de una facultad | Cambia la **estructura del archivo fuente** de esa facultad | Módulo nuevo + recompilación + deploy (§9) |
| `offerVersion` | Los **datos** de `(facultad, periodo)` | Llega una oferta nueva o se deriva una corrección | `{seq}_{YYYY.MM.DD}` asignado atómicamente en Postgres |

### 4.3 Integración con el generador: normalización en `cacheFill`, sin `Catalog` en runtime

Con IndexedDB como caché estructurado del cliente (§15), reconstruir un objeto `Catalog` completo en memoria en cada arranque contradice el diseño. En su lugar:

- **Normalización una sola vez por versión dentro de `cacheFill`:** genera ids estables (`subjectId`, `professorKey`, `courseId`), `searchText`, `startMinutes`/`endMinutes` en cada sesión y `subjects` preagrupados.
- **Frontera del motor:** `generator.ts` conserva su algoritmo intacto (backtracking con poda, choques, métricas, orden), renombrando únicamente su frontera de entrada (`CatalogGroup` → `CourseRow`, `CatalogSubject` → `SubjectRow`, `slots` → `sessions`, y `DAYS` extendido con `"Sábado"` opcional, oculto en el grid si no hay sesiones en sábado).

| Hoy (`Catalog`, C1) | Mañana (stores IDB) | Cálculo, una vez, en `cacheFill` |
|---|---|---|
| `Catalog.version` / `filename` / `generatedAt` | `offers` | `[faculty, period, versionId]`, `checksum`, `pes`, `cachedAt` |
| `Catalog.periodLabel` | `offers.period` | leído del payload / tabla `periods` |
| `CatalogSubject` (`id`, `searchText`, `professors`) | `subjects` | `subjectId`, `searchText`, agregación de profesores/créditos |
| `CatalogGroup` (`id`, `professorKey`, `pes`) | `courses` | `courseId`, `professorKey`, `programs[]` (ya normalizado por server) |
| `CatalogSlot` (`startMinutes`, `endMinutes`) | `CourseRow.sessions[]` | parsear `"HH:MM"` a minutos una sola vez |
| `Catalog.stats` | — | conteos calculados al vuelo desde `subjects`/`courses` |

**Contrato de identificadores derivados (ADR-013, compatible con v2):**

- `subjectId`: se **congela la regla exacta actual** de `catalog.ts`: `stripAccents(subject).toLowerCase().replace(/\s+/g, " ").trim()`. No se convierte a slug con guiones para mantener 100 % de compatibilidad con enlaces cortos v2 y `localStorage` existentes.
- `professorKey`: `stripAccents(professor).toLowerCase().replace(/\s+/g, " ").trim()`.
- `courseId`: clave determinística independiente del orden de filas (`${subjectId}::${programs.join("-")}::${group}::${professorKey}::${slotSignature}`), con desambiguación explícita si existieran duplicados exactos (que el `Validator` reporta como error/warning).
- Estas tres funciones se congelan con fixtures Jest: cambiar cualquiera exige migración de `shared_workspaces`.

### 4.4 Gramática del CSV canónico y manejo de celdas multi-rango

- Formato **RFC 4180** (soporte de comillas y saltos de línea dentro de celdas). Una fila por grupo; columnas de día `Lunes…Viernes` + `Sábado` opcional.
- Cursos en línea / asíncronos con **0 sesiones** (`sessions: []`) son válidos.
- **Celdas multi-rango (varias sesiones el mismo día, p. ej. `"12:00-14:00 \n 15:00-17:00"`):**
  - El código actual ([catalog.ts](../src/lib/catalog/catalog.ts)) **ya parsea** múltiples rangos en una celda; rechazarlos a ciegas en v1 sería una regresión frente a producción.
  - **Regla v1 revisada (ADR-012):** el `Validator` **acepta y normaliza** múltiples rangos separados por salto de línea dentro de una celda RFC 4180 (emitiendo un `warning` en `provenance.warnings`), evitando regresiones en archivos reales de FMAT. En la **hoja del admin v1**, una celda con >1 sesión el mismo día se renderiza como solo lectura con indicador de "multi-sesión" (su edición interactiva queda diferida a v2; se puede editar vía importación de CSV).
  - Previo a cerrar F1, correr los 13 `.xlsx` históricos de `public/data/` contra el `Validator` como suite de regresión.

### 4.5 Efecto en los enlaces cortos y `useWorkspace`

`WorkspaceConfig` v2 almacena referencias sin anclaje porque hoy existe un único catálogo. Multi-facultad y versionado requieren anclaje explícito:

- **Payload v3 (`WorkspaceConfigV3`):**
  ```ts
  interface WorkspaceConfigV3 {
    version: 3;
    faculty: string;            // "fmat"
    period: string;             // "2027-1"
    offerVersion: string;       // "5_2026.12.22"
    pes: string[];
    subjects: string[];         // subjectId (regla congelada compatible con v2)
    pinned: string[];
    pinnedProfessors: Record<string, string>; // professorKey (en v2 era nombre visible)
    k: number;
    conflicts: boolean;
    freeDays: CanonicalDay[];
    sort: SortStrategy;
  }
  ```
- **Migración SQL obligatoria (C4):** actualizar `public.create_shared_workspace` en una nueva migración de Supabase para aceptar `payload->>'version' IN ('2', '3')` y validar que, cuando `version = '3'`, existan `faculty`, `period` y `offerVersion` como strings no vacíos. `get_shared_workspace` y el código de 7 caracteres no cambian.
- **Retrocompatibilidad v2 → v3:**
  - Un payload v2 se interpreta como `faculty: "fmat"`, resuelto contra la oferta `current` del periodo activo de FMAT.
  - Los valores de `pinnedProfessors` en v2 (que guardaban `group.professor` con acentos/mayúsculas) se normalizan a `professorKey` al restaurar, evitando pérdida de profesores fijados.
  - `/generador?c=…` redirige a `/generador/fac/fmat?c=…`; `/generador` sin `?c=` muestra el selector de facultades (o redirige a la última facultad visitada guardada en `localStorage`).
- **`localStorage` (C3):** namespaceado por facultad (`kiin-workspace-v3:${faculty}`), leyendo `kiin-workspace-v2` como fallback de migración única para `fmat`.
- **UX de versiones históricas:** al abrir un enlace cuya `offerVersion` ya no es `current`, el generador resuelve esa versión exacta (listada en `OfferManifest`), muestra un badge indicando la versión base y ofrece la acción **Migrar a versión actual**, que revalida ids y **reporta** materias o profesores que ya no existen en `current`.
- **`useWorkspace`:** lectura de `courses` por materia desde IDB es **async con cancelación** (evita carreras en clics rápidos); cambiar de versión en el selector reinicia el working set.

```mermaid
flowchart TD
  L["enlace ?c=abc1234"] --> RPC["RPC get_shared_workspace"]
  RPC --> P{"payload v2 o v3?"}
  P -->|v2 legacy| V2["faculty fmat · periodo activo · current<br/>normaliza pinnedProfessors a professorKey"]
  P -->|v3| V3["faculty · period · offerVersion anclados"]
  V3 --> M["manifest · url y checksum de esa versión"]
  M --> C{"existe en IndexedDB con mismo checksum?"}
  C -->|sí| RES["restore · validar ids contra filas de la versión"]
  C -->|no| DL["descargar bytes offer.json · verificar sha256 · cacheFill"]
  DL --> RES
  V2 --> RES
  RES --> X["combinaciones · badge si no es current · acción migrar a current"]
```

---

## 5. Arquitectura v1

```mermaid
flowchart TB
  subgraph Browser["Navegador"]
    subgraph AdminUI["Admin /admin/fac/id"]
      IMP["Importador<br/>CSV canónico o Excel"]
      SHEET["Hoja tipo Excel<br/>lectura y edición derivada"]
      PARS["Parsers estáticos<br/>import dinámico · Web Worker"]
    end
    subgraph GenUI["Generador /generador/fac/id"]
      CF["cacheFill<br/>normaliza oferta a stores"]
      WS2["useWorkspace<br/>lecturas por índice"]
      GEN3["generator.ts<br/>lógica intacta"]
    end
    IDB[("IndexedDB<br/>caché por facultad, periodo y versión")]
  end

  subgraph Vercel["Vercel Hobby · App Router API"]
    IMPT["POST /api/offers/import<br/>auth SSR · valida · sella"]
    MAN2["GET /api/manifest<br/>s-maxage=30 · swr=60 · ~300 B"]
    PUB["POST publish / setCurrent / archive<br/>auth SSR · roles por facultad"]
    CRON["GET /api/cron/keepalive<br/>CRON_SECRET · no-store"]
  end

  subgraph Supabase["Supabase Free"]
    PG[("Postgres · solo metadatos<br/>faculties · faculty_members · periods<br/>offers · audit_events")]
    ST[("Storage bucket offers<br/>público · Smart CDN · immutable")]
  end

  IMP --> PARS
  IMP -->|CSV canónico + provenance| IMPT
  IMPT -->|1. PUT offer.json immutable| ST
  IMPT -->|2. RPC transaccional + audit| PG
  PUB --> PG
  MAN2 --> PG
  CRON --> PG
  GenUI -->|manifiesto| MAN2
  GenUI -->|bytes offer.json por URL inmutable| ST
  CF -->|escritura atómica por versión| IDB
  IDB -->|lecturas por índice| WS2
  WS2 -->|working set| GEN3
  SHEET -->|edición derivada| IMPT
```

Notas arquitectónicas clave:

- **App Router Route Handlers (`src/app/api/*`):** todas las rutas nuevas viven en App Router; `src/pages/api/catalog.ts` y `src/pages/api/version.ts` se retiran al completar F4.
- **Un solo endpoint de ingestión (`POST /api/offers/import`):** tanto la carga manual de CSV como el parser Excel cliente y las derivaciones de la hoja convergen aquí. El servidor **valida siempre** (schema + reglas de negocio) y sella `importedBy`, `importedAt` y `checksum`.
- **Auth estandarizada:** se migra a `@supabase/ssr` (retirando `@supabase/auth-helpers-react`). Las rutas admin verifican sesión vía cookies SSR y comprueban rol en `faculty_members` (respetando RLS con el JWT del usuario o validando explícitamente dentro de RPCs transaccionales).
- **Modo desarrollo local sin credenciales (`isDevMode`):** para mantener la ergonomía de contribución actual ([supabaseClient.ts](../src/utils/supabaseClient.ts)), si no hay variables de Supabase configuradas en desarrollo, `/api/manifest` y el generador pueden operar contra un fixture JSON local en `public/fixtures/` (o documentar `supabase start` con CLI local para trabajar en `/admin`).

---

## 6. Flujos v1

### 6.1 Importación de CSV canónico (ruta universal, Storage → Postgres)

```mermaid
sequenceDiagram
  autonumber
  actor Adm as Admin de facultad
  participant UI as Admin UI
  participant API as POST /api/offers/import
  participant VAL as Validator schemaVersion 1
  participant ST as Storage offers
  participant PG as Postgres RPC

  Adm->>UI: arrastra CSV canónico y elige facultad y periodo
  UI->>UI: lee texto y aplica tope de 2 MB
  UI->>API: envía CSV + provenance informativa (cookie SSR)
  API->>API: verifica sesión y rol en faculty_members
  API->>VAL: valida formato RFC 4180 y reglas de negocio
  alt errores estructurales
    VAL-->>API: reporte por fila y columna
    API-->>UI: 422 con reporte detallado
    UI-->>Adm: muestra errores, nada se almacena
  else válido
    VAL-->>API: CommonOffer normalizado + warnings
    API->>API: serializa UTF-8 canónico y calcula SHA-256 sobre bytes
    API->>PG: reserva seq atómico para facultad y periodo
    API->>ST: PUT offers/fac/periodo/seq_fecha/offer.json (cacheControl 31536000)
    alt fallo en Storage
      API-->>UI: 502 error de almacenamiento, nada registrado en offers
    else Storage OK
      API->>PG: INSERT offer (status imported, checksum, storageKey) + audit_events
      alt fallo en Postgres
        API->>ST: DELETE compensatorio del objeto huérfano
        API-->>UI: 500 error transaccional
      else Postgres OK
        API-->>UI: 201 con resumen de la versión
        UI-->>Adm: versión nueva en selector y hoja en lectura
      end
    end
  end
  Adm->>UI: publicar o marcar current
  UI->>API: publish o setCurrent (cookie SSR)
  API->>PG: RPC atómico actualiza estado y flag is_current único
```

### 6.2 Excel de facultad con parser estático

```mermaid
sequenceDiagram
  autonumber
  actor Adm as Admin de facultad
  participant UI as Admin UI
  participant PRS as parser estático fmat vN (Web Worker)
  participant API as POST /api/offers/import

  Adm->>UI: elige xlsx de la facultad (tope ~15 MB)
  UI->>PRS: import dinámico del módulo compilado
  UI->>PRS: parse del workbook en cliente
  PRS-->>UI: CSV canónico RFC 4180 en memoria + avisos
  UI-->>Adm: vista previa y reporte de filas omitidas
  Adm->>UI: confirmar importación
  UI->>API: CSV canónico + provenance (parser fmat, parsingVersion N, sha256 del xlsx)
  Note over API: desde aquí, idéntico a 6.1<br/>validación server-side es la fuente de verdad
  API-->>UI: versión creada o 422 con reporte
```

### 6.3 Consumo en el generador con caché IndexedDB

```mermaid
sequenceDiagram
  autonumber
  actor Est as Estudiante
  participant GEN as Generador
  participant MAN as GET /api/manifest
  participant IDB as IndexedDB
  participant ST as Storage público con CDN
  participant CF as cacheFill
  participant ENG as generator.ts

  Est->>GEN: abre /generador/fac/id
  GEN->>MAN: manifiesto de facultad y periodo (s-maxage=30)
  MAN-->>GEN: current, checksum y urls de versiones
  GEN->>IDB: lee offers[faculty, period, versionId]
  alt meta cacheada y checksum igual
    IDB-->>GEN: stores listos para consultar
  else sin caché o checksum distinto
    GEN->>ST: GET offer.json (ArrayBuffer de bytes crudos)
    ST-->>GEN: bytes UTF-8 de CommonOffer
    GEN->>GEN: verifica SHA-256 sobre bytes crudos
    GEN->>CF: decodifica UTF-8 y ejecuta cacheFill en una transacción
    CF->>IDB: escribe offers, subjects y courses con ids y minutos derivados
    CF->>IDB: evicta versiones antiguas no current del mismo faculty+period
  end
  GEN->>IDB: lee subjects por byOffer y courses por offerSubject
  IDB-->>GEN: filas subjects y courses
  GEN->>ENG: working set con sesiones anidadas y pines
  ENG-->>GEN: combinaciones sin choques
```

---

## 7. Ciclo de vida de una oferta (v1)

```mermaid
stateDiagram-v2
  [*] --> Importing : CSV canónico recibido
  Importing --> Rejected : errores de validación
  Rejected --> [*] : nada se almacena
  Importing --> Imported : válido, subido a Storage y sellado
  Imported --> Archived : descartar borrador nunca publicado
  Imported --> Published : publicar
  Published --> Current : setCurrent (atómico por facultad+periodo)
  Current --> Superseded : otra versión pasa a Current
  Published --> Superseded : se publica otra sin haber sido Current
  Superseded --> Current : rollback explícito (auditado)
  Archived --> [*]

  note right of Imported
    Editar en la hoja sobre Imported, Published o Current
    NO muta la versión: crea una NUEVA oferta Imported
    con parent_offer_id y audit_events asociados.
  end note
```

Reglas:

- **Inmutabilidad total:** ninguna versión almacenada se edita en lugar. Corregir una oferta en estado `Imported`, `Published` o `Current` deriva una **nueva** versión `Imported` con `parent_offer_id` y registro de cambios en `audit_events`.
- **Un solo `current`** por `(faculty_id, period_code)` garantizado por índice único parcial en Postgres y rotación atómica vía RPC.
- **Rollback permitido:** una versión `Superseded` puede volver a `Current` en un solo paso auditado si se detecta un error en la oferta activa.
- **Descarte de borradores:** ofertas `Imported` que nunca se publicaron pueden marcarse `Archived` para no ensuciar el selector (el objeto inmutable puede purgarse por tarea de mantenimiento si se desea).

---

## 8. Modelo de datos Postgres v1 (solo metadatos)

Postgres almacena únicamente metadatos, control de acceso y auditoría. **No existen tablas `COURSE` ni `SESSION` en v1**: el contenido completo de la oferta vive exclusivamente en `offer.json` inmutable en Storage.

```mermaid
erDiagram
  FACULTY ||--o{ FACULTY_MEMBER : tiene
  FACULTY ||--o{ OFFER : publica
  PERIOD ||--o{ OFFER : agrupa
  OFFER ||--o{ OFFER : deriva_de
  OFFER ||--o{ AUDIT_EVENT : registra

  FACULTY {
    text id PK
    text name
    boolean active
    timestamptz created_at
  }
  FACULTY_MEMBER {
    text faculty_id PK, FK
    uuid user_id PK, FK
    text role
    timestamptz created_at
  }
  PERIOD {
    text code PK
    text label
    text kind
    date starts_at
    boolean active
  }
  OFFER {
    uuid id PK
    text faculty_id FK
    text period_code FK
    int seq
    text version_id
    date offer_date
    text status
    boolean is_current
    text schema_version
    text checksum
    jsonb provenance
    uuid parent_offer_id FK
    text storage_key
    int course_count
    text notes
    uuid created_by FK
    timestamptz created_at
  }
  AUDIT_EVENT {
    uuid id PK
    uuid offer_id FK
    uuid actor_id FK
    text action
    jsonb details
    timestamptz created_at
  }
```

Restricciones e índices obligatorios en Postgres:

- `UNIQUE (faculty_id, period_code, seq)` y `UNIQUE (faculty_id, period_code, version_id)` en `offers`.
- Índice único parcial: `CREATE UNIQUE INDEX offers_one_current_per_faculty_period ON public.offers (faculty_id, period_code) WHERE is_current = true;`
- Índice de lectura del manifiesto: `CREATE INDEX offers_manifest_idx ON public.offers (faculty_id, period_code, status) WHERE status IN ('published', 'current', 'superseded');`
- Índices en FKs: `faculty_members (user_id)`, `offers (parent_offer_id)`, `audit_events (offer_id, created_at DESC)`.
- **RLS habilitado en todas las tablas:**
  - `faculties` y `periods`: `SELECT` público (`anon`, `authenticated`); escritura solo rol `global_admin`.
  - `offers`: `SELECT` público únicamente para filas con `status IN ('published', 'current', 'superseded')`; `SELECT`/`INSERT`/`UPDATE` completo para miembros de esa `faculty_id` (`EXISTS (SELECT 1 FROM faculty_members fm WHERE fm.faculty_id = offers.faculty_id AND fm.user_id = (SELECT auth.uid()))`).
  - `audit_events`: `SELECT` solo para miembros de la facultad de la oferta; `INSERT` vía RPC/servidor autenticado.
- **Auditoría de ediciones en la hoja:** cuando el admin guarda una versión derivada desde la hoja, el cliente envía el CSV completo + el arreglo de ediciones declaradas (informativo); el servidor valida el CSV completo, computa el diff estructural contra `parent_offer_id` (emparejando filas modificadas vs altas/bajas) y persiste el resultado sellado en `audit_events.details`.

---

## 9. Parsers estáticos y `parsingVersion`

Los parsers son módulos TypeScript compilados dentro de la app. No hay registro dinámico, runtime dedicado ni sandbox:

```text
src/lib/parsers/
  registry.ts        -> PARSERS: Record<facultyId, ParserModule>
  fmat/v3.ts         -> parse(arrayBuffer): { csv: string; warnings: string[] }
  fmat/v4.ts         -> (cuando el formato fuente cambie)
  psic/v1.ts         -> ...
src/lib/parsers/__fixtures__/   -> xlsx históricos (public/data) + CSV esperado (Jest)
```

```mermaid
flowchart LR
  A["cambia el formato fuente<br/>de una facultad"] --> B["nuevo módulo<br/>parsers/fac/vN+1.ts"]
  B --> C["fixtures Jest en verde<br/>vN y vN+1"]
  C --> D["deploy · recompilación"]
  D --> E["PARSERS expone<br/>parsingVersion N+1"]
  E --> F["imports nuevos sellan<br/>provenance con N+1"]
  E --> G["versiones antiguas intactas<br/>historial por parsingVersion"]
```

Propiedades y nota técnica de cliente:

- **Ejecución en el cliente admin** mediante import dinámico dentro de `/admin` y **Web Worker** para no bloquear el hilo principal.
- **Riesgo de bundle `exceljs` en Next.js 15 / Turbopack:** `exceljs` v4.4.0 pesa >1 MB y suele requerir polyfills de Node (`stream`, `buffer`) en bundles de navegador. En F3 se hará un spike inicial para validar `exceljs` en Web Worker bajo Turbopack; si introduce fricción de bundle/polyfills, se sustituirá en el cliente por un lector browser-native ligero (p. ej. `read-excel-file` o `xlsx` solo lectura), manteniendo la misma interfaz `parse(arrayBuffer) → CanonicalCSV`.
- **Regresión barata:** los 13 `.xlsx` reales de `public/data/` se convierten en fixtures de regresión Jest por `parsingVersion`.

---

## 10. ¿Un servicio por facultad? No: registro + un servicio

Con 10 facultades, crear una clase de servicio por facultad (`FmatOfferService`, `PsicOfferService`, …) duplicaría ~90 % del código (`import`, `derive`, `validate`, `publish`, `setCurrent`, `rollback`, `getManifest`) y garantizaría deriva entre copias.

Lo que realmente varía por facultad es **dato** y **una función pura**:

1. Su **parser estático** (o ninguno): función pura en el mapa `PARSERS`.
2. Su **configuración y permisos**: filas en `faculties` y `faculty_members`.
3. Los **periodos** son compartidos por la universidad, gestionados como datos en la tabla `periods` (incluyendo semestres y Verano) sin requerir deploy cada ciclo escolar.

```mermaid
flowchart TB
  subgraph A["Opción A · un servicio por facultad (descartada)"]
    direction LR
    PA["SchoolOfferProvider"] --> S1["FmatOfferService"]
    PA --> S2["PsicOfferService"]
    PA --> S3["ArchOfferService"]
    PA --> S4["... hasta 10 servicios clonados"]
  end
  subgraph B["Opción B · registro + servicio único (adoptada)"]
    direction LR
    FT[("Postgres<br/>faculties · periods")] --> RG["FacultyRegistry<br/>resolve facultyId"]
    PM2["PARSERS estático<br/>facultad a función pura"] --> RG
    RG --> OS2["OfferService único<br/>import · derive · validate<br/>publish · setCurrent · rollback · manifest"]
    OS2 --> ST2[("Storage + Postgres")]
  end
```

---

## 11. Hallazgos y riesgos v1

Severidad: **A** = resolver antes de construir · **B** = durante la construcción · **C** = endurecimiento.

| # | Sev | Hallazgo / Riesgo | Mitigación en v1 |
|---|---|---|---|
| H1 | A | `AdSense` montado en [layout.tsx](../src/app/layout.tsx) incompatible con Vercel Hobby (licencia no comercial) | **Resuelto en diseño:** retirar `AdSense` del código en Ola 0 y conservar únicamente *Buy Me a Coffee* |
| H2 | A | Validación server-side como única fuente de verdad; provenance cliente es informativa | El servidor sella `importedBy`, `importedAt` y `checksum` (SHA-256 sobre bytes crudos) |
| H3 | A | Cuerpo de request de 4.5 MB en Vercel Hobby | Tope cliente de ~2 MB con mensaje claro + guarda `413` en servidor |
| H4 | A | Atomicidad entre Storage y Postgres + carreras en `seq` / `is_current` | Orden Storage → Postgres con delete compensatorio; RPC SQL atómico + índice único parcial `WHERE is_current = true` |
| H5 | A | Supabase Free pausa el proyecto tras ~1 semana de inactividad | Cron diario `/api/cron/keepalive` autenticado con `CRON_SECRET` y lectura directa a Postgres (`no-store`) |
| H6 | B | Compatibilidad de `exceljs` en navegador bajo Next.js 15 / Turbopack y archivos grandes | Import dinámico + Web Worker + tope ~15 MB; spike en F3 con fallback a lector browser-native ligero |
| H7 | B | Picos de inscripción sobre `/api/manifest` y egress de Storage | Manifiesto con `s-maxage=30, swr=60`; Storage con `cacheControl: "31536000"` (`immutable`); Data API / Supavisor |
| H8 | B | Retrocompatibilidad con enlaces cortos v2 (`subjectId` con espacios, `pinnedProfessors` por nombre visible, RPC SQL v2) | Congelar regla actual de `subjectId`, normalizar `pinnedProfessors` v2→`professorKey`, migrar `create_shared_workspace` a v2/v3 |
| H9 | B | Auth legacy (`@supabase/auth-helpers-react` deprecado) y RLS por facultad | Migrar a `@supabase/ssr`; tabla `faculty_members` con RLS por `(select auth.uid())` |
| H10 | B | Sin backups automáticos en Supabase Free | Versiones inmutables en Storage + fixtures/CSV en repo + script documentado de exportación |
| H11 | B | Experiencia de contribuidores locales sin `.env.local` (`isDevMode`) | Mantener fixture local en modo dev para `/generador` y documentar Supabase CLI local para `/admin` |
| H12 | C | Regresión en parsers y celdas multi-rango | Suite Jest con los 13 `.xlsx` históricos de `public/data/`; soporte de lectura multi-rango RFC 4180 en `Validator` |
| H13 | C | Selector de versiones en generador | `current` destacado, `published` consultables, `superseded` ocultas salvo enlace explícito con `offerVersion` |

---

## 12. Preguntas de diseño respondidas para v1

- **¿Es necesario un servicio por facultad?** No. Un solo `OfferService` + `FacultyRegistry` (tablas `faculties`/`periods` + mapa estático `PARSERS`) escala a decenas de facultades sin duplicar lógica (§10).
- **¿Dónde viven los parsers y cómo se versionan?** Como módulos TypeScript estáticos (`src/lib/parsers/{fac}/vN.ts`) ejecutados en el navegador del admin; `parsingVersion` sube con deploy y fixtures Jest (§9).
- **¿Y los PDF/PNG de Arquitectura?** En v1 no entran crudos al sistema: Arquitectura importa su CSV canónico por la ruta universal (6.1). Cuando exista IA/OCR en v2, su salida será también un CSV canónico hacia el mismo endpoint.
- **¿Guardamos cursos y sesiones en Postgres?** No en v1. Duplicarlos en Postgres por cada versión inmutable consumiría la cuota de 500 MB sin tener consumidores en v1. Postgres guarda solo metadatos; `offer.json` en Storage es la única fuente de verdad del contenido (§8).
- **¿Cómo se corrige una oferta publicada o `current`?** Derivando una nueva versión `Imported` con `parent_offer_id` y `audit_events`, sin mutar la anterior; si hay un error en producción, también se soporta rollback instantáneo desde `Superseded` a `Current` (§7).
- **¿Qué pasa con los enlaces compartidos existentes?** Siguen funcionando: v2 se resuelve contra `current` de `fmat` preservando la regla actual de `subjectId` y normalizando `pinnedProfessors`; los enlaces nuevos (v3) quedan anclados a `(faculty, period, offerVersion)` (§4.5).

---

## 13. ADRs del incremento v1

| ADR | Decisión |
|---|---|
| ADR-001 | El CSV canónico RFC 4180 con `schemaVersion: "1"` (incluyendo `Sábado` opcional) es el único contrato de ingestión; todo origen converge a él |
| ADR-002 | Versiones de oferta inmutables; correcciones como derivadas con `parent_offer_id` y `audit_events` (desde `Imported`, `Published` o `Current`); rollback permitido desde `Superseded` a `Current` |
| ADR-003 | Parsers estáticos compilados en la app con `parsingVersion` de bump manual; fixtures Jest como gate; sin runtime dedicado |
| ADR-004 | El parseo Excel corre en el cliente admin (Web Worker) y produce CSV canónico en memoria; un solo endpoint `POST /api/offers/import` para todos los orígenes |
| ADR-005 | La validación server-side (schema + reglas de negocio) es la fuente de verdad; provenance client-side es informativa |
| ADR-006 | Un solo `current` por `(facultad, periodo)` garantizado por índice único parcial + RPC atómico; `OfferManifest` (`s-maxage=30, swr=60`) con checksum SHA-256 sobre bytes crudos de `offer.json` (fuera del JSON) |
| ADR-007 | IndexedDB como caché estructurado por `[faculty, period, versionId]` con verificación de checksum sobre bytes crudos, stores `offers`/`subjects`/`courses` e índices acotados a `offerKey` (sin índices `multiEntry` compuestos) |
| ADR-008 | Un solo `OfferService` + `FacultyRegistry` (tablas `faculties`, `periods` + mapa estático `PARSERS`); sin servicios por facultad ni periodos hardcodeados |
| ADR-009 | Crudos e IA/OCR fuera de v1: el sistema solo ve CSV canónico; el pipeline IA de v2 entrará por el mismo endpoint |
| ADR-010 | Rutas inmutables en Storage `offers/{fac}/{periodo}/{seq}_{fecha}/offer.json` con `cacheControl: "31536000"` (`immutable`) vía Smart CDN |
| ADR-011 | Infraestructura gratuita (Vercel Hobby + Supabase Free) gobierna el diseño: keepalive cron con `CRON_SECRET`, topes de cuerpo/tamaño, payloads por CDN, Data API/Supavisor y resolución previa de `AdSense` por política no comercial |
| ADR-012 | **Representaciones canónicas y reversibilidad:** CSV ancho RFC 4180 con columna única `Profesor` (parsers como FMAT concatenan `Nombre(s)` + `Apellidos` al emitir el CSV), `CommonOffer` JSON normalizado (`programs[]`, `semesters[]`, `professor` único para reversibilidad 1:1), IndexedDB como almacén local estructurado, hoja admin como proyección reversible `día1…día6`. El `Validator` soporta lectura de celdas multi-rango RFC 4180 (con warning) para evitar regresión respecto a `catalog.ts`; su edición inline en hoja se difiere a v2 |
| ADR-013 | **Sin `Catalog` en runtime y compatibilidad de ids:** la normalización oferta→filas ocurre una vez por versión en `cacheFill`; `generator.ts` consume `CourseRow`/`SubjectRow` conservando su algoritmo. La regla actual de `subjectId` y `professorKey` se congela con fixtures; `WorkspaceConfig` v3 ancla `(faculty, period, offerVersion)` con migración SQL de `create_shared_workspace` y retrocompatibilidad v2 |
| ADR-014 | **Sin tablas `COURSE`/`SESSION` en Postgres v1:** Postgres guarda solo metadatos, permisos y auditoría; `offer.json` en Storage es la única fuente de verdad del contenido. Escritura ordenada **Storage → Postgres** con limpieza compensatoria en fallo |
| ADR-015 | **Auth y RLS modernos:** retirar `@supabase/auth-helpers-react` y estandarizar en `@supabase/ssr`; modelar permisos en tabla puente `faculty_members (faculty_id, user_id, role)` con RLS basado en `(select auth.uid())` y nuevas APIs en App Router (`src/app/api/*`) |

---

## 14. Roadmap del incremento

| Fase | Entregable | Criterio de aceptación |
|---|---|---|
| F1 | Migración SQL (`faculties`, `faculty_members`, `periods`, `offers`, `audit_events`, RPCs atómicos, RLS, `create_shared_workspace` v2/v3) + Schema canónico (`Sábado` opcional) + `Validator` (validado contra los 13 `.xlsx` de `public/data/`) + `POST /api/offers/import` (Storage→Postgres) + `GET /api/manifest` | Un CSV canónico FMAT real importa, valida, sube con `immutable` y queda servido con manifiesto y checksum verificable sobre bytes crudos |
| F2 | Migración a `@supabase/ssr` + Admin v1 (`/admin/fac/[id]`): importación con reporte de errores, selector de versiones, hoja reversible en lectura, derivación editable con `audit_events`, `publish`/`setCurrent`/`rollback`/`archive` con roles | Una corrección sobre `Current` crea `v_n+1` sin alterar `v_n`, muestra diff y permite rollback a `v_n` |
| F3 | Spike `exceljs` vs lector ligero en Web Worker bajo Turbopack + Parsers estáticos (`fmat`) en cliente admin con preview y fixtures Jest + gestión de `faculties`/`periods` + rutas multi-facultad | Un `.xlsx` FMAT real produce el mismo CSV canónico que la importación manual; una facultad sin parser opera solo con CSV |
| F4 | Generador multi-facultad (`/generador/fac/[id]` + redirect `/generador?c=…`): manifiesto + IndexedDB (`[faculty, period, versionId]`) + `cacheFill` (sin `Catalog` en runtime) + `generator.ts` en row types + enlaces cortos v3 compatibles con v2 + fixture local `isDevMode` + retiro de `src/pages/api/*` | El generador consume `current` desde IDB, verifica SHA-256 sobre bytes, produce combinaciones idénticas al build actual y abre enlaces v2 existentes sin perder materias ni profesores fijados |
| F5 | Endurecimiento: keepalive cron con `CRON_SECRET`, auditoría de cuotas (egress, invocaciones, Storage), verificación final de retiro de `AdSense`, script de respaldo | Una semana sin tráfico humano no pausa el proyecto; un import inválido no deja archivos ni filas huérfanas |

**v2 (diferido):** pipeline IA/OCR con quarantine y gate de revisión, bucket `raw` con provenance fuerte, UI de gestión de parsers, edición inline multi-sesión en la hoja del admin y limpieza final de tipos legacy.

---

## 15. Modelo de datos del cliente: IndexedDB estructurado

Principio rector: **delegar a IndexedDB la persistencia estructurada y la carga por oferta/materia; dejar a TypeScript el filtrado ligero del working set y la combinatoria.**

### 15.1 Cuatro representaciones del mismo dato, cada una con su rol

| Representación | Forma | Rol |
|---|---|---|
| CSV canónico (N1) | plana RFC 4180 (`Lunes, Aula lunes…Sábado, Aula sábado`) | interchange con el exterior (Excel oficial, importación manual, exportación) |
| CommonOffer JSON (N2) | anidada (`sessions[]`, `programs[]`, `semesters[]`, `professor` único) | contrato de red y almacenamiento inmutable en Storage |
| Registros IndexedDB | documentos estructurados + índices acotados por `offerKey` | caché persistente y carga rápida en el cliente |
| Hoja del admin | proyección plana reversible (`día1…día6`) | vista humana de lectura y edición derivada |

```mermaid
flowchart LR
  CSV2["CSV canónico RFC 4180<br/>plano · interchange"] -->|Validator en import| CO2["CommonOffer<br/>sessions anidadas · Storage"]
  CO2 -->|cacheFill · una transacción| IDB2[("IndexedDB<br/>offers · subjects · courses")]
  IDB2 -->|lecturas por offerKey / subjectId| WS2B["working set en memoria"]
  WS2B --> ENG2["generator.ts<br/>filtros · choques · backtracking"]
  CO2 -->|proyección reversible al render| SHEET2["hoja del admin<br/>columnas día1 a día6"]
  SHEET2 -->|conversor inverso al guardar| CO2
```

### 15.2 Esquema v1 de IndexedDB (conforme a especificación W3C)

Sea `offerKey = "${faculty}::${period}::${versionId}"`.

| Store | `keyPath` | Índices | Uso |
|---|---|---|---|
| `offers` | `["faculty", "period", "versionId"]` | `byFacultyPeriod` (`["faculty", "period"]`) | metadatos de caché: `offerKey`, `checksum`, `pes`, `url`, `cachedAt` y evicción por `(faculty, period)` |
| `subjects` | `["offerKey", "subjectId"]` | `byOffer` (`"offerKey"`) | sidebar completo de la oferta (~150–250 filas, <5 ms); filtrado por PE/búsqueda en memoria |
| `courses` | `["offerKey", "courseId"]` | `offerSubject` (`["offerKey", "subjectId"]`) · opcional `byOfferProgram` (`"programKeys"`, `multiEntry: true` con valores `"${offerKey}::${pe}"`) | grupos con `sessions[]` anidadas y `startMinutes`/`endMinutes` precomputados |

Decisiones de diseño del esquema IDB:

- **Sin índices `multiEntry` compuestos:** la especificación W3C prohíbe `multiEntry: true` sobre `keyPath` array. Cualquier índice `multiEntry` futuro debe usar un `keyPath` string simple con claves sintéticas prefijadas por `offerKey` para evitar fugas entre facultades o versiones.
- **Sin store `sessions` ni índices innecesarios (`offerDayStart`, `offerDays`, `offerProfessor`):** `sessions` vive anidado en cada `CourseRow` (evitando joins manuales). Los filtros por días libres, modalidad y profesor fijado operan en memoria sobre los grupos de las materias seleccionadas (decenas de filas), donde TS tarda microsegundos.
- **Escritura atómica y evicción:** `cacheFill` escribe `offers` + `subjects` + `courses` en una sola transacción `readwrite` y evicta versiones antiguas del mismo `(faculty, period)` usando `IDBKeyRange.bound` sobre `offerKey`.

### 15.3 Operación actual → operación v1

| Hoy (TS sobre JSON parseado de `localStorage`) | v1 (IndexedDB + TS sobre working set) |
|---|---|
| `JSON.parse` del catálogo completo en cada arranque | `cacheFill` una vez por versión; arranque = `subjects.index("byOffer").getAll(offerKey)` |
| `subjects.filter(pe intersección)` | filtro TS sobre las ~200 filas `SubjectRow` de la versión actual (<0.1 ms) |
| `groups.filter(subjectId === x)` | `courses.index("offerSubject").getAll([offerKey, x])` (async con cancelación) |
| Filtros de profesor fijado, modalidad y días libres | TS sobre el working set de materias seleccionadas (decenas de grupos) |
| Choques, backtracking, orden | **sin cambio**: TS en `generator.ts` sobre el working set en memoria |
| Evicción: una clave sobrescrita | `delete(IDBKeyRange.bound([oldOfferKey, ""], [oldOfferKey, "\uffff"]))` |

### 15.4 Sesiones y hoja del admin

- La hoja renderiza fila = curso con columnas `Profesor`, `Lunes / Aula lunes … Sábado / Aula sábado` como **proyección reversible 1:1** de `CommonOffer.courses`.
- Si una celda contiene >1 sesión el mismo día (proveniente de un CSV RFC 4180 multi-rango), la hoja la muestra en modo solo lectura con insignia de multi-sesión hasta v2.
- La edición local previa al guardado vive en estado del componente React, no en IndexedDB; al guardar, el conversor inverso genera el CSV canónico y lo envía a `POST /api/offers/import` con `parentOffer` y el detalle informativo de cambios.

---

## 16. Conclusión

El incremento v1 queda acotado a lo que la infraestructura gratuita sostiene sin sorpresas operativas ni regresiones funcionales: un contrato canónico único reversible (con `Sábado` opcional), una única fuente de verdad por rol (Storage para contenido inmutable, Postgres solo para metadatos/permisos/auditoría), un esquema IndexedDB conforme a W3C y compatible con los enlaces compartidos existentes, parsers estáticos versionados y un único `OfferService`. Todo lo diferido a v2 (crudos, IA/OCR, runtime de parsers, edición inline multi-sesión) encaja en las mismas costuras sin reescribir la base de v1.
