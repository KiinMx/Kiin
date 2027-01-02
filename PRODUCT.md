# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Estudiantes universitarios que arman su propia carga académica, sin importar su facultad o carrera.

- **Situación:** periodo de inscripción, con poco tiempo para decidir.
- **Trabajo por hacer:** elegir los profesores que quieren en cada materia y armar un horario a su gusto con la oferta de su facultad.
- **Qué les importa:** qué profesor les toca, evitar huecos, tener días libres y que los datos estén al día.
- **Dispositivo:** probablemente muchos desde el celular. Es una suposición; no hay datos de uso que lo confirmen.

## Product Purpose

Kiin genera las combinaciones posibles de grupos y profesores a partir del plan de estudios y las materias elegidas. Evita que el estudiante cruce a mano archivos de Excel o documentos borrosos. La landing no vende: genera confianza rápido y lleva al generador.

## Positioning

El estudiante elige a sus profesores y sus reglas; Kiin muestra todas las combinaciones reales que caben en la oferta de su facultad. El estudiante decide y Kiin sugiere.

## Operating Context

- Las facultades publican los horarios en archivos largos (Excel, PDF o imagen) que pueden cambiar varias veces antes de la inscripción.
- La inscripción se hace en el sistema oficial de cada institución, no en Kiin.
- El horario se comparte por WhatsApp, calendario, PDF, imagen o enlace.

## Capabilities and Constraints

- Generar y comparar combinaciones; por defecto se descartan las que chocan.
- Fijar materias o profesores, pedir días libres y elegir cuántas materias llevar.
- Ordenar por días de clase, huecos, créditos u hora de salida.
- Exportar a PDF, PNG o `.ics`, y compartir con un enlace corto.
- Gratis, sin cuenta y sin instalación. Se apoya en donaciones.
- No es un sistema oficial de inscripción; los datos deben confirmarse con la fuente oficial.
- **Facultades:** Matemáticas y Arquitectura (CAHAD), de la UADY, están disponibles y vienen otras. Solo se muestra como disponible una facultad cuyos horarios ya estén en Kiin.
- **Por definir:** los nombres y fechas de las próximas facultades. No inventarlos.

## Brand Commitments

- Nombre: Kiin, del maya *k'iin* (sol, día, tiempo). Se conserva el logo.
- Tono cercano, honesto y con humor universitario, sin chistes internos de una sola facultad.
- El mensaje principal habla de estudiantes, materias y horarios; no menciona una facultad.
- Código abierto: cualquiera puede aportar, pero nadie puede lucrar con él sin permiso de sus autores. Incluir siempre la segunda parte.
- Dos enlaces de WhatsApp: la comunidad en la navegación; ayuda y errores en el botón flotante.
- La landing y el generador comparten identidad mediante las variables `--kiin-*` de `src/app/globals.css`.

## Evidence on Hand

- Capturas reales del generador, en claro y oscuro: `public/img/landing/`. Los nombres de profesores son de ejemplo.
- Sección de Equipo con 20 personas acreditadas.
- Repositorio público: https://github.com/KiinMx/Kiin
- No hay cifras de uso ni testimonios registrados. No inventarlos.

## Product Principles

1. El estudiante decide y Kiin sugiere.
2. Mostrar combinaciones reales, no resultados mágicos.
3. Decir los límites antes de que el estudiante los descubra: facultades disponibles, fecha de los datos, no oficial.
4. Funcionar para cualquier facultad; la lista debe crecer sin rediseñar la página.
5. Hecho por estudiantes, para estudiantes.
