# Kiin

![alt text](image-1.png)

Kiin es una **herramienta web para estudiantes** que permite **armar, comparar y encontrar el mejor horario posible** considerando todas las combinaciones entre **asignaturas, grupos y profesores**.

Nació como un proyecto escolar dentro de la **Facultad de Matemáticas**, pero evolucionó hasta convertirse en una **herramienta de uso real**, utilizada por estudiantes para tomar mejores decisiones al momento de inscribirse.

---

## ✨ Características principales

* 📚 **Construcción de horarios inteligentes**

  * Genera todas las combinaciones válidas posibles.
  * Evita choques de horario automáticamente.

* 👨‍🏫 **Comparación por profesores y grupos**

  * Permite evaluar distintas opciones antes de inscribirse.
  * Facilita encontrar el balance entre horarios cómodos y buenos docentes.

* ⚡ **Exploración rápida y visual**

  * Pensado para ser rápido, claro y fácil de usar.
  * Ideal para periodos de inscripción con poco tiempo para decidir.

* 📅 **Exportación a Google Calendar**
  * Integra tu horario directamente con Google Calendar.
  * Recibe notificaciones y recordatorios automáticos.

* 📌 **Funcionalidades avanzadas de personalización**
  * **Anclaje de profesores:** Asegura tus clases con los docentes que prefieres en todas las combinaciones generadas.
  * **Anclaje de materias:** Fija horarios específicos para asignaturas de alta prioridad y deja que el sistema construya el resto del horario a su alrededor.
  * **Materias por horario (K):** Elige cuántas materias quieres combinar sin perder las que fijaste.
  * **Días libres:** Pide lunes, viernes o el día que quieras libre y Kiin filtra las combinaciones que lo respetan.

* 🌙 **Experiencia de uso**
  * Selector de uno o varios planes de estudio, búsqueda y filtro por modalidad en las materias obligatorias.
  * Vista previa de grupos, profesores, aulas y horarios antes de elegir una materia.
  * Diseño responsivo con drawers en móvil, resumen lateral, tema claro/oscuro y exportación a `.ics` o Google Calendar.
  * Enlaces cortos compartibles (`/generador?c=abc1234`) y guardado automático en el navegador, sin cuentas.
  * Tutorial interactivo de primer uso con Driver.js, repetible desde «Cómo funciona Kiin».

* 🌐 **100% web**

  * No requiere instalación.
  * Accesible desde cualquier dispositivo moderno.

---

## 🎯 Motivación

Elegir un horario suele ser un proceso frustrante:

* Información dispersa.
* Demasiadas combinaciones posibles.
* Decisiones apresuradas que afectan todo el semestre.

**Kiin existe para resolver ese problema**: reducir la fricción, devolverle control al estudiante y permitir decisiones informadas, no al azar.

---

## 🚀 Generador 2.0

El generador de Kiin fue refactorizado tomando lo mejor de **Clock-in** (proyecto hermano) y conservando la identidad visual de Kiin:

| Área | Qué cambió |
|---|---|
| Datos | Nuevo catálogo unificado (`/api/catalog`) que lee el Excel más reciente de `public/data` y tolera encabezados, acentos y formatos de semestre variables. |
| Filtrado | Selección múltiple de planes, búsqueda sin acentos, filtro de modalidad para obligatorias, optativas con sus semestres de oferta y vista agrupada por semestre. |
| Generación | Backtracking con poda de conflictos en vez de producto cartesiano completo. Respeta K, materias fijadas, profesores fijados y días libres. |
| Comparación | Orden por recomendación (menos días, menos huecos, termina antes), créditos, días o hora de salida; contador de combinaciones y navegación anterior/siguiente. |
| Usabilidad | Tarjetas con vista previa de grupos/horarios, panel de selección con pines, resumen de créditos/aulas, drawers móviles y atajos de exportación. |
| Persistencia | Guardado automático en `localStorage` y enlaces cortos de 7 caracteres con estado completo (planes, materias, pines, K, filtros y orden), respaldados por Supabase. |
| Rendimiento | El catálogo se cachea en el servidor y en el navegador por versión del archivo; la generación típica de 5 materias tarda milisegundos. |

### Estructura del generador

```
src/app/generador/
├── page.tsx                 # Ruta /generador
├── Workspace.tsx            # Composición de escritorio, drawers y modales
├── hooks/useWorkspace.ts    # Estado, persistencia y generación
├── lib/
│   ├── generator.ts         # Backtracking, conflictos, métricas y orden
│   ├── catalogClient.ts     # Fetch + caché del catálogo
│   ├── urlState.ts          # Serialización, validación y localStorage
│   ├── shortLinks.ts        # Enlaces cortos de 7 caracteres en Supabase
│   ├── ics.ts               # Exportación .ics
│   └── colors.ts            # Paleta accesible por materia
└── components/              # Sidebar, toolbar, grid, resumen, tarjetas y modales
```

El catálogo del servidor vive en `src/lib/catalog/catalog.ts` y se expone mediante `src/pages/api/catalog.ts`. El archivo fuente de la temporada actual es:

```
public/data/data_Horarios_enero_mayo_2027_difusion_3diciembre2026_03.12.2026.xlsx
```

### Enlaces cortos

Los enlaces compartidos se guardan en `public.shared_workspaces` y se crean o leen mediante las funciones RPC `create_shared_workspace` y `get_shared_workspace`. La tabla no está expuesta al Data API: solo las funciones tienen permiso para `anon` y `authenticated`.

Aplica la migración en cada entorno de Supabase:

```bash
supabase/migrations/20261203213000_shared_workspaces.sql
```

Los enlaces largos anteriores (`?c=<base64>`) siguen funcionando como respaldo.

### Arquitectura

Diagramas actualizados de arquitectura, secuencias, flujos de usuario y modelo de datos:

- [docs/revision-diseno-kiin.md](docs/revision-diseno-kiin.md) — revision de diseno multi-facultad (incremento v1)
- Documentacion previa obsoleta en [docs/archive/](docs/archive/)

### Pruebas

```bash
npm test             # Jest: catálogo, generador, filtros, urls e ICS
npm run build        # Build de producción de Next.js
```

---

## 🧠 Enfoque del proyecto

Kiin está diseñado con los siguientes principios:

* **Pensado para estudiantes, no para sistemas administrativos**.
* **Exploración antes que imposición**: el usuario decide, la herramienta sugiere.
* **Transparencia**: el sistema muestra combinaciones reales, no resultados mágicos.
* **Escalabilidad conceptual**: aunque nace en la facultad de Matemáticas, la idea es adaptable a otras de la misma UADY, o incluso otras escuelas.

---

## 🏗️ Estado del proyecto

* 🚧 En desarrollo activo.
* 🧪 Iterando constantemente en UI/UX y lógica de generación de horarios.
* 🔄 Se están explorando mejoras de rendimiento y organización del código.
* Próximamente soporte para vistas de profesores y expansión a otras facultades: Architectura, Psicología, etc.




---

## 🤝 Contribuciones

¡Las contribuciones son bienvenidas!

Si deseas aportar:

* Reportar bugs
* Proponer mejoras
* Mejorar la experiencia de usuario
* Optimizar la lógica de generación de horarios

Por favor revisa el archivo 👉 **[CONTRIBUTING.md](./CONTRIBUTING.md)** para conocer el flujo, lineamientos y buenas prácticas antes de enviar un cambio.

### 💬 Comunidad de WhatsApp
O si prefieres ayudar de otro modo, o simplemente quieres saber más sobre el proceso de desarrollo y evolución del proyecto, tenemos una comunidad de WhatsApp donde puedes unirte y participar:

[Únete a la comunidad de Kiin en WhatsApp](https://chat.whatsapp.com/EAGpgELClp5LodalNNOvqq)

---

## 🧩 Filosofía Open Source

Kiin se construye con la idea de que **pequeñas contribuciones también importan**.

No todos los aportes son grandes features:

* Un comentario claro
* Un ajuste de UI
* Una corrección mínima

Todo suma.

---

## 📌 Disclaimer

Kiin **no es un sistema oficial de inscripción**. Es una herramienta de apoyo para la toma de decisiones.

La información mostrada depende de los datos disponibles y debe verificarse con las fuentes oficiales de cada institución.

---

## 📄 Licencia

Este proyecto es open source. La licencia específica se definirá / encuentra en el archivo correspondiente del repositorio.

---

Hecho con intención genuina de ayudar a estudiantes que solo quieren un buen horario. 💙
