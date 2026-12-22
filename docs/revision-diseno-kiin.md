# Revisión de diseño — Kiin multi-facultad · Incremento v1

**Fecha:** 2026-12-21 (revisa y reemplaza el enfoque de la revisión del 2026-12-19)
**Alcance:** Rediseño multi-facultad de Kiin acotado a un primer incremento construible sobre infraestructura gratuita (Vercel Hobby + Supabase Free), con parsers estáticos compilados en la app e importación de CSV canónico como ruta única de ingestión.
**Fuera de alcance de v1 (diferido):** almacenamiento de datos crudos (raw), pipeline IA/OCR para PDF/PNG, quarantine, entorno de ejecución exclusivo de parsers, UI de administración de parsers.

---

## 1. Resumen ejecutivo

El rediseño conserva las decisiones estructurales correctas de la revisión anterior —contrato canónico único, versiones de oferta inmutables con derivación, caché cliente invalidada por manifiesto— y las aterriza a las restricciones reales de la infraestructura gratuita y a un alcance mínimo útil:

1. **Ingestión única por CSV canónico.** Toda oferta entra al sistema como CSV canónico validado por el servidor. Quien produce ese CSV queda fuera: hoy lo produce (a) un **parser estático** compilado en la app para facultades con fuente estructurada (Excel FMAT), ejecutado en el navegador del admin, o (b) un humano/IA fuera del sistema para facultades con fuentes no estructuradas (PDF/PNG de Arquitectura), que simplemente **importan el CSV**.
2. **Parsers como código, no como servicio.** `parsingVersion` se incrementa con un cambio de código + recompilación + deploy. No hay runtime dedicado, no hay sandbox, no hay registro dinámico: hay módulos TypeScript estáticos con fixtures de jest.
3. **Un solo `OfferService` + registro de facultades.** No un servicio por facultad: con 10 facultades, 10 servicios serían ~90 % código duplicado. Lo que varía por facultad es *dato* (config) y *una función pura* (su parser), no comportamiento de servicio.
4. **Infraestructura gratuita como restricción de primer orden:** los límites de Vercel Hobby y Supabase Free determinan dónde corre el parseo (cliente), dónde se sirven los payloads (Storage público con CDN), y qué mecanismos de keepalive y caché existen.

---

## 2. Infraestructura: restricciones y consecuencias de diseño

Límites verificados (diciembre 2026) de los planes gratuitos:

| Recurso | Vercel Hobby | Consecuencia de diseño |
|---|---|---|
| Duración máx. de función | 300 s (Fluid compute) | Suficiente para validar CSV y escribir en Storage; no para parseos pesados server-side → el parseo Excel vive en el cliente admin |
| Memoria de función | 2 GB / 1 vCPU fija | ExcelJS server-side con archivos grandes sería riesgoso; en el navegador del admin el límite es su propia máquina |
| Cuerpo de request/response | 4.5 MB (el opt-in de 20 MiB requiere memoria de 4 GB, solo Pro) | Tope práctico de importación: ~2 MB de CSV con error amigable; un CSV canónico real pesa 100–600 KB |
| Transferencia | 100 GB Fast Data Transfer + **10 GB Fast Origin Transfer** al mes | Las respuestas de funciones cuentan contra Origin (10 GB): el manifiesto (≈300 B) va por API; los **payloads no se proxean por funciones**, se sirven desde Storage |
| Invocaciones de función | 1 M/mes | Manifiesto + imports: holgado a escala escolar |
| Cron jobs | Hasta 100 por proyecto, **máx. 1 vez al día** (dispara en cualquier momento dentro de la hora) | Suficiente para un **keepalive diario** que evita la pausa de Supabase |
| Builds/deploy | 45 min, 1 build concurrente, 100 deploys/día | El flujo "cambio de parser → recompilar → deploy" encaja sin fricción |
| Licencia | Uso no comercial | Aceptable para un proyecto escolar; documentar antes de cualquier monetización |

| Recurso | Supabase Free | Consecuencia de diseño |
|---|---|---|
| Base de datos | 500 MB por proyecto (disco fijo 2 GB, read-only al 95 %) | Metadatos (facultades, ofertas, auditoría) ocupan KB; holgado |
| Storage | 1 GB, subida máx. 50 MB por archivo | Ofertas inmutables de ~400 KB × cientos de versiones = decenas de MB; holgado |
| Egress | 5 GB sin caché + **5 GB con caché** (CDN de Storage) al mes | Payloads servidos desde **bucket público con Smart CDN**: el tráfico escolar cae en egress cacheado; el caché IndexedDB del cliente reduce descargas a ~1 por versión por cliente |
| Pausa por inactividad | Pausa el proyecto tras ~1 semana sin actividad | **Cron diario en Vercel** que golpea un endpoint ligero (lectura de manifiesto) como keepalive |
| Backups | Ninguno (sin PITR) | La inmutabilidad de versiones en Storage + fixtures/CSV en el repo actúan como respaldo de facto; documentar script de export |
| Edge Functions | 500 k invocaciones | No se usan en v1; las API routes de Vercel bastan |
| MAU Auth | 50 k | Roles de admin con Supabase Auth: holgado |

**Consecuencia transversal:** con planes gratuitos, cada componente debe justificar su costo en cuota. Por eso v1 elimina el bucket `raw`, el runner server-side de parsers y el agente IA del camino crítico: ninguno de los tres cabe en las cuotas sin aportar valor que el CSV canónico importado no dé ya.

---

## 3. Alcance del incremento v1

| Dentro | Fuera (diferido a v2+) |
|---|---|
| Importación de CSV canónico con validación server-side (formato y datos) | Subida y almacenamiento de crudos (bucket `raw`) |
| Parsers estáticos por facultad (Excel), compilados en la app, ejecutados en el cliente admin | Pipeline IA/OCR para PDF/PNG y quarantine |
| Versiones de oferta inmutables + derivadas (hoja tipo Excel con audit log) | Entorno de ejecución dedicado o sandbox de parsers |
| Flag `current` por facultad+periodo + manifiesto con checksum | UI de gestión de parsers (registro dinámico, activar/deprecar) |
| Rutas multi-facultad `/generador/fac/[id]` y `/admin/fac/[id]` | Sincronización directa con Google Calendar |
| Registro de facultades (tabla `faculties`) + roles básicos por facultad | Reprocesamiento automático de ofertas con parser nuevo |
| Caché IndexedDB invalidada por manifiesto/checksum | Soporte de múltiples sesiones el mismo día (celdas multi-rango): en v1 se rechazan con reporte |

Regla de oro de v1: **el sistema nunca ve un crudo.** El CSV canónico es la frontera; cómo se obtuvo (Excel parseado, IA, transcrito a mano) es provenance, no infraestructura.

---

## 4. Contratos

### 4.1 Contratos que existen hoy en la aplicación

Inventario de la implementación actual (`C:\Users\rodri\Desktop\Kiin`):

| # | Contrato | Formato | Productor | Consumidor |
|---|---|---|---|---|
| C0 | Excel oficial FMAT (implícito, externo) | `.xlsx` con columnas `Tipo, Asignatura, Grupo, PE, Semestre, Horas, Modalidad, Créditos, Lugar, Nombre(s), Apellidos, <Día>, Aula <día>…` | La facultad | `src/lib/catalog/catalog.ts` (ExcelJS, server-side) |
| C1 | `GET /api/catalog` | JSON `Catalog` (`src/lib/catalog/types.ts`: `CatalogSubject`, `CatalogGroup`, `CatalogSlot`) | `catalog.ts` con caché en memoria por filename | `catalogClient.ts` → `useWorkspace` → Sidebar/ScheduleGrid/SummaryPanel y `generator.ts` |
| C2 | `GET /api/version` | string (filename del xlsx más reciente) | `catalog.ts` | `catalogClient.ts`: clave del caché en `localStorage` |
| C3 | `localStorage kiin-workspace-v2` | `WorkspaceConfig` v2 (`pes`, `subjects`, `pinned`, `pinnedProfessors`, `k`, `conflicts`, `freeDays`, `sort`) | `useWorkspace` | `useWorkspace` (restauración) |
| C4 | RPC Supabase `create_shared_workspace` / `get_shared_workspace` | payload jsonb = `WorkspaceConfig` v2; código de 7 chars | `shortLinks.ts` | `useWorkspace` (compartir/restaurar) |
| C5 | URL `?c=` | código corto o base64 legacy de `WorkspaceConfig` | `urlState.ts` | `useWorkspace` |
| C6 | Exportación `.ics` | RFC 5545 | `ics.ts` | calendarios externos |

Flujo de consumo actual:

```mermaid
flowchart LR
  X[("public/data/*.xlsx")] --> CAT["catalog.ts<br/>ExcelJS en servidor"]
  CAT --> API1["GET /api/catalog<br/>JSON Catalog"]
  CAT --> API2["GET /api/version<br/>filename como version"]
  API2 --> CC["catalogClient<br/>clave de cache en localStorage"]
  CC -->|miss| API1
  CC -->|hit| WS
  API1 --> WS["useWorkspace<br/>Sidebar · ScheduleGrid · SummaryPanel"]
  WS --> GENM["generator.ts<br/>backtracking con poda"]
  LS[("localStorage<br/>kiin-workspace-v2")] --> WS
  SB[("Supabase RPC<br/>shared_workspaces")] --> WS
```

Observaciones que motivan el cambio: C0 está hardcodeado a una facultad y a un archivo en `public/data` (deploy = nueva oferta); C2 usa el filename como versión (frágil); el caché en `localStorage` no tiene integridad verificable; y todo el pipeline asume que el formato FMAT es *el* formato.

### 4.2 Contratos nuevos del incremento v1

| # | Contrato | Formato | Productor | Consumidor |
|---|---|---|---|---|
| N1 | **CSV canónico** (`schemaVersion`) | CSV con los encabezados del ejemplo oficial (el mismo para todas las facultades) | Parser estático (cliente admin) o humano/IA fuera del sistema | `POST /api/offers/import` → `Validator` |
| N2 | **CommonOffer JSON** | CSV canónico normalizado + metadatos (facultad, periodo, versión, estado, provenance, checksum) | OfferService al importar | cache-fill del cliente (stores IDB), hoja del admin |
| N3 | **Manifest** por `(facultad, periodo)` | JSON ligero: `current`, versiones publicadas con checksum y URL, `updatedAt` | OfferService | Generador (invalidación de IndexedDB), selector del admin y del generador |
| N4 | **FacultyConfig** (registro de facultades) | Fila en tabla `faculties`: id, nombre, roles; + mapa estático `PARSERS` en código. Los periodos **no** son dato por facultad: todas comparten el calendario semestral de la universidad, expresado como constante global `PERIODS` (código `2027-1` ↔ label `Enero–Mayo 2027`) | Admin global / deploy | Rutas, UI, resolución de parser |
| N5 | **Provenance / reporte** (embebido en N2) | `kind: csv-import | parser`, `parserId`, `parsingVersion`, `sourceName`, `sourceSha256`, warnings, importadoPor/At | Cliente admin (informativo) + servidor (lo sella) | Auditoría, hoja del admin, diffs |

Contratos vigentes que **no cambian**: C3, C4, C5, C6 (selección/pines/compartir/exportar siguen igual). C1 y C2 se **retiran**: N2+N3 los reemplazan, y la conversión a formas locales ocurre una vez por versión en el cache-fill — no existe un `Catalog` completo en runtime (§4.3).

Shape de los contratos N1/N2/N3:

```ts
// N1: CSV canónico — mismos encabezados que el Excel oficial FMAT, para todas las facultades.
// Tipo,Asignatura,Grupo,Programa (PE),Semestre,Horas a la semana,Modalidad,Créditos,
// Lugar,Nombre(s),Apellidos,Lunes,Aula lunes,Martes,Aula martes,...,Viernes,Aula viernes

// N2: CommonOffer JSON (objeto almacenado y servido)
interface CommonOffer {
  schemaVersion: "1";
  faculty: string;                          // "fmat" | "psic" | "arqui" | "fca"
  period: { code: "2027-1"; label: "Enero-Mayo 2027" };
  offerVersion: { seq: number; date: string };   // 5_2026.12.22
  status: "imported" | "published" | "current" | "superseded";
  checksum: string;                         // sha256 del JSON canónico
  provenance: {
    kind: "csv-import" | "parser";
    parserId?: string;                      // "fmat"
    parsingVersion?: number;                // 3
    sourceName?: string;                    // nombre del archivo recibido
    sourceSha256?: string;                  // informativo, no es garantía
    importedBy: string;
    importedAt: string;
  };
  parentOffer?: string;                     // versión de la que deriva (edición manual)
  courses: Course[];
}
interface Course {
  subject: string; group: string; professor: string;
  type: string; programs: string; semesters: string;
  credits: number; modality: string; weeklyHours: number; location: string;
  sessions: Session[];
}
interface Session { day: string; start: string; end: string; room: string; }

// N3: Manifest (respuesta de GET /api/manifest?facultad&periodo)
interface OfferManifest {
  faculty: string;
  period: string;
  schemaVersion: "1";
  current: string;                          // "5_2026.12.22"
  updatedAt: string;
  versions: {
    id: string;                             // "5_2026.12.22"
    status: "published" | "current" | "superseded";
    checksum: string;
    url: string;                            // URL pública inmutable en Storage
    updatedAt: string;
  }[];
}
```

Tres ejes de versionado, independientes entre sí (se mantiene de la revisión anterior):

| Eje | Qué versiona | Cambia cuando | Mecanismo v1 |
|---|---|---|---|
| `schemaVersion` | El contrato canónico N1/N2 | El equipo Kiin cambia columnas/shape | Constante `"1"`; el `Validator` la exige |
| `parsingVersion` | El parser estático de una facultad | Cambia la **estructura del archivo fuente** de esa facultad | Módulo nuevo + recompilación + deploy (§9) |
| `offerVersion` | Los **datos** de facultad+periodo | Llega una oferta nueva o se deriva una corrección | `{seq}_{fecha}` asignado al importar |

### 4.3 Cómo se integra el cambio en el generador: normalización en el cache-fill, sin `Catalog` en runtime

Con IDB como motor de consultas (§15), un `offerToCatalog` que rehidrate el blob completo en cada arranque **contradice el diseño**: volvería a parsear/reagrupar todo el catálogo por sesión y degradaría los índices a decoración. La resolución es disolver el adaptador, no conservarlo:

- `Catalog` cumple hoy **dos roles**: (1) *transporte* del API al cliente (C1) y (2) *input del motor*. IDB elimina el rol (1): el transporte es `offer.json` → cache-fill → filas leídas por índice. Del rol (2) solo queda renombrar campos, porque `generator.ts` nunca mira un `Catalog`: mira grupos con `slots[{day, startMinutes, endMinutes, room}]`, créditos y materias del working set.
- **La normalización se hace una sola vez por versión, dentro de `cacheFill`**: slugs estables (`subjectId`, `professorKey`, `courseId`), `searchText`, `startMinutes`/`endMinutes` en cada sesión, campos derivados (`programs`, `days`, `dayStartKeys`) y `subjects` precomputados. Lo que "calculaba el adaptador" pasa a ser propiedad almacenada.
- Los tipos del motor pasan a ser los tipos de fila: `CourseRow` ≈ `CatalogGroup`, `SubjectRow` ≈ `CatalogSubject`, con `slots`→`sessions` renombrado. La **lógica** del motor (backtracking con poda, choques, métricas, orden) no cambia una línea de algoritmo; solo cambia el nombre de los campos en su frontera.

| Hoy (`Catalog`, C1) | Mañana (destino en stores IDB) | Cálculo, una vez, en cache-fill |
|---|---|---|
| `Catalog.version` / `filename` / `generatedAt` | `offers` | `versionId` + `checksum` + `cachedAt` |
| `Catalog.periodLabel` / `Catalog.pes` | `offers.period` / distinct en `subjects` | periodo global (`PERIODS`), sin regla por facultad |
| `CatalogSubject` (`id`, `searchText`, `professors`) | `subjects` | slug, normalización de búsqueda, agregaciones |
| `CatalogGroup` (`id`, `professorKey`, `pes`) | `courses` | `courseId`, `professorKey`, `programs[]` |
| `CatalogSlot` (`startMinutes`, `endMinutes`) | `CourseRow.sessions[]` | parsear `HH:MM-HH:MM` una sola vez |
| `Catalog.stats` | — | conteos desde `subjects`/`courses` a demanda (baratos) |

Consecuencias:

- **Nuevo invariante (ADR-013):** los ids derivados (`subjectId`, `courseId`, `professorKey`) pasan a ser **parte del contrato**, porque `WorkspaceConfig` (C3) y los enlaces cortos (C4/C5) almacenan esas claves y las comparan entre versiones. La regla de slug se congela con tests de fixture: cambiar la regla = migración de enlaces compartidos, no un detalle interno. (Hoy ya son derivados de nombres, pero implícitos; aquí se vuelven explícitos.)
- `useWorkspace`, pines, sidebar, exportación y compartir quedan intactos; `generator.ts` conserva su algoritmo con la frontera renombrada. Los enlaces compartidos embeben `offerVersion` para resolver ofertas históricas.
- La asimetría de costo desaparece: el trabajo pesado (parseo, agregaciones, derivados) ocurre **una vez por versión** en el cache-fill; el arranque y cada interacción son lecturas por índice del working set.

### 4.4 Gramática del CSV canónico y supuesto v1 (limitación conocida)

- Una fila por grupo (`Asignatura + Grupo + profesor`); columnas de día `Lunes…Viernes` con **a lo más un rango de horario por celda**.
- **Supuesto v1 (ADR-012): ≤ 1 sesión por (curso, día).** Caso real documentado en FMAT: celdas con varios rangos separados por salto de línea dentro de la celda (`"12:00-14:00 \n 15:00 - 17:00"`, o `\r` al convertir de Excel a CSV). Frecuencia: extremadamente rara.
- **Comportamiento v1:** el validador *detecta* celdas multi-rango (salto de línea o un segundo patrón de horario) y **rechaza el import con reporte por fila y columna**. No se trunca silenciosamente: un horario parcial publicado como `current` produciría choques falsos para todos los estudiantes; un import rechazado no produce nada hasta que un humano lo ve.
- **Resolución diferida a v2**, con dos rutas candidatas: (a) gramática de celda `rango (salto-de-línea rango)*` con split en el normalizador y round-trip en la hoja del admin; (b) formato largo (una fila por sesión) acotado a las facultades que lo necesiten.
- La hoja del admin comparte el supuesto: una celda multi-rango rechazada nunca llega a la hoja.

### 4.5 Efecto en los enlaces cortos y `useWorkspace` (de blob-`Catalog` a `CommonOffer` + IDB)

La premisa implícita de hoy: `WorkspaceConfig` v2 almacena solo **referencias** (`pes`, `subjectId`, `professorKey`), y estas son inequívocas porque existe un único catálogo contra el que resolverlas (el xlsx más reciente). Multi-facultad y versionado destruyen la premisa: las referencias necesitan **anclaje**.

- **Payload v3:** agrega `faculty` y `offerVersion` **concreto**. Consecuencia positiva: el mismo enlace produce el mismo horario para siempre — la inmutabilidad de versiones regala una reproducibilidad que hoy no existe (cambiar el xlsx altera silenciosamente todos los enlaces compartidos). El código de 7 chars, la tabla `shared_workspaces` y `get_shared_workspace` no cambian; `create_shared_workspace` acepta v2 y v3 y sigue validando solo estructura (el "¿existe este id?" pertenece al resolve en cliente).
- **Retrocompatibilidad:** payload v2 ≙ `faculty: "fmat"` resuelto contra la `current` del momento (comportamiento actual), promovido a v3 al re-guardarlo; `/generador?c=…` redirige a `/generador/fac/fmat?c=…`.
- **`useWorkspace`:** cambia la frontera de datos, no la semántica del estado. Restore = query a `subjects`/`courses` de la versión del payload; toggle de materia = lectura `offerSubject` **async con cancelación** (clics rápidos exigen descartar respuestas obsoletas); cambio de versión en el selector = re-key completo del working set; el config y el caché se namespacean por facultad. Autosave, banner URL-vs-local y combinar/restaurar/guardar quedan conceptualmente igual.
- **UX nueva que exige el versionado:** un enlace con versión no-current debe resolver (por eso el manifiesto lista todas las versiones publicadas con su URL) y mostrarse honesto: badge de versión base + acción **migrar a current** que revalida ids y **reporta** materias descartadas, en lugar del filtrado silencioso actual.
- **Cierre con ADR-013:** los enlaces viven más que cualquier deploy y sus ids son slugs; la regla de slug es contrato cross-versión (fixtures; si cambia, se migra `shared_workspaces`). Las colisiones entre facultades ("estadística" en dos) son inocuas: los ids solo se comparan dentro de su `[offerKey, subjectId]`.

```mermaid
flowchart TD
  L["enlace ?c=abc1234"] --> RPC["RPC get_shared_workspace"]
  RPC --> P{"payload v2 o v3?"}
  P -->|v2 legacy| V2["faculty fmat · resolver contra current"]
  P -->|v3| V3["faculty y offerVersion anclados"]
  V3 --> M["manifest · url de esa version"]
  M --> C{"existe en IndexedDB?"}
  C -->|sí| RES["restore · validar ids contra las filas de la versión"]
  C -->|no| DL["descargar offer.json · cacheFill"]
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
      PARS["Parsers estáticos<br/>import dinámico · compilados en la app"]
    end
    subgraph GenUI["Generador /generador/fac/id"]
      CF["cacheFill<br/>normaliza oferta a stores"]
      WS2["useWorkspace<br/>consultas por índice"]
      GEN3["generator.ts<br/>lógica intacta"]
    end
    IDB[("IndexedDB<br/>caché por facultad y version")]
  end

  subgraph Vercel["Vercel Hobby · API routes"]
    IMPT["POST /api/offers/import<br/>valida · normaliza · sella"]
    MAN2["GET /api/manifest<br/>no-cache · ~300 B"]
    PUB["POST publish / setCurrent<br/>roles por facultad"]
  end

  subgraph Supabase["Supabase Free"]
    PG[("Postgres<br/>faculties · offers · audit")]
    ST[("Storage bucket offers<br/>público · Smart CDN · inmutable")]
  end

  IMP --> PARS
  IMP -->|CSV canónico + provenance| IMPT
  IMPT --> PG
  IMPT --> ST
  PUB --> PG
  MAN2 --> PG
  GenUI -->|manifiesto| MAN2
  GenUI -->|offer.json por URL inmutable| ST
  CF -->|escritura atómica por versión| IDB
  IDB -->|lecturas por índice| WS2
  WS2 -->|working set| GEN3
  SHEET -->|edición derivada| IMPT
```

Notas:

- **No hay bucket `raw` ni agente IA en v1.** El único artefacto que cruza la frontera es el CSV canónico.
- El parseo Excel ocurre **en el navegador del admin** (módulo estático cargado con import dinámico, opcionalmente en Web Worker): el crudo nunca se sube (ahorra egress, el tope de 50 MB y el cuerpo de 4.5 MB), y el servidor recibe exactamente lo mismo que en la ruta de importación manual: un CSV canónico. **Un solo endpoint de ingestión para ambos orígenes.**
- El servidor **valida siempre** (schema + reglas de negocio): el cliente no es confiable; la provenance enviada por el cliente es informativa y el servidor sella `importedBy/importedAt/checksum`.
- Los payloads se sirven **directamente desde Storage público** (paths inmutables por versión → hits del Smart CDN → egress cacheado de Supabase), no a través de funciones de Vercel (protects los 10 GB de Origin Transfer). El manifiesto sí va por función, pero es minúsculo y `no-cache`.

---

## 6. Flujos v1

### 6.1 Importación de CSV canónico (ruta universal)

```mermaid
sequenceDiagram
  autonumber
  actor Adm as Admin de facultad
  participant UI as Admin UI
  participant API as POST /api/offers/import
  participant VAL as Validator schemaVersion 1
  participant PG as Postgres offers
  participant ST as Storage offers

  Adm->>UI: arrastra CSV canónico y elige facultad y periodo
  UI->>UI: lee texto y aplica tope de 2 MB
  UI->>API: envía CSV mas provenance informativa
  API->>VAL: valida formato y reglas de negocio
  alt errores
    VAL-->>API: reporte por fila y columna
    API-->>UI: 422 con reporte detallado
    UI-->>Adm: muestra errores, nada se almacena
  else válido
    VAL-->>API: filas normalizadas
    API->>API: construye CommonOffer y checksum y sella provenance
    API->>PG: INSERT offer status imported con parentOffer si deriva
    API->>ST: PUT offers fac periodo seq_fecha offer.json inmutable
    API-->>UI: 201 con resumen de la versión
    UI-->>Adm: versión nueva en el selector y hoja en lectura
  end
  Adm->>UI: publicar o marcar current
  UI->>API: publish o setCurrent con rol de facultad
  API->>PG: UPDATE estado y flag current único por facultad y periodo
```

### 6.2 Excel de facultad con parser estático

```mermaid
sequenceDiagram
  autonumber
  actor Adm as Admin de facultad
  participant UI as Admin UI
  participant PRS as parser estático fmat vN
  participant API as POST /api/offers/import

  Adm->>UI: elige xlsx de la facultad
  UI->>PRS: import dinámico del módulo compilado
  UI->>PRS: parse del workbook en cliente
  PRS-->>UI: CSV canónico en memoria mas avisos
  UI-->>Adm: vista previa y reporte de filas omitidas
  Adm->>UI: confirmar importación
  UI->>API: CSV canónico mas provenance parser fmat parsingVersion N y sha256 del xlsx
  Note over API: desde aquí, idéntico a 6.1<br/>validación server-side es la fuente de verdad
  API-->>UI: versión creada o 422 con reporte
```

Facultades sin fuente estructurada (Arquitectura: PDF/PNG) simplemente usan 6.1 con un CSV producido fuera del sistema; no existe parser ni crudo que almacenar.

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

  Est->>GEN: abre generador de facultad
  GEN->>MAN: manifiesto de facultad y periodo
  MAN-->>GEN: current y checksum y urls de versiones
  GEN->>IDB: meta de facultad y version current
  alt meta cacheada y checksum igual
    IDB-->>GEN: stores listos para consultar
  else sin caché o checksum distinto
    GEN->>ST: GET offer.json por url inmutable
    ST-->>GEN: payload CommonOffer
    GEN->>GEN: verifica checksum
    GEN->>CF: cacheFill en una transacción
    CF->>IDB: escribe offers subjects courses con ids slugs y minutos derivados
    CF->>IDB: evicta versiones antiguas no current
  end
  GEN->>IDB: lecturas por índice del working set
  IDB-->>GEN: filas subjects y courses
  GEN->>ENG: working set con sesiones anidadas y pines
  ENG-->>GEN: combinaciones sin choques
```

---

## 7. Ciclo de vida de una oferta (v1)

```mermaid
stateDiagram-v2
  [*] --> Importing : CSV canónico recibido
  Importing --> Rejected : validación con errores por fila
  Rejected --> [*] : nada se almacena
  Importing --> Imported : válido, sellado y almacenado
  Imported --> Imported : derivar edición manual con audit log
  Imported --> Published : publicar
  Published --> Current : flag current por facultad y periodo
  Current --> Superseded : nueva current
  Published --> Superseded : se publica otra sin haber sido current
  Superseded --> [*]
```

Reglas:

- **Inmutabilidad:** ninguna versión almacenada se edita en lugar. Corregir = derivar una versión nueva con `parentOffer` y audit log celda a celda. El "lock" del boceto se conserva como inmutabilidad del origen, no como bloqueo del dato.
- **Un solo `current`** por `(facultad, periodo)`; el cambio es atómico, requiere rol de la facultad y queda auditado.
- **Rechazo no crea versión:** un import inválido devuelve reporte y no toca storage ni Postgres.

---

## 8. Modelo de datos v1

```mermaid
erDiagram
  FACULTY ||--o{ OFFER : publica
  OFFER ||--o{ COURSE : contiene
  COURSE ||--o{ SESSION : tiene
  OFFER ||--o{ AUDIT_EVENT : registra

  FACULTY {
    string id PK
    string name
    string roles
  }
  OFFER {
    string id PK
    string facultyId FK
    string periodCode
    int seq
    string offerDate
    string status
    boolean isCurrent
    string schemaVersion
    string checksum
    jsonb provenance
    string parentOfferId FK
    string storageKey
    string notes
  }
  COURSE {
    string id PK
    string offerId FK
    string subject
    string group
    string professor
    string type
    string programs
    string semesters
    int credits
    string modality
    string location
  }
  SESSION {
    string id PK
    string courseId FK
    string day
    string start
    string end
    string room
  }
  AUDIT_EVENT {
    string id PK
    string offerId FK
    string user
    string at
    string field
    string oldValue
    string newValue
  }
```

- `provenance` (jsonb) carga N5: `kind`, `parserId`, `parsingVersion`, `sourceName`, `sourceSha256`, warnings. No hay tabla de parsers: el registro de parsers es **código estático** (§9).
- `parentOfferId` materializa la derivación estilo git; el diff entre versiones se **computa** entre snapshots (clave `subject+group+professor+session`) + audit log: nunca se reprocesa nada.
- El payload JSON completo vive en Storage (`storageKey`); Postgres guarda metadatos y relaciones para consultar sin descargar payloads.

---

## 9. Parsers estáticos y `parsingVersion`

Los parsers son módulos TypeScript compilados dentro de la app. No hay registro dinámico, no hay runtime dedicado, no hay sandbox: hay código con versiones.

```text
src/lib/parsers/
  registry.ts        -> PARSERS: Record<facultyId, ParserModule>
  fmat/v3.ts         -> parse(workbook): CanonicalCSV + avisos
  fmat/v4.ts         -> (cuando el formato fuente cambie)
  psic/v1.ts         -> ...
src/lib/parsers/__fixtures__/   -> xlsx históricos + CSV esperado por versión (jest)
```

```mermaid
flowchart LR
  A["cambia el formato fuente<br/>de una facultad"] --> B["nuevo módulo<br/>parsers/fac/vN+1.ts"]
  B --> C["fixtures jest en verde<br/>vN y vN+1"]
  C --> D["deploy · recompilación"]
  D --> E["PARSERS expone<br/>parsingVersion N+1"]
  E --> F["imports nuevos sellan<br/>provenance con N+1"]
  E --> G["versiones antiguas intactas<br/>historial por parsingVersion"]
```

Propiedades:

- **Bump manual y explícito:** `parsingVersion: 1 → cambio → recompilación → parsingVersion: 2`, tal como ya ocurre hoy con el deploy de la app.
- **Ejecución en el cliente admin** con import dinámico (solo la ruta `/admin` paga el bundle de ExcelJS); opcionalmente Web Worker para no bloquear la UI.
- **Salida = CSV canónico en memoria:** el parser no escribe en storage ni habla con el servidor; entrega al mismo flujo de 6.1. Un solo camino de ingestión para todos los orígenes.
- **Regresión barata:** los fixtures jest por versión sustituyen al "parser management" pesado: un parser nuevo solo se mergea si reproduce las salidas esperadas de los crudos históricos.
- **Ofertas viejas no se regeneran:** si se desea reparsear una oferta con un parser nuevo, es una versión derivada explícita con provenance del parser nuevo.

---

## 10. ¿Un servicio por facultad? No: registro + un servicio

La pregunta del boceto (`FmatOfferService`, `PsicOfferService`, `ArchOfferService`, `FCAOfferService`) se responde con números: con 10 facultades, la opción A son 10 clases con los mismos ~6 métodos (`createOffer`, `derive`, `validate`, `publish`, `setCurrent`, `getManifest`); cada cambio transversal (un campo nuevo en el manifiesto, una regla de validación, auditoría) toca 10 archivos y 10 suites de tests, y la deriva entre copias es inevitable.

¿Qué varía realmente por facultad?

1. Su **parser estático** (o ninguno): una función pura en el mapa `PARSERS`.
2. Su **config**: nombre y roles (los prefijos de storage se derivan del id). Los periodos no son config: todas las facultades comparten el calendario semestral de la universidad (constante global `PERIODS`).
3. Eventuales matices de validación futuros: datos, no código de servicio.

Todo eso es **dato de configuración**, no comportamiento. Por tanto:

```mermaid
flowchart TB
  subgraph A["Opción A · un servicio por facultad (descartada)"]
    direction LR
    PA["SchoolOfferProvider"] --> S1["FmatOfferService"]
    PA --> S2["PsicOfferService"]
    PA --> S3["ArchOfferService"]
    PA --> S4["FCAOfferService"]
    PA --> S5["... hasta 10 servicios clonados"]
  end
  subgraph B["Opción B · registro + servicio único (adoptada)"]
    direction LR
    FT[("tabla faculties<br/>10 filas de config")] --> RG["FacultyRegistry<br/>resolve facultyId"]
    PM2["PARSERS estático<br/>facultad a función pura"] --> RG
    RG --> OS2["OfferService único<br/>import · derive · validate<br/>publish · setCurrent · manifest"]
    OS2 --> ST2[("Postgres y Storage")]
  end
```

- `SchoolOfferProvider` sobrevive solo como **resolvedor delgado** (`resolve(facultyId) → FacultyContext {config, parser?}`), no como abanico de servicios.
- La config vive en la **tabla `faculties`**: agregar una facultad *sin parser* (solo importación de CSV) no requiere deploy; agregar una *con parser* sí (es código), y eso es correcto.
- Un servicio dedicated por facultad se justificaría únicamente si alguna facultad necesitara un comportamiento genuinamente distinto (p. ej. integrarse a un API externo); hoy ninguna lo necesita.

---

## 11. Hallazgos y riesgos v1

Severidad: **A** = resolver antes de construir · **B** = durante la construcción · **C** = endurecimiento.

| # | Sev | Hallazgo | Recomendación |
|---|---|---|---|
| H1 | A | La validación server-side es la única fuente de verdad; la provenance del cliente (sha256, parsingVersion) es informativa | El servidor sella `importedBy/importedAt/checksum`; nunca confiar en hashes client-side para decisiones |
| H2 | A | Cuerpo de request de 4.5 MB en Vercel Hobby | Tope cliente de ~2 MB con mensaje claro + guarda server-side (413); un CSV canónico real cabe 3–6× |
| H3 | A | Supabase Free pausa el proyecto tras ~1 semana de inactividad | Cron diario de Vercel (Hobby permite 1/día) que consulte el manifiesto como keepalive; monitorear email de aviso de pausa |
| H4 | B | ExcelJS en el navegador del admin: memoria y UI bloqueada con xlsx grandes | Import dinámico solo en `/admin`, Web Worker, tope de ~15 MB de archivo con error amigable |
| H5 | B | Egress de Supabase (5 GB cacheados) si los payloads se descargan por cliente en cada visita | Paths inmutables por versión (CDN cachea) + IndexedDB con checksum: ~1 descarga por cliente por versión; manifiesto minúsculo por función |
| H6 | B | Sin backups en Supabase Free | Versiones inmutables en Storage + CSV/fixtures en el repo como respaldo de facto; script de export documentado |
| H7 | B | `schemaVersion` debe existir desde el día 1 aunque hoy valga `"1"` | Validador la exige; el manifiesto la expone; migraciones de esquema = adaptadores de lectura en v2 |
| H8 | B | Edición de hoja sin auditoría rompería la trazabilidad de derivadas | Audit log celda a celda en `AUDIT_EVENT`; vista de diff = diff computado entre snapshots + audit |
| H9 | C | Roles por facultad ausentes harían que cualquier admin marque `current` en otra facultad | RLS de Supabase por rol de facultad desde v1 (es barato); `setCurrent` y `deprecate` siempre auditados |
| H10 | C | Sin fixtures, un cambio de parser se valida solo con el archivo del día | Fixtures jest por `parsingVersion` con crudos históricos y salida esperada (§9) |
| H11 | C | Licencia Hobby es no comercial | Documentar; si Kiin se monetiza o la escuela lo adopta formalmente, el upgrade a Pro es el camino previsto |
| H12 | C | El selector del generador debe distinguir estados | `current` destacado, `published` consultables, `superseded` ocultas salvo enlace explícito con `offerVersion` |
| H13 | C | Celdas multi-rango (varias sesiones el mismo día) en fuentes FMAT, extremadamente raras, no representables en el CSV ancho v1 | Validador las rechaza con reporte por fila (sin truncado silencioso); soporte diferido a v2 según ADR-012; si un caso urgente aparece, se resuelve caso por caso con la facultad |

---

## 12. Preguntas de los bocetos, respondidas para v1

**"¿Es necesario un servicio por facultad? Con 10 facultades, ¿cómo luciría?"**
No. 10 servicios = 10 copias del mismo código con deriva garantizada. Lo que varía por facultad es config (tabla `faculties`) y una función pura (su parser estático). Un solo `OfferService` + `FacultyRegistry` escala a 10, 20 o 30 facultades sin tocar código de servicio (§10).

**"¿Dónde viven los parsers y cómo se versionan?"**
Como módulos TypeScript estáticos compilados en la app (`src/lib/parsers/{fac}/vN.ts`). `parsingVersion` sube con cambio de código + recompilación + deploy; los fixtures jest son la puerta de entrada; la provenance de cada oferta registra qué `parsingVersion` la produjo (§9).

**"¿Y los PDF/PNG de Arquitectura?"**
En v1 no hay crudos dentro del sistema: Arquitectura importa su CSV canónico por la ruta universal (6.1). Cómo se produjo ese CSV (IA, OCR, transcripción manual) queda fuera del alcance y fuera de la infraestructura; cuando exista el pipeline IA en v2, su salida será *también* un CSV canónico que entra por el mismo endpoint.

**"¿Guardamos los archivos crudos?"**
No en v1 (no hay bucket `raw`). La provenance conserva `sourceName` y `sourceSha256` como rastro informativo. Consecuencia aceptada: no habrá reprocesamiento forense; a cambio, cero costo de storage/egress y cero superficie de datos no validados. El diff entre versiones se computa entre snapshots almacenados, igual que antes.

**"¿El lock de edición si se usó parser?"**
Se conserva como **inmutabilidad de la versión importada**: la hoja abre en lectura con el reporte al lado; corregir deriva una versión nueva editable con audit log. Ni el output del parser ni el CSV importado se alteran silenciosamente.

**"¿Cómo sabemos qué cambió entre versiones?"**
Diff computado entre snapshots canónicos (clave `subject+group+professor+session`) superpuesto con el audit log de ediciones interactivas. Nunca se reprocesan orígenes para detectar cambios.

---

## 13. ADRs del incremento v1

| ADR | Decisión |
|---|---|
| ADR-001 | El CSV canónico con `schemaVersion` es el único contrato de ingestión; todo origen converge a él |
| ADR-002 | Versiones de oferta inmutables; correcciones como derivadas con `parentOfferId` y audit log; diff computado entre snapshots |
| ADR-003 | Parsers estáticos compilados en la app con `parsingVersion` de bump manual; fixtures jest como gate; sin runtime dedicado |
| ADR-004 | El parseo Excel corre en el cliente admin y produce CSV canónico en memoria; un solo endpoint de ingestión (`/api/offers/import`) para todos los orígenes |
| ADR-005 | La validación server-side (schema + reglas de negocio) es la fuente de verdad; provenance client-side es informativa |
| ADR-006 | Un `current` por `(facultad, periodo)`; manifiesto con checksum como mecanismo de invalidación de caché |
| ADR-007 | IndexedDB como caché cliente por `(facultad, offerVersion)` con verificación de checksum y evicción LRU |
| ADR-008 | Un solo `OfferService` + `FacultyRegistry` (config en tabla `faculties` + mapa estático `PARSERS`); sin servicios por facultad |
| ADR-009 | Crudos e IA/OCR fuera de v1: el sistema solo ve CSV canónico; el pipeline IA de v2 entrará por el mismo endpoint |
| ADR-010 | Rutas inmutables en Storage `offers/{fac}/{periodo}/{seq}_{fecha}/offer.json`, servidas públicas vía Smart CDN; Postgres guarda metadatos |
| ADR-011 | La infraestructura gratuita (Vercel Hobby + Supabase Free) limita el diseño: keepalive cron diario, topes de cuerpo y tamaño, payloads por CDN de Storage, sin proxear payloads por funciones |
| ADR-012 | **Representaciones canónicas y sus roles:** CSV ancho como interchange (se conserva: una fila por grupo, legible en Excel y en la hoja del admin), JSON solo como formato de alambre, IndexedDB como motor de consultas (sesiones anidadas + índices multiEntry, sin joins ni store de sesiones), hoja del admin como proyección reversible `díaN/aulaN`. Alternativas descartadas por dominadas: JSON-dentro-de-CSV (escapado sin legibilidad humana) y CSV largo (redundancia y ruido visual en la edición manual). **Supuesto v1:** ≤ 1 sesión por (curso, día); celdas multi-rango (saltos de línea/`\r` del Excel FMAT, casos extremadamente raros) se rechazan con reporte por fila, sin truncado silencioso; soporte diferido a v2 |
| ADR-013 | **No existe un objeto `Catalog` en runtime:** la normalización oferta→filas ocurre una sola vez por versión dentro de `cacheFill`; los row types de IDB (`CourseRow`/`SubjectRow` con `sessions` anidadas y `startMinutes`/`endMinutes` derivados) son el input del motor, que conserva su algoritmo con la frontera renombrada. La regla de slug de los ids (`subjectId`, `professorKey`, `courseId`) es parte del contrato porque `WorkspaceConfig` y los enlaces cortos la consumen: cambiarla exige migración de enlaces, se congela con fixtures |

---

## 14. Roadmap del incremento

| Fase | Entregable | Criterio de aceptación |
|---|---|---|
| F1 | Schema canónico + `Validator` + esquema Postgres/Storage + `POST /api/offers/import` + `GET /api/manifest` | Un CSV canónico FMAT real importa, valida y queda servido por URL inmutable con manifiesto legible |
| F2 | Admin v1: importación con reporte de errores, selector de versiones, hoja en lectura, derivación editable con audit log, publish/setCurrent con roles | Una corrección manual produce `v_n+1` con diff visible; la anterior queda intacta |
| F3 | Parsers estáticos (fmat) en cliente admin con preview y fixtures jest; tabla `faculties`; rutas multi-facultad | Un xlsx FMAT real produce el mismo CSV canónico que la importación manual; una facultad sin parser opera solo con CSV |
| F4 | Generador multi-facultad: manifiesto + IndexedDB + cache-fill normalizado (sin `Catalog` en runtime, ADR-013); renombrado de la frontera de `generator.ts` a row types; enlaces cortos con `offerVersion` | El generador consume `current` desde caché y solo redescarga cuando cambia el checksum; combinaciones idénticas al build actual; fixtures de slug congelan los ids |
| F5 | Endurecimiento: keepalive cron, RLS por facultad, auditoría de `setCurrent`, observabilidad de cuotas (egress, invocaciones) | Una semana sin tráfico humano no pausa el proyecto; un import inválido no escribe nada |

**v2 (diferido):** pipeline IA/OCR con quarantine y gate de revisión, bucket `raw` con provenance fuerte, UI de gestión de parsers, soporte multi-sesión por día (ADR-012) y limpieza final de los tipos legacy `Catalog*`.

---

## 15. Modelo de datos del cliente: IndexedDB como motor de consultas, no solo caché

Principio rector: **delegar a IndexedDB la recuperación; dejar a TypeScript la combinatoria.** IndexedDB no tiene joins ni predicados arbitrarios: ofrece claves, rangos de clave e índices. Las consultas del generador tienen formas estables y esas formas son los índices.

### 15.1 Cuatro representaciones del mismo dato, cada una con su rol

| Representación | Forma | Rol |
|---|---|---|
| CSV canónico | plana (`Lunes, Aula lunes…`) | interchange con el exterior (Excel oficial, importación manual) |
| CommonOffer JSON | anidada (`sessions[]`) | contrato de red y almacenamiento en Supabase |
| Registros IndexedDB | documentos estructurados + índices | motor de consultas y caché del cliente |
| Hoja del admin | proyección plana (`día1…día5`) | vista humana de edición |

Ninguna representación imita a las otras: los conversores ya existen en las fronteras (normalizador de importación, proyector de hoja y su inversa). Las columnas `díaN/aulaN` son un artefacto de la planeza del CSV y de la rejilla humana, **nunca del almacenamiento**. En IndexedDB no se guarda "JSON": se guardan objetos JS vía structured clone; el JSON es solo el formato de alambre.

```mermaid
flowchart LR
  CSV2["CSV canónico<br/>plano · interchange"] -->|normalizador en import| CO2["CommonOffer<br/>sessions anidadas · contrato"]
  CO2 -->|cache fill · una transacción| IDB2[("IndexedDB<br/>offers · subjects · courses<br/>con indices")]
  IDB2 -->|lecturas por indice| WS2B["working set en memoria"]
  WS2B --> ENG2["generator.ts<br/>choques y backtracking"]
  CO2 -->|proyeccion al render| SHEET2["hoja del admin<br/>columnas dia1 a dia5"]
  SHEET2 -->|conversor inverso al guardar| CO2
```

### 15.2 Esquema v1 de IndexedDB

| Store | Clave | Índices | Uso |
|---|---|---|---|
| `offers` | `[faculty, versionId]` | — | metadatos de caché: checksum, status, url (manifiesto cacheado) |
| `subjects` | `[offerKey, subjectId]` | `byOffer` | sidebar: materias con profesores y metadatos |
| `courses` | `[offerKey, courseId]` | `offerSubject` `[offerKey, subjectId]` · `offerPrograms` multiEntry · `offerProfessor` `[offerKey, professorKey]` · `offerDays` multiEntry · `offerDayStart` multiEntry compuesto `[[dia, minInicio], …]` | grupos con `sessions[]` anidadas |

- `sessions` vive **anidado** en el curso, con `startMinutes`/`endMinutes` precomputados (ADR-013): leer un grupo trae sus sesiones listas para el motor, sin lecturas extra y sin joins (que IDB no tiene).
- Las consultas *por sesión* se resuelven con índices multiEntry derivados (`days`, `dayStartKeys`), no con un store separado: un store `sessions` obligaría a reconstruir curso+sesiones con un join manual en TS.
- El cache fill escribe `offers`+`subjects`+`courses` en **una transacción** (todo o nada) y evicta versiones antiguas con rangos de clave, no sobrescribiendo un blob único.

### 15.3 Operación actual → operación v1

| Hoy (TS sobre JSON parseado de localStorage) | v1 (IndexedDB) |
|---|---|
| `JSON.parse` del catálogo completo en cada arranque | cache fill una vez por versión; arranque = lecturas por rango/índice |
| `subjects.filter(pe intersección)` | unión de `offerPrograms.getAll(pe)` por PE seleccionado |
| `groups.filter(subjectId === x)` | `offerSubject.getAll(only([ok, x]))` |
| `groups.filter(professor === p)` | `offerProfessor`, o filtro TS sobre el resultado ya pequeño |
| "grupos que cursan el día X" (días libres) | `offerDays.getAll(x)` y diferencia, o TS sobre el working set |
| Choques, backtracking, orden | **sin cambio**: TS sobre el working set en memoria |
| Evicción: una clave sobrescrita | `delete(IDBKeyRange.bound(…))` sobre versiones viejas |

Frontera honesta: los choques y el backtracking son CPU sobre un conjunto de trabajo pequeño (decenas de grupos con sus sesiones en memoria); ningún motor de almacenamiento los haría mejor. IndexedDB no reemplaza al generador: lo alimenta sin parsear blobs y sin escaneos completos.

### 15.4 Sesiones y hoja del admin

- La hoja renderiza fila=curso con columnas `día1…día5 / aula1…aula5` como **proyección** de `sessions[]`; al guardar aplica el conversor inverso y envía una versión derivada al servidor. El storage (IDB o Supabase) nunca tiene columnas `díaN`. Aplica el supuesto v1 de §4.4 (ADR-012): ≤ 1 sesión por (curso, día); las celdas multi-rango se rechazan en el import y nunca llegan al store ni a la hoja.
- El mismo códec plano↔anidado sirve para: importación de CSV oficial, exportación CSV y hoja del admin. Un solo conversor, tres superficies.
- La edición local previa al guardado es estado del componente, no de IndexedDB: IDB del admin es caché de lectura como en el generador.

---

## 16. Conclusión

El incremento v1 queda acotado a lo que la infraestructura gratuita sostiene y a lo que el producto necesita para operar multi-facultad: un contrato canónico único, un endpoint de ingestión único, parsers como código versionado, un servicio único con registro de facultades, y caché cliente con invalidación por checksum. Cada elemento descartado (crudos, IA, runtime de parsers, servicios por facultad) se descartó por costo en cuotas o por duplicación de código, no por falta de valor: todos reaparecen en v2 entrando por las mismas costuras (el CSV canónico y el registry), sin reescribir lo construido.




---

Este documento fue generado producto de la conversación que se muestra compactada aquí:

  Objective
  User is designing Kiin's multi-faculty redesign (academic-offer ingestion, canonical data contracts, versioned offers, IndexedDB-backed generator) and wants a living Markdown design-review document with Mermaid diagrams that records architecture, contracts, ADRs and scope decisions.
  Requirements
  First increment (v1) must fit free infra: Vercel Hobby + Supabase Free plans only.
  No dedicated parser execution environment: parsers are static TypeScript modules compiled into the app; version bump = code change + recompile + deploy (parsingVersion).
  v1 handles NO raw files (PDF/PNG/XLSX upload to server) and NO AI/OCR pipeline: all ingestion is canonical CSV import; Excel parsing (FMAT only) runs client-side in the admin browser producing canonical CSV.
  No per-faculty services; single OfferService + faculty registry (answer to "10 facultades" question).
  IndexedDB is the client query engine (not just cache); generator data operations must move from TypeScript-over-localStorage to IDB.
  All university faculties share semester periods: no per-faculty period rules (periods = global constant PERIODS).
  Explanations and doc updates in Spanish.
  Decisions
  Canonical contract = wide CSV (keep current shape, one row per group, day columns); JSON-in-CSV and long/tidy CSV rejected as dominated options (ADR-012).
  v1 assumption: ≤1 session per (course, day); multi-range cells ("12:00-14:00 \n 15:00 - 17:00", \r from Excel→CSV) detected and rejected with row-level report, never silently truncated; resolution deferred to v2.
  Three versioning axes: schemaVersion (canonical contract, "1" from day 1), parsingVersion (per-faculty parser code), offerVersion ({seq}_{fecha} data version per faculty+period).
  Offers immutable; corrections as derived versions with parentOfferId + cell-level audit log; diffs computed between stored snapshots; never reprocess originals to detect changes (ADR-002).
  Parsed/imported versions read-only in the sheet; editing derives a new version (replaces the sketch's hard "edition is locked").
  Single ingestion endpoint POST /api/offers/import for ALL origins; server-side Validator (schema + business rules) is the only source of truth; client provenance (sha256, parsingVersion) is informative only (ADR-004/005).
  One current per (faculty, period); Manifest (≈300 B, no-cache) with checksums is the cache-invalidation mechanism (ADR-006); IndexedDB keyed by (faculty, offerVersion) with checksum verify + LRU (ADR-007).
  faculties table reduced to id, name, roles; PARSERS static map in code; periods global constant (no periodRule/labels fields).
  Payloads served from public Supabase Storage immutable paths via Smart CDN (cached egress); never proxied through Vercel functions (protects 10 GB Origin quota); daily Vercel cron keepalive prevents Supabase pause (ADR-010/011).
  No Catalog object at runtime: normalization happens once per version inside cacheFill; IDB row types (CourseRow/SubjectRow, sessions[] nested with precomputed minutes) are the generator input; generator.ts algorithm unchanged, only field renames (ADR-013).
  Slug rule for derived ids (subjectId, professorKey, courseId) is part of the contract (WorkspaceConfig + short links store them); frozen with fixtures.
  Short links: WorkspaceConfig v3 adds faculty + concrete offerVersion (+ period anchor; full anchor is (faculty, period, offerVersion)); legacy v2 = fmat resolved against current; /generador?c= redirects to /generador/fac/fmat?c=; non-current resolution shows badge + "migrate to current".
  IDB schema: stores offers (keyPath ["faculty","versionId"]), subjects (["offerKey","subjectId"], index byOffer), courses (["offerKey","courseId"], indexes offerSubject, offerProfessor, offerPrograms multiEntry, offerDays multiEntry, offerDayStart multiEntry compound [[day, startMinutes]]); no sessions store, no joins.
  Work State
  Completed
  revision-diseno-kiin.md written, then fully rewritten for the v1 re-scoping (free infra, static parsers, CSV-only ingestion), now at 16 sections, ADR-001 through ADR-013, 11 Mermaid diagrams all validated.
  Mermaid syntax bug fixed (GEN -. text .-> DS → GEN -.->|descarga offer.json| DS); validation method established: POST each block as text/plain to https://kroki.io/mermaid/svg, expect HTTP 200; repeated after every doc change (last run: blocks 1–11 OK).
  §4.4 (CSV grammar + multi-session deferral), §4.5 (short links/useWorkspace impact), §15 (IndexedDB as query engine), ADR-012/013 added.
  Verified real Vercel/Supabase free limits via web search (Dec 2026): Hobby — 300 s function duration, 2 GB, 4.5 MB body, 100 GB Fast Data / 10 GB Fast Origin transfer, cron max once/day, non-commercial; Supabase Free — 500 MB DB, 1 GB storage (50 MB max upload), 5 GB egress + 5 GB cached, pause after ~1 week inactivity, no backups.
  Confirmed generator.ts boundary from repo (consumes groups with slots {day, startMinutes, endMinutes, room}, credits, days) supporting the adapter-dissolution decision.
  Concept explanations delivered in chat: manifiesto, provenance, Data vs Origin transfer, fixtures (golden files), Validator/schemaVersion, faculties-table vs PARSERS split, all-CSV-imports-pass-validator.
  Active
  None in progress; the doc reflects the latest agreed design. Conversation is in Q&A/refinement mode on the design.
  Blocked
  (none)
  Next Move
  No explicit pending request; await user's next design question or ask if they want v1 implementation started (roadmap F1: schema canónico + Validator + Postgres/Storage layout + import/manifest endpoints).
  If short links move forward: formalize WorkspaceConfig v3 payload shape (faculty, period, offerVersion fields) and RPC create_shared_workspace v2/v3 acceptance.
  Re-run the kroki validation loop after any future Mermaid edit (established workflow).
  Relevant Files
  C:\Users\rodri\OneDrive\OneDrive - Documents\Default Project\revision-diseno-kiin.md: the design-review deliverable (v1 scope, contracts N1–N5, ADR-001–013, IDB schema, roadmap F1–F5, 11 validated diagrams).
  C:\Users\rodri\Desktop\Kiin\docs\arquitectura.md: current (pre-redesign) architecture doc; source of existing contracts C0–C6 and sequences.
  C:\Users\rodri\Desktop\Kiin\src\lib\catalog\types.ts: Catalog/CatalogSubject/CatalogGroup/CatalogSlot types being replaced by CommonOffer row types.
  C:\Users\rodri\Desktop\Kiin\src\app\generador\lib\generator.ts: combinatorial engine whose input boundary justifies ADR-013.
  C:\Users\rodri\Desktop\Kiin\src\lib\catalog\catalog.ts: today's ExcelJS server-side catalog parser to be superseded by static per-faculty parsers.
  Important Context
  Reference repo is C:\Users\rodri\Desktop\Kiin (Next.js App Router + Pages API, Supabase shared_workspaces RPCs with 7-char codes, localStorage kiin-workspace-v2, in-memory catalog cache); workspace itself is not a git repo; doc changes are uncommitted files.
  Official FMAT Excel columns (canonical CSV headers): Tipo, Asignatura, Grupo, Programa (PE), Semestre, Horas a la semana, Modalidad, Créditos, Lugar, Nombre(s), Apellidos, Lunes, Aula lunes…Viernes, Aula viernes.
  Mermaid renderer quirks encountered: A -. text .-> B is rejected by many renderers (use -.->|text|); labels with {braces}, cylinders [("…")], <--> and <br/> are fine.
  offerVersion format {seq}_{YYYY.MM.DD} (e.g. 5_2026.12.22), seq counted per faculty+period; storage paths offers/{fac}/{periodo}/{seq}_{fecha}/offer.json.
  Error vs warning semantics at import: structural errors reject whole import (no version created); inconsistencies (e.g. weeklyHours ≠ session sum) pass as disclosed provenance.warnings.
  The design dialogue is conducted in Spanish; doc and replies should stay in Spanish.