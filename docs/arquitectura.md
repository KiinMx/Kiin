# Arquitectura y flujos de Kiin

Documentación actualizada del generador después de la migración al catálogo unificado, los enlaces cortos con Supabase y los recorridos con Driver.js.

> Última actualización: 3 de diciembre de 2026.

---

## 1. Vista general

Kiin usa **App Router** para la interfaz y mantiene **Pages Router** únicamente para las dos API routes del catálogo.

```mermaid
flowchart TB
  subgraph Cliente["Navegador · Next.js App Router"]
    Page["/generador<br/>page.tsx"]
    Workspace["Workspace.tsx"]
    Sidebar["Sidebar<br/>SubjectCard · SelectionCard"]
    Toolbar["Toolbar"]
    Schedule["ScheduleGrid"]
    Summary["SummaryPanel"]
    MobileNav["MobileNav"]
    Tours["Driver.js<br/>useGuidedTour · useSelectionTour"]
    Hook["useWorkspace<br/>estado y persistencia"]
    Libs["lib<br/>catalogClient · generator<br/>urlState · shortLinks · ics · colors"]
    Storage[("localStorage")]
    Clipboard["Clipboard API"]
  end

  subgraph Servidor["Servidor Next.js"]
    CatalogAPI["/api/catalog<br/>Pages Router"]
    VersionAPI["/api/version<br/>Pages Router"]
    Catalog["lib/catalog/catalog.ts<br/>ExcelJS + caché en memoria"]
    Data[("public/data/*.xlsx")]
  end

  subgraph Supabase["Supabase · Postgres"]
    CreateRPC["RPC create_shared_workspace"]
    ReadRPC["RPC get_shared_workspace"]
    Shares[("shared_workspaces")]
  end

  Page --> Workspace
  Workspace --> Sidebar
  Workspace --> Toolbar
  Workspace --> Schedule
  Workspace --> Summary
  Workspace --> MobileNav
  Workspace --> Tours
  Workspace --> Hook

  Hook --> Libs
  Hook --> Storage
  Hook --> Clipboard
  Libs --> CatalogAPI
  Libs --> VersionAPI
  Libs --> CreateRPC
  Libs --> ReadRPC

  CatalogAPI --> Catalog
  VersionAPI --> Catalog
  Catalog --> Data

  CreateRPC --> Shares
  ReadRPC --> Shares
```

### Capas

| Capa | Responsabilidad | Archivos principales |
|---|---|---|
| Rutas | Composition de páginas y endpoints | `src/app/generador/page.tsx`, `src/pages/api/catalog.ts`, `src/pages/api/version.ts` |
| Workspace | Estado, restauración, generación y acciones | `src/app/generador/Workspace.tsx`, `hooks/useWorkspace.ts` |
| UI | Sidebar, tarjetas, toolbar, calendario, resumen y modales | `src/app/generador/components/` |
| Dominio del generador | Backtracking, conflictos, métricas y orden | `lib/generator.ts` |
| Catálogo | Lectura del Excel y modelo tipado | `src/lib/catalog/catalog.ts`, `src/lib/catalog/types.ts` |
| Persistencia local | Estado serializable y URLs legacy | `lib/urlState.ts` |
| Persistencia remota | Enlaces cortos con Supabase | `lib/shortLinks.ts`, `supabase/migrations/` |
| Onboarding | Tours contextuales | `hooks/useGuidedTour.ts`, `hooks/useSelectionTour.ts` |

---

## 2. Modelo de datos

### Catálogo en el cliente

```mermaid
erDiagram
  CATALOG ||--o{ CATALOG_SUBJECT : contiene
  CATALOG_SUBJECT ||--o{ CATALOG_GROUP : oferta
  CATALOG_GROUP ||--o{ CATALOG_SLOT : tiene

  CATALOG {
    string version
    string periodLabel
    string filename
    datetime generatedAt
    string_list pes
  }

  CATALOG_SUBJECT {
    string id PK
    string name
    string searchText
    string type
    string modality
    number credits
    number_list semesters
    string_list pes
    string_list professors
  }

  CATALOG_GROUP {
    string id PK
    string subjectId FK
    string group
    string professor
    string professorKey
    string type
    string modality
    string location
    number weeklyHours
    number_list semesters
    string_list pes
  }

  CATALOG_SLOT {
    string day
    string start
    string end
    number startMinutes
    number endMinutes
    string room
  }
```

### Estado de una selección

```mermaid
flowchart LR
  A["WorkspaceConfig<br/>versión 2"] --> B["pes: string[]"]
  A --> C["subjects: string[]"]
  A --> D["pinned: string[]"]
  A --> E["pinnedProfessors: Record<string, string>"]
  A --> F["k: number"]
  A --> G["conflicts: boolean"]
  A --> H["freeDays: Day[]"]
  A --> I["sort: SortStrategy"]
```

### Supabase

```mermaid
erDiagram
  SHARED_WORKSPACES {
    text id PK
    jsonb payload
    timestamptz created_at
  }
```

Notas de seguridad:

- La tabla `public.shared_workspaces` tiene RLS activado y **no** está expuesta a `anon`/`authenticated`.
- El acceso ocurre solo por dos funciones `SECURITY DEFINER`:
  - `create_shared_workspace(payload jsonb)` valida el payload y genera un código de 7 caracteres `[a-z0-9]`.
  - `get_shared_workspace(share_id text)` devuelve un único payload por código exacto.
- El código es público por diseño; no se puede listar la tabla desde el Data API.

---

## 3. Secuencia: carga inicial y restauración

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant P as /generador
  participant W as Workspace
  participant H as useWorkspace
  participant C as catalogClient
  participant V as /api/version
  participant A as /api/catalog
  participant D as catalog.ts
  participant X as Excel
  participant S as Supabase RPC
  participant L as localStorage

  U->>P: Abre /generador
  P->>W: Renderiza Workspace
  W->>H: Inicializa estado
  H->>C: loadCatalog()
  C->>V: GET /api/version
  V->>D: Lee el Excel más reciente
  D-->>V: versión del archivo
  V-->>C: versión
  C->>L: Busca catálogo cacheado de esa versión

  alt Catálogo en caché
    L-->>C: Catálogo serializado
  else Sin caché
    C->>A: GET /api/catalog
    A->>D: getCatalog()
    D->>X: workbook.xlsx.readFile()
    D->>D: Parsea filas, grupos y horarios
    D->>D: Construye catálogo y estadísticas
    D-->>A: Catalog
    A-->>C: JSON
    C->>L: Guarda catálogo por versión
  end

  C-->>H: Catalog
  H->>H: Espera a que el catálogo esté listo

  alt URL con código corto ?c=abc1234
    H->>S: get_shared_workspace("abc1234")
    S-->>H: WorkspaceConfig o null
  else URL legacy ?c=base64
    H->>H: decodeWorkspace(base64)
  end

  H->>L: readWorkspaceFromStorage()
  H->>H: Aplica URL o configuración local
  H->>H: Filtra PE, materias y profesores inválidos
  H-->>W: Estado restaurado

  alt URL y localStorage difieren
    W-->>U: Banner de horario compartido
    U->>W: Guardar, restaurar o combinar
  end
```

---

## 4. Secuencia: generación de combinaciones

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant SB as Sidebar
  participant H as useWorkspace
  participant G as generator.ts
  participant T as Toolbar
  participant V as ScheduleGrid / SummaryPanel

  U->>SB: Selecciona plan, materia o profesor
  SB->>H: toggleSubject / togglePinSubject / togglePinProfessor
  H->>H: Actualiza selectedSubjects y currentConfig

  H->>G: generateSchedules(selections, opciones)
  Note over G: Backtracking con poda<br/>K materias · pines · PE<br/>días libres · conflictos
  G->>G: Descarta ramas inválidas antes de expandirlas
  G-->>H: ScheduleCombination[]
  H->>H: sortCombinations(strategy)
  H-->>T: combinations + currentIndex
  H-->>V: activeCombination

  U->>T: Cambia K, días libres, choques u orden
  T->>H: setSubjectCount / toggleFreeDay / setSortStrategy
  H->>G: Recalcula combinaciones
  G-->>H: Nuevo conjunto ordenado
  H-->>V: Nuevo horario activo
```

---

## 5. Secuencia: compartir un horario

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant W as Workspace
  participant H as useWorkspace
  participant SL as shortLinks.ts
  participant RPC as Supabase RPC
  participant DB as shared_workspaces
  participant CB as Clipboard
  participant URL as Historial del navegador

  U->>W: Compartir
  W->>H: share()
  H->>H: buildWorkspaceConfig(...)
  H->>SL: createSharedWorkspaceCode(config)
  SL->>RPC: create_shared_workspace(payload)
  RPC->>RPC: Valida versión 2, PE y materias
  RPC->>RPC: Genera código aleatorio de 7 caracteres
  RPC->>DB: INSERT (id, payload)
  DB-->>RPC: OK
  RPC-->>SL: "abc1234"
  SL-->>H: code
  H->>URL: replaceState(?c=abc1234)
  H->>CB: writeText(url)
  H-->>U: Toast "Enlace corto copiado"

  alt Supabase no disponible
    H->>H: writeWorkspaceToUrl(config)
    H->>CB: writeText(url legacy base64)
    H-->>U: Toast de respaldo con enlace largo
  end
```

### Lectura de un enlace compartido

```mermaid
flowchart TD
  A["?c=valor"] --> B{"¿Base64 de WorkspaceConfig?"}
  B -- Sí --> C["decodeWorkspace()"]
  C --> D{"¿Válido?"}
  D -- Sí --> E["applyConfig()"]
  D -- No --> F["Intentar como código corto"]
  B -- No --> F
  F --> G{"¿Coincide con ^[a-z0-9]{7}$?"}
  G -- No --> H["Ignorar y usar localStorage"]
  G -- Sí --> I["RPC get_shared_workspace()"]
  I --> J{"¿Existe?"}
  J -- Sí --> E
  J -- No --> K["Toast: enlace no disponible"]
  K --> H
  E --> L["Generar combinaciones"]
  H --> L
```

---

## 6. Flujo de usuario principal

```mermaid
flowchart TD
  Start([Abrir /generador]) --> Shared{"¿Hay ?c= en la URL?"}
  Shared -- Sí --> LoadShared["Cargar configuración compartida"]
  Shared -- No --> LoadLocal["Restaurar localStorage"]
  LoadShared --> Plan
  LoadLocal --> Plan

  Plan["Elegir plan de estudios"] --> Explore["Buscar o explorar obligatorias"]
  Explore --> Optatives["Explorar optativas"]
  Optatives --> Select["Agregar materias"]
  Select --> Pins["Fijar materias y profesores<br/>Mi selección"]
  Pins --> Adjust["Ajustar K, días libres,<br/>choques y orden"]
  Adjust --> Generate["Generar combinaciones"]
  Generate --> Results{"¿Hay combinaciones?"}

  Results -- No --> Relax["Ampliar criterios<br/>permitir choques o quitar días libres"]
  Relax --> Generate
  Results -- Sí --> Compare["Comparar horario semanal"]
  Compare --> Review["Revisar resumen de créditos,<br/>aulas y profesores"]
  Compare --> Share["Compartir enlace corto"]
  Compare --> Export["Exportar .ics"]
  Share --> Done([Listo])
  Review --> Done
  Export --> Done
```

> La sincronización directa con Google Calendar está deshabilitada en la UI actual. El flujo activo de exportación es el archivo `.ics`.

---

## 7. Flujo de persistencia y estado

```mermaid
stateDiagram-v2
  [*] --> Cargando
  Cargando --> SinPlan: catálogo listo
  SinPlan --> Explorando: selecciona PE
  Explorando --> ConSeleccion: agrega materias
  ConSeleccion --> Generando: hay materias y combinaciones
  Generando --> Comparando: combinación activa
  Comparando --> Generando: cambia filtros o pines
  Comparando --> Compartido: abre enlace ?c=
  Compartido --> Comparando: guardar como mío
  Compartido --> Comparando: restaurar local
  Compartido --> Comparando: combinar selecciones
  Comparando --> SinPlan: reiniciar configuración
  ConSeleccion --> SinPlan: reiniciar configuración
```

Reglas de persistencia:

- Autosave con debounce de 550 ms en `localStorage` (`kiin-workspace-v2`).
- Las vistas compartidas no sobrescriben el estado local hasta que el usuario decide guardar, restaurar o combinar.
- El catálogo se cachea en `localStorage` por versión y en memoria durante 5 minutos.
- El reinicio borra la configuración local y la URL, pero no los enlaces ya compartidos.

---

## 8. Flujo de tours con Driver.js

```mermaid
sequenceDiagram
  autonumber
  actor U as Usuario
  participant W as Workspace
  participant WM as WelcomeModal
  participant GT as useGuidedTour
  participant SB as Sidebar
  participant ST as useSelectionTour
  participant D as Driver.js

  U->>W: Primera visita
  W->>WM: Muestra aviso inicial
  U->>WM: Entendido, continuar
  WM-->>W: onClose
  W->>GT: startTour()
  GT->>D: drive(steps según viewport)
  D-->>U: Recorrido general

  U->>SB: Abre Mi selección con materias
  SB->>ST: startSelectionTour()
  ST->>D: drive(steps de pines)
  D-->>U: Fijar materia · Fijar profesor · Quitar
```

- El tour general se guarda en `kiin-tour-seen-v1`.
- El tour de selección se guarda en `kiin-selection-tour-seen-v1`.
- El botón **Cómo funciona Kiin** repite el tour general.
- El botón **Cómo fijar** repite el tour de selección.
- Los enlaces compartidos (`?c=...`) no autoinician el tour general.

---

## 9. Flujo de datos del catálogo

```mermaid
flowchart LR
  A[("public/data/*.xlsx")] --> B["Seleccionar archivo más reciente"]
  B --> C["ExcelJS<br/>leer primera hoja"]
  C --> D["Normalizar encabezados<br/>y valores"]
  D --> E["Parsear PE, semestres,<br/>horarios y aulas"]
  E --> F["Agrupar asignaturas y grupos"]
  F --> G["Catalog<br/>subjects · groups · pes · stats"]
  G --> H[("Caché en memoria<br/>por filename")]
  H --> I["/api/catalog"]
  I --> J[("Caché del navegador<br/>por versión")]
  J --> K["useWorkspace"]
```

---

## 10. Estructura de carpetas relevante

```text
src/
├── app/
│   ├── generador/
│   │   ├── page.tsx
│   │   ├── Workspace.tsx
│   │   ├── components/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── SubjectCard.tsx
│   │   │   ├── SelectionCard.tsx
│   │   │   ├── ScheduleGrid.tsx
│   │   │   ├── Toolbar.tsx
│   │   │   └── SummaryPanel.tsx
│   │   ├── hooks/
│   │   │   ├── useWorkspace.ts
│   │   │   ├── useGuidedTour.ts
│   │   │   └── useSelectionTour.ts
│   │   └── lib/
│   │       ├── catalogClient.ts
│   │       ├── generator.ts
│   │       ├── shortLinks.ts
│   │       ├── urlState.ts
│   │       ├── ics.ts
│   │       └── colors.ts
│   └── ...
├── lib/
│   └── catalog/
│       ├── catalog.ts
│       └── types.ts
├── pages/
│   └── api/
│       ├── catalog.ts
│       └── version.ts
└── utils/
    └── supabaseClient.ts

supabase/
└── migrations/
    └── 20261203213000_shared_workspaces.sql
```

---

## 11. Decisiones y notas

- **App Router + Pages Router**: la UI vive en `src/app`; las API routes del catálogo siguen en `src/pages/api`.
- **Catálogo tolerante**: el parser acepta encabezados variables, acentos y expresiones de semestre como `2 y 3` o `4,4,6,6`.
- **Generación acotada**: se usa backtracking con poda y un límite de 12,000 resultados para mantener la interfaz fluida.
- **Enlaces cortos**: la tabla de Supabase no está expuesta; solo se usan RPC con códigos de 7 caracteres.
- **Privacidad**: no hay cuentas ni datos personales en el flujo de compartir; el código es la única llave.
- **Compatibilidad**: los enlaces largos anteriores (`?c=<base64>`) siguen funcionando.
- **Google Calendar**: el botón de sincronización directa está comentado en `CalendarActions.tsx`; el flujo activo es `.ics`.
