# Guía de Contribución

¡Gracias por tu interés en contribuir a Kiin! 🎉

## Configuración del Entorno de Desarrollo

### 1. Fork y Clona el Repositorio

```bash
git clone https://github.com/KiinMx/Kiin.git
cd Kiin
```

### 2. Instala las Dependencias

```bash
npm install
# o
yarn install
# o
pnpm install
```

### 3. Variables de Entorno (Opcional)

El proyecto está configurado para funcionar **sin credenciales** en modo desarrollo.

- ✅ **No necesitas configurar nada** para empezar a contribuir
- ✅ Todas las funcionalidades principales funcionan sin `.env`
- ⚠️ La exportación a Google Calendar y los enlaces cortos requieren Supabase. Sin credenciales, compartir usa el enlace largo de respaldo.

Si ves este mensaje al iniciar la aplicación, es completamente normal:

```
⚠️ Ambiente de desarrollo sin credenciales: Google Calendar y los enlaces cortos no estarán disponibles
```

#### Si necesitas probar Google Calendar o los enlaces cortos:

1. Copia el archivo de ejemplo:

```bash
cp .env.example .env.local
```

2. Contacta al equipo para obtener las credenciales de Supabase de desarrollo
3. Aplica la migración `supabase/migrations/20261203213000_shared_workspaces.sql` en el proyecto de Supabase

## Ejecutar el Proyecto

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

## Estructura del Proyecto

```
src/
├── app/                    # Next.js App Router
│   ├── components/        # Navbar, tema, partículas y avisos globales
│   ├── generador/         # Workspace, componentes, hooks y lógica del generador
│   └── ...                # Rutas públicas: home, FAQ, contacto y motivación
├── lib/catalog/           # Lectura del Excel y tipos del catálogo
├── pages/api/             # /api/catalog y /api/version
└── utils/                 # Cliente de Supabase
```

## Flujo de Trabajo para Contribuir

1. **Crea una rama** para tu feature/fix:

```bash
git checkout -b feature/mi-nueva-funcionalidad
```

2. **Haz tus cambios** y asegúrate de:

   - Seguir el estilo de código existente
   - Agregar comentarios cuando sea necesario
   - Probar tus cambios localmente

3. **Commit** tus cambios:

```bash
git add .
git commit -m "feat: descripción clara de tu cambio"
```

Formato de commits sugerido:

- `feat:` Nueva funcionalidad
- `fix:` Corrección de bugs
- `docs:` Cambios en documentación
- `style:` Cambios de formato (no afectan la lógica)
- `refactor:` Refactorización de código
- `test:` Agregar o modificar tests
- `chore:` Tareas de mantenimiento

4. **Push** a tu fork:

```bash
git push origin feature/mi-nueva-funcionalidad
```

5. **Crea un Pull Request** en GitHub

## Áreas de Contribución

### 🎨 Frontend

- Componentes React
- Estilos con Tailwind CSS
- Mejoras de UX/UI
- Responsive design

### 🧮 Lógica de Negocio

- Algoritmo de generación de horarios
- Filtros y categorías
- Validaciones

### 📊 Datos

- Actualización de materias/profesores
- Mejoras en parseo de CSV
- Optimizaciones de rendimiento

### 📝 Documentación

- Mejorar README
- Agregar comentarios al código
- Crear guías de usuario

## Testing

Actualmente el proyecto usa Jest para testing:

```bash
npm test
```

## Preguntas o Problemas

Si tienes dudas o encuentras problemas:

1. Revisa los [Issues existentes](https://github.com/KiinMx/Kiin/issues)
2. Crea un nuevo Issue si no existe uno similar
3. Únete a las discusiones en el repositorio

## Código de Conducta

- Sé respetuoso con otros contribuidores
- Proporciona feedback constructivo
- Mantén un ambiente colaborativo y positivo

¡Gracias por contribuir a Kiin! 🚀


## Kiin v2 Multi-facultad (Incremento v1)

### Desarrollo local sin credenciales (`isDevMode`)
- Cuando no hay variables `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `/api/manifest` sirve automáticamente los fixtures locales en `public/fixtures/`:
  - `/generador/fac/fmat` → `public/fixtures/fmat-dev-offer.json`
  - `/generador/fac/arqui` → `public/fixtures/arqui-dev-offer.json`
- `/generador` sin `?c=` muestra el selector de facultades; `/generador?c=<code>` redirige a `/generador/fac/fmat?c=<code>`.

### Agregar una nueva facultad
- **Solo CSV canónico (sin deploy):** insertar una fila en `public.faculties` y asignar administradores en `public.faculty_members`. Desde `/admin/fac/[id]` podrán importar CSV canónicos (`schemaVersion: "1"`, columna única `Profesor`, `Sábado / Aula sábado` opcionales).
- **Con parser estático (Excel u otro formato estructurado):** crear `src/lib/parsers/<fac>/v1.ts` implementando `StaticParserModule` (con import dinámico de `exceljs` para no contaminar el bundle de `/generador`), registrarlo en `src/lib/parsers/registry.ts` y agregar fixtures de regresión en Jest.

### Migraciones de Supabase
1. `supabase/migrations/20261203213000_shared_workspaces.sql`
2. `supabase/migrations/20261224180000_multifaculty_offers_v1.sql`
3. `supabase/migrations/20261224180500_shared_workspaces_v3.sql`

### Respaldo manual
```bash
KIIN_BASE_URL=https://tu-dominio.vercel.app node scripts/export-backup.mjs
```
