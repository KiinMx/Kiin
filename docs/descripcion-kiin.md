# Kiin: descripción del proyecto

Base para el rediseño de la landing page.

## Qué es

**Kiin es una herramienta web gratuita que ayuda a estudiantes universitarios a armar su carga académica.** Eliges tu plan de estudios y tus materias, y Kiin genera las combinaciones posibles de grupos y profesores. Por defecto descarta las que chocan, y puedes ordenar el resto por días de clase, huecos, créditos u hora de salida.

**El nombre** viene del maya *k'iin*: sol, día, tiempo. Conecta con lo que hace la herramienta, que es organizar los días, y con su origen en Yucatán.

### El problema que resuelve

Cada periodo, los horarios se publican en archivos largos que pueden cambiar varias veces antes de la inscripción. El formato depende de la facultad: Excel, PDF o imagen. Cruzar a mano materias, grupos y profesores es lento y es fácil equivocarse.

### Qué permite hacer

- Generar y comparar combinaciones de horario.
- Fijar materias o profesores.
- Pedir días libres y elegir cuántas materias llevar.
- Exportar a PDF, PNG o `.ics` (compatible con Google Calendar, Outlook y Apple Calendar).
- Compartir el horario con un enlace corto.
- Usarlo sin cuenta ni instalación.

## A quién va dirigido

**Estudiantes universitarios que arman su propia carga académica, sin importar su facultad o carrera.**

- **Cuándo lo usan:** en periodo de inscripción, con poco tiempo para decidir.
- **Qué les importa:** qué profesor les toca, evitar huecos, tener días libres y que los datos estén al día.
- **Desde dónde:** probablemente muchos desde el celular. Es una suposición; no hay datos de uso que lo confirmen.

### Alcance por facultad

Kiin nació en la Facultad de Matemáticas de la UADY y está por abrirse a otras facultades. La comunicación debe funcionar para todas:

- El mensaje principal habla de estudiantes, materias y horarios. No menciona una facultad.
- Los ejemplos mezclan materias de distintas áreas y se presentan como ejemplos.
- Matemáticas aparece solo como origen del proyecto o como una facultad disponible más.
- La lista de facultades disponibles debe poder crecer sin rediseñar la página.
- Solo se muestra como disponible una facultad cuyos horarios ya estén en Kiin. Hoy el catálogo solo incluye Matemáticas; las demás van como "próximamente" cuando el equipo las confirme.

## Quiénes lo hacen

Estudiantes, para estudiantes. Empezó como proyecto escolar y siguió después de aprobar la materia. La página de Equipo acredita a 20 personas: 11 en Core y 9 en Otros.

### Código abierto, sin lucro de terceros

Cualquiera puede ver el código, usarlo y aportar. Nadie puede venderlo ni explotarlo comercialmente sin permiso escrito de los autores.

Texto sugerido para la landing:

> Kiin es de código abierto: cualquiera puede aportar, pero nadie puede lucrar con él sin permiso de sus autores.

Conviene incluir siempre la segunda parte, porque la definición habitual de *open source* sí permite el uso comercial.

### Comunidad

Se mantienen los dos enlaces de WhatsApp que ya existen, cada uno en su lugar:

| Ubicación | Uso |
|---|---|
| Menú de navegación | Comunidad de Kiin |
| Botón flotante y aviso de bienvenida | Ayuda, dudas y reporte de errores |

## Qué tipo de SaaS es

**SaaS vertical de educación (EdTech), B2C y gratuito.** Es un planificador de horarios para estudiantes universitarios, sin planes de pago ni suscripción. Se apoya en donaciones (Buy Me a Coffee) y carga el script de AdSense.

**No es un sistema oficial de inscripción.** Ayuda a decidir; la inscripción se hace en el sistema de cada institución y los datos deben verificarse con la fuente oficial.

La landing no tiene que vender. Tiene que **generar confianza rápido y llevar al generador**.

## Filosofía y tono

- **El estudiante decide y Kiin sugiere.**
- **Transparencia:** muestra combinaciones reales, no resultados mágicos.
- **Hecho para estudiantes,** no para sistemas administrativos.
- **Toda contribución suma,** por pequeña que sea.
- **Tono:** cercano, honesto y con humor universitario. Sin chistes internos de una sola facultad.

## Identidad visual

| Elemento | Valor |
|---|---|
| Morado principal | `#7C3AED` en claro, `#8B5CF6` en oscuro |
| Fondo | `#F7F5FC` en claro, `#0F0C16` en oscuro |
| Texto | `#211A33` en claro, `#F4F0FB` en oscuro |
| Azul | Solo en el logo |
| Colores por materia | Solo en los bloques de horario |
| Tipografía | Geist; Quicksand para el nombre "Kiin" |
| Formas | Redondeadas, como en el generador |

La landing debe usar las variables `--kiin-*` de `src/app/globals.css`, que ya usa el generador. No se asigna un color de marca a cada facultad: el morado representa a Kiin en todas.

## Qué debe corregir la nueva landing

1. **No explica el producto.** El título no menciona combinaciones ni choques.
2. **La captura no se lee,** sobre todo en celular, y muestra materias de una sola facultad.
3. **No combina con el generador:** otros tonos, botón que se vuelve naranja y una palabra animada que cambia entre siete colores.
4. **Las partículas distraen** y pasan por detrás del título.
5. **Termina en la primera pantalla.** No dice que es gratis, sin cuenta ni que no es oficial.

## Propuesta de contenido

El protagonista es un horario que se arma con los colores de las materias. Reemplaza a las partículas y a la captura.

1. **Inicio:** qué hace Kiin, el horario y el botón al generador.
2. **El problema:** del archivo interminable a opciones claras.
3. **Cómo funciona:** elige plan, elige materias, compara.
4. **Tú decides:** fijar materias y profesores, días libres, orden.
5. **Llévatelo:** exportar y compartir.
6. **Facultades:** disponibles y próximas.
7. **Quiénes lo hacen:** origen, nombre maya, código abierto y comunidad.
8. **Dudas frecuentes y cierre:** gratis, sin cuenta, no oficial.

## Textos existentes por actualizar

- **FAQ:** dice que Kiin está enfocado en Matemáticas y que otras facultades son un objetivo a mediano plazo.
- **README:** dice que la licencia "se definirá"; ya existe en `LICENSE`.

## Por definir

- Qué facultades se habilitan primero y cuándo.
