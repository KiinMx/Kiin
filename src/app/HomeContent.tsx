'use client'
import { MotionConfig, motion, useInView, useReducedMotion } from 'framer-motion';
import { ArrowRight, CalendarDays, FileText, HeartHandshake, ImageIcon, Link2, PartyPopper, Plus, Star, type LucideIcon } from 'lucide-react';
import Image, { getImageProps } from 'next/image';
import Link from 'next/link';
import React, { useEffect, useRef, useState } from 'react';

const GITHUB = 'https://github.com/KiinMx/Kiin';
const LINKEDIN = 'https://www.linkedin.com/company/kiinmx/';
const WA_COMMUNITY = 'https://chat.whatsapp.com/EAGpgELClp5LodalNNOvqq';
const WA_SUPPORT = 'https://chat.whatsapp.com/FE1i4DqAYE3DzsOTtRlRag?mode=ac_t';

const SHEET_HEAD = ['Tipo', 'Asignatura', 'Grupo', 'Apellido', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];
const SHEET_ROWS: { picked?: boolean; cells: string[] }[] = [
  { cells: ['Obligatoria', 'Cálculo', '1', 'Ríos', '08:00 - 10:00', '', '08:00 - 10:00', '', ''] },
  { picked: true, cells: ['Obligatoria', 'Cálculo', '2', 'Solís', '', '08:00 - 10:00', '', '08:00 - 10:00', ''] },
  { cells: ['Obligatoria', 'Cálculo', '3', 'Vera', '', '', '10:00 - 12:00', '', '10:00 - 12:00'] },
  { cells: ['Obligatoria', 'Programación', '1', 'Luna', '12:00 - 14:00', '', '12:00 - 14:00', '', ''] },
  { picked: true, cells: ['Obligatoria', 'Programación', '2', 'Mora', '', '10:00 - 12:00', '', '10:00 - 12:00', ''] },
  { cells: ['Obligatoria', 'Programación', '3', 'Paz', '12:00 - 14:00', '12:00 - 14:00', '', '', ''] },
  { picked: true, cells: ['Obligatoria', 'Física General', '1', 'Gil', '10:00 - 12:00', '', '10:00 - 12:00', '', ''] },
  { cells: ['Obligatoria', 'Física General', '2', 'Cano', '', '08:00 - 10:00', '08:00 - 10:00', '', ''] },
  { cells: ['Optativa', 'Inglés', '1', 'Rey', '', '', '12:00 - 14:00', '', '12:00 - 14:00'] },
  { picked: true, cells: ['Optativa', 'Inglés', '2', 'Nava', '08:00 - 10:00', '', '08:00 - 10:00', '', ''] },
];

const VIEWS = [
  {
    src: 'profe',
    crop: [522, 399],
    title: 'Quédate con tu profe',
    text: 'Fija una materia o un profesor. Kiin acomoda el resto a su alrededor.',
    cropAlt: 'Materia con cuatro profesores y uno de ellos fijado',
    alt: 'Panel de Kiin con un profesor fijado y las combinaciones que lo respetan',
  },
  {
    src: 'libre',
    crop: [669, 522],
    title: 'Deja un día libre',
    text: 'Aquí, todos los lunes. Kiin solo te muestra horarios que lo respetan.',
    cropAlt: 'Calendario con la columna del lunes vacía',
    alt: 'Panel de Kiin con un horario que deja libre el lunes',
  },
  {
    src: 'orden',
    crop: [624, 161],
    title: 'Ordena las opciones',
    text: 'Por menos días, más créditos o las que terminan antes.',
    cropAlt: 'Opción 1 de 648, ordenadas por las que terminan antes',
    alt: 'Panel de Kiin con las opciones ordenadas por las que terminan antes',
  },
];

const EXPORTS: [LucideIcon, string, string][] = [
  [FileText, 'PDF', 'Para imprimirlo o guardarlo.'],
  [ImageIcon, 'Imagen PNG', 'Para mandarlo por WhatsApp.'],
  [CalendarDays, 'Archivo .ics', 'Para Google Calendar, Outlook o Apple Calendar.'],
  [Link2, 'Enlace corto', 'Para que alguien más abra tu horario en Kiin.'],
];

// Keep in step with the active faculties in lib/offers/facultyRegistry.ts.
const FACULTIES: [id: string, short: string, name: string, isNew?: boolean][] = [
  ['fmat', 'FMAT', 'Facultad de Matemáticas'],
  ['arqui', 'CAHAD', 'Facultad de Arquitectura', true],
];

const FAQS: [string, React.ReactNode][] = [
  ['¿Es gratis?', 'Sí. Kiin es gratis y no necesitas crear una cuenta.'],
  ['¿Con Kiin me inscribo?', 'No. Kiin te ayuda a decidir. La inscripción se hace en el sistema oficial de tu institución.'],
  ['¿Los horarios están al día?', 'Kiin muestra la fecha de los horarios que está usando. Antes de inscribirte, confírmalos con tu facultad.'],
  [
    '¿Qué significa fijar una materia o un profesor?',
    'Al fijar una materia, Kiin solo te muestra horarios que la incluyen. Al fijar un profesor, solo te muestra horarios donde esa materia la da esa persona.',
  ],
  ['¿Puedo llevar mi horario al calendario?', 'Sí. Descarga el archivo .ics y ábrelo en Google Calendar, Outlook o Apple Calendar.'],
  [
    '¿Y si mi facultad no aparece?',
    <>
      Hoy Kiin funciona con dos facultades de la UADY, FMAT y CAHAD, y vienen más. Cuéntanos cuál te falta en la{' '}
      <a href={WA_COMMUNITY} target="_blank" rel="noreferrer" className="underline underline-offset-4">
        comunidad de WhatsApp
      </a>
      .
    </>,
  ],
  ['¿Llegarán a otras universidades?', 'Es uno de nuestros sueños dorados, pero no está en los planes a corto ni mediano plazo.'],
  [
    '¿Cómo puedo apoyar?',
    <>
      Comparte Kiin con más estudiantes. Si quieres participar en el desarrollo, entra al{' '}
      <a href={GITHUB} target="_blank" rel="noreferrer" className="underline underline-offset-4">
        repositorio de GitHub
      </a>{' '}
      o escríbenos por{' '}
      <a href={LINKEDIN} target="_blank" rel="noreferrer" className="underline underline-offset-4">
        LinkedIn
      </a>
      .
    </>,
  ],
];

/** Name, nickname, profile and GitHub user id (for the photo; without it the initial shows). */
type Member = [string, string, string, number?];
const CORE: Member[] = [
  ['Rodrigo', 'Kino', 'https://www.linkedin.com/in/rodrigo-pacab/', 71349404],
  ['Dilian', 'Harper', 'https://www.linkedin.com/in/dilian-us-cachon-591948236/', 75262812],
  ['Gabriel', 'Cebolla', 'https://www.linkedin.com/in/gabriel-sanchez-peraza-21b59a248/', 71250090],
  ['Pablo', 'Pablinho', 'https://www.linkedin.com/in/pablo-baeza/', 75227439],
  ['Marco', 'SIUUUU', 'https://www.linkedin.com/in/marcocanchemscm/', 105465609],
  ['José Luis Lara', 'Inversionista', 'https://codeforces.com/profile/jluis'],
  ['Russel', 'Mr President', 'https://www.linkedin.com/in/russel-bonilla-688b8a26a/'],
  ['Frida', 'Khalo', 'https://www.linkedin.com/in/frida-pineda-90238231b/', 112607095],
  ['Ruth', 'PM', 'https://www.linkedin.com/in/ruthcastroa/', 74436161],
  ['David', 'Deivee Gamer', 'https://www.linkedin.com/in/david-escalante-garcia-b2a449352/', 126529636],
  ['Palma', 'Palma', 'https://www.linkedin.com/in/ricardo-palma135/'],
];
const OTHERS: Member[] = [
  ['Marcos', 'El otro Piña', 'https://www.linkedin.com/in/marcos-osorio-rodrigues-pi%C3%B1a/', 142275875],
  ['Greco', 'Piña', 'https://www.linkedin.com/in/greco-gachuz/', 142279659],
  ['Isaías', 'Mesías', 'https://www.linkedin.com/in/isaiasrdzc/'],
  ['Tyrone', 'King Cat', 'https://www.linkedin.com/in/tyrone-julian-johnson-143105274/'],
  ['Julio', 'Whitexican', 'https://www.linkedin.com/in/juliocalcocer011235/'],
  ['Gerardo', 'Contador sobrecalificado', 'https://www.linkedin.com/in/luis-gerardo-mendez-villanueva-44a653248/', 111620583],
  ['Breindel', 'Guapo', 'https://www.linkedin.com/in/breindel-varguez-a51013249/', 144081162],
  ['Juan', 'Táctico', 'https://www.linkedin.com/in/juanescamilla2026/', 112908357],
  ['José Luis Gutiérrez', 'Fuckboy', 'https://www.instagram.com/jluisgutierrezc/', 112030419],
];

const wrap = 'mx-auto w-full max-w-[1240px] px-5 sm:px-8';
const h2 = 'text-balance text-4xl font-bold leading-[1.05] tracking-[-0.035em] sm:text-5xl lg:text-6xl';
const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kiin-primary-border)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--kiin-bg)]';

/** Real generator capture in the active theme. The hidden one is never downloaded. */
const Shot: React.FC<{
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes: string;
  className?: string;
}> = ({ src, alt, className = '', ...rest }) => (
  <>
    <Image {...rest} src={`/img/landing/${src}-light.webp`} alt={alt} className={`${className} dark:hidden`} />
    <Image {...rest} src={`/img/landing/${src}-dark.webp`} alt={alt} className={`${className} hidden dark:block`} />
  </>
);

/**
 * First capture on the page: loaded eagerly, phone or desktop version by media query.
 * ponytail: both themes download, since the server can't know the theme; use a theme cookie if that weight matters.
 */
const HeroShot: React.FC<{ theme: 'light' | 'dark'; className: string }> = ({ theme, className }) => {
  const alt = 'El generador de Kiin con cinco materias y 432 combinaciones sin choques';
  const phone = getImageProps({ src: `/img/landing/inicio-m-${theme}.webp`, alt, width: 780, height: 1464, sizes: '390px' }).props;
  const desktop = getImageProps({
    src: `/img/landing/inicio-${theme}.webp`,
    alt,
    width: 2160,
    height: 1368,
    sizes: '(min-width: 1240px) 1176px, 95vw',
    loading: 'eager',
    decoding: 'sync',
  }).props;
  return (
    <picture className={className}>
      <source media="(max-width: 767px)" srcSet={phone.srcSet} sizes={phone.sizes} width={780} height={1464} />
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- props come from next/image */}
      <img {...desktop} className="h-auto w-full" />
    </picture>
  );
};

/** The tone ties each person's initial to the icon of their group. */
const Team: React.FC<{ title: string; icon: LucideIcon; tone: string; members: Member[] }> = ({ title, icon: Icon, tone, members }) => (
  <div className="grid gap-6 border-t border-[var(--kiin-border)] pt-6 lg:grid-cols-[1fr_5fr]">
    <h3 className="flex items-center gap-3 self-start text-xl font-bold tracking-[-0.02em]">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tone}`}>
        <Icon aria-hidden="true" strokeWidth={2} className="h-5 w-5" />
      </span>
      {title}
    </h3>
    <ul className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
      {members.map(([name, nickname, link, github]) => (
        <li key={name}>
          <a href={link} target="_blank" rel="noreferrer" className={`group flex items-center gap-2.5 rounded-lg py-1 sm:gap-3 ${focusRing}`}>
            <span aria-hidden="true" className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold sm:h-12 sm:w-12 ${tone}`}>
              {name[0]}
              {github && (
                <Image
                  src={`https://avatars.githubusercontent.com/u/${github}?s=96&v=4`}
                  alt=""
                  width={48}
                  height={48}
                  unoptimized
                  className="absolute inset-0.5 h-[calc(100%-4px)] w-[calc(100%-4px)] rounded-full object-cover"
                />
              )}
            </span>
            <span className="min-w-0">
              <span className="block font-semibold leading-snug underline-offset-4 group-hover:underline">{name}</span>
              <span className="block text-sm leading-snug text-[var(--kiin-muted)]">{nickname}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  </div>
);

const StartButton: React.FC = () => (
  <Link
    href="/generador"
    className={`inline-flex min-h-12 items-center justify-center rounded-full bg-[#7c3aed] px-7 text-base font-bold text-white shadow-[0_12px_28px_-12px_var(--kiin-primary)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#6d28d9] active:translate-y-0 active:scale-[0.98] ${focusRing}`}
  >
    Armar mi horario
  </Link>
);

const HomeContent: React.FC = () => {
  const [view, setView] = useState(0);
  const [chosen, setChosen] = useState(false); // a click ends the rotation for good
  const [paused, setPaused] = useState(false); // hover or keyboard focus holds it
  const tabs = useRef<HTMLDivElement>(null);
  const tabsInView = useInView(tabs, { amount: 0.5 });
  const reduced = useReducedMotion();
  const rotating = tabsInView && !chosen && !paused && !reduced;

  useEffect(() => {
    if (!rotating) return;
    const timer = setInterval(() => setView((current) => (current + 1) % VIEWS.length), 1500);
    return () => clearInterval(timer);
  }, [rotating]);

  return (
    <MotionConfig reducedMotion="user">
      <main
        className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden motion-safe:scroll-smooth bg-[var(--kiin-bg)] text-[var(--kiin-text)]"
      >
        <section id="inicio" className={`${wrap} pb-20 pt-10 sm:pt-16 lg:pb-28`}>
          <h1 className="max-w-[18ch] text-balance text-[clamp(2.5rem,6vw,4.75rem)] font-bold leading-[1.02] tracking-[-0.04em] sm:max-w-none">
            Tu semestre, <br className="hidden sm:block" />con tus profes y a tus horas.
          </h1>
          <p className="mt-6 max-w-[54ch] text-lg leading-relaxed text-[var(--kiin-muted)] sm:text-xl sm:leading-relaxed">
            Kiin encuentra todas las combinaciones posibles para tu horario, sin choques. Tú eliges con cuál te quedas.
          </p>
          <div className="mt-8 flex flex-col items-start gap-x-6 gap-y-4 md:flex-row md:items-center">
            <StartButton />
            <p className="leading-relaxed text-[var(--kiin-muted)]">
              Disponible para FMAT{' '}
              <motion.span
                className="inline-block origin-left whitespace-nowrap"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.8 }}
              >
                y ahora CAHAD.
              </motion.span>
            </p>
          </div>

          <div className="mt-12 overflow-hidden rounded-[20px] border border-[var(--kiin-border)] bg-[var(--kiin-surface)] max-md:mx-auto max-md:max-w-[390px] md:rounded-[28px] lg:mt-14">
            <HeroShot theme="light" className="dark:hidden" />
            <HeroShot theme="dark" className="hidden dark:block" />
          </div>
          <p className="mt-4 text-sm text-[var(--kiin-muted)]">Así se ve Kiin. Los nombres de los profesores son de ejemplo.</p>
        </section>

        <section id="facultades" className={`${wrap} py-20 lg:py-28`}>
          <h2 className={h2}>Facultades disponibles</h2>
          <p className="mt-5 max-w-[65ch] text-lg leading-relaxed text-[var(--kiin-muted)]">
            Elige la tuya y empieza a armar tu horario.
          </p>
          <ul className="mt-10 border-b border-[var(--kiin-border)]">
            {FACULTIES.map(([id, short, name, isNew]) => (
              <motion.li
                key={id}
                className="border-t border-[var(--kiin-border)]"
                initial="hidden"
                whileInView="shown"
                viewport={{ once: true, amount: 0.6 }}
                variants={isNew ? { hidden: { opacity: 0, x: -32 }, shown: { opacity: 1, x: 0 } } : undefined}
                transition={{ duration: 0.7, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
              >
                <Link
                  href={`/generador/fac/${id}`}
                  className={`group grid grid-cols-[1fr_auto] items-center gap-x-6 rounded-xl py-6 sm:grid-cols-[minmax(0,4fr)_minmax(0,6fr)_auto] ${focusRing}`}
                >
                  <span className="flex items-center gap-3 text-3xl font-bold tracking-[-0.03em] transition-colors group-hover:text-[var(--kiin-primary-strong)] sm:text-4xl">
                    {short}
                    {isNew && (
                      <motion.span
                        className="inline-flex origin-left items-center gap-1.5 overflow-hidden rounded-full bg-[var(--kiin-primary-soft)] px-3 py-1 text-sm tracking-normal text-[var(--kiin-primary-strong)]"
                        variants={{ hidden: { scale: 0 }, shown: { scale: 1 } }}
                        transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.9 }}
                      >
                        <motion.span
                          variants={{ hidden: { y: 22 }, shown: { y: 0 } }}
                          transition={{ duration: 0.8, delay: 1.2, ease: [0.16, 1, 0.3, 1] }}
                        >
                          <PartyPopper aria-hidden="true" className="h-4 w-4" />
                        </motion.span>
                        Nueva
                      </motion.span>
                    )}
                  </span>
                  <span className="text-lg text-[var(--kiin-muted)] max-sm:row-start-2">{name}</span>
                  <ArrowRight
                    aria-hidden="true"
                    className="h-6 w-6 text-[var(--kiin-primary-strong)] transition-transform group-hover:translate-x-1 max-sm:row-span-2 max-sm:row-start-1 max-sm:col-start-2"
                  />
                </Link>
              </motion.li>
            ))}
          </ul>
          <p className="mt-8 text-center text-lg text-[var(--kiin-muted)]">
            ¿Falta la tuya?{' '}
            <a
              href={WA_COMMUNITY}
              target="_blank"
              rel="noreferrer"
              className={`whitespace-nowrap rounded py-3 font-semibold text-[var(--kiin-primary-strong)] underline underline-offset-4 ${focusRing}`}
            >
              Pídela aquí
            </a>
          </p>
        </section>

        <section className={`${wrap} grid items-center gap-10 py-20 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:py-28`}>
          <div>
            <h2 className={h2}>Esto es lo que te ahorras</h2>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-[var(--kiin-muted)]">
              Los horarios llegan en archivos largos, en Excel, PDF o imagen, y pueden cambiar antes de que te inscribas.
              Kiin encuentra los grupos que sí caben juntos.
            </p>
          </div>
          <motion.div
            aria-hidden="true"
            className="overflow-hidden rounded-2xl bg-white"
            initial="all"
            whileInView="picked"
            viewport={{ once: true, amount: 0.6 }}
          >
            <div className="grid w-[910px] max-sm:-ml-[96px] grid-cols-[96px_130px_54px_70px_repeat(5,112px)] font-[Calibri,Carlito,Arial,sans-serif] text-[13px] leading-tight text-gray-800">
              {SHEET_HEAD.map((cell) => (
                <b key={cell} className="border-[0.5px] border-[#385d8a] bg-[#4f81bd] px-2 py-[11px] text-white">
                  {cell}
                </b>
              ))}
              {SHEET_ROWS.map(({ picked, cells }, row) => (
                <motion.div
                  key={row}
                  className="col-span-full grid grid-cols-subgrid"
                  variants={{ all: { opacity: 1 }, picked: { opacity: picked ? 1 : 0.22 } }}
                  transition={{ delay: 0.5 + row * 0.09, duration: 0.45 }}
                >
                  {cells.map((cell, column) => (
                    <motion.span
                      key={column}
                      className="min-h-[34px] border-[0.5px] border-[#95b3d7] px-2 py-[9px]"
                      style={{ backgroundColor: row % 2 ? '#dce6f1' : '#b8cce4' }}
                      variants={picked ? { picked: { backgroundColor: '#d9c9ff' } } : undefined}
                      transition={{ delay: 0.5 + row * 0.09, duration: 0.45 }}
                    >
                      {cell}
                    </motion.span>
                  ))}
                </motion.div>
              ))}
            </div>
          </motion.div>
        </section>

        <section className={`${wrap} py-20 lg:py-28`}>
          <div>
            <h2 className={h2}>Tú decides qué importa más</h2>
          </div>
          <div className="mt-10 space-y-12 lg:hidden">
            {VIEWS.map((item) => (
              <div key={item.src} className="grid items-center gap-5 sm:grid-cols-2 sm:gap-8">
                <div>
                  <h3 className="text-xl font-bold tracking-[-0.02em]">{item.title}</h3>
                  <p className="mt-1 leading-relaxed text-[var(--kiin-muted)]">{item.text}</p>
                </div>
                <Shot
                  src={`${item.src}-m`}
                  alt={item.cropAlt}
                  width={item.crop[0]}
                  height={item.crop[1]}
                  sizes="(min-width: 640px) 45vw, 92vw"
                  className="h-auto w-full rounded-2xl border border-[var(--kiin-border)]"
                />
              </div>
            ))}
          </div>
          <div
            ref={tabs}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            className="mt-14 hidden grid-cols-[4fr_8fr] items-start gap-10 lg:grid"
          >
            <div className="flex flex-col gap-2">
              {VIEWS.map((item, index) => (
                <button
                  key={item.src}
                  type="button"
                  aria-pressed={view === index}
                  onClick={() => {
                    setView(index);
                    setChosen(true);
                  }}
                  className={`relative rounded-2xl px-5 py-4 text-left transition-colors ${focusRing} ${
                    view === index ? '' : 'hover:bg-[var(--kiin-surface-2)]'
                  }`}
                >
                  {view === index && (
                    <motion.span
                      layoutId="active-view"
                      className="absolute inset-0 rounded-2xl border border-[var(--kiin-primary-border)] bg-[var(--kiin-primary-soft)]"
                      transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                    />
                  )}
                  <span className="relative block text-xl font-bold tracking-[-0.02em]">{item.title}</span>
                  <span className="relative mt-1 block leading-relaxed text-[var(--kiin-muted)]">{item.text}</span>
                </button>
              ))}
            </div>
            <div className="relative aspect-[30/19] overflow-hidden rounded-[20px] border border-[var(--kiin-border)] bg-[var(--kiin-surface)]">
              {VIEWS.map((item, index) => (
                <motion.div
                  key={item.src}
                  aria-hidden={view !== index}
                  className="absolute inset-0"
                  initial={false}
                  animate={{ opacity: view === index ? 1 : 0, scale: view === index ? 1 : 1.025 }}
                  transition={{ duration: 0.35 }}
                >
                  <Shot
                    src={`${item.src}-d`}
                    alt={item.alt}
                    width={2160}
                    height={1368}
                    sizes="780px"
                    className="h-full w-full object-cover"
                  />
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#4c1d95] py-20 text-white lg:py-28">
          <div className={wrap}>
            <h2 className="text-[clamp(2.5rem,7vw,5.75rem)] font-bold leading-[1.02] tracking-[-0.04em]">
              Ya que lo tienes,
              <br />
              <span className="text-[#d9c9ff]">llévatelo</span>
            </h2>
            <dl className="mt-12 grid gap-x-12 sm:grid-cols-2 lg:mt-16">
              {EXPORTS.map(([Icon, name, use]) => (
                <div key={name} className="border-t border-white/25 py-5">
                  <dt className="flex items-center gap-4 text-xl font-bold">
                    <Icon aria-hidden="true" strokeWidth={1.75} className="h-7 w-7 shrink-0 text-[#d9c9ff]" />
                    {name}
                  </dt>
                  <dd className="mt-1 pl-11 text-[#e9ddff]">{use}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="motivacion" className="bg-[#211a33] py-20 text-[#f4f0fb] dark:bg-[var(--kiin-surface-2)] lg:py-28">
          <div className={`${wrap} grid items-center gap-12 md:grid-cols-[5fr_7fr] lg:gap-20`}>
            <Image src="/img/logo/color_white.png" alt="" width={320} height={320} className="h-auto w-44 md:w-full md:max-w-[320px]" />
            <div>
              <h2 className={h2}>Motivación</h2>
              <div className="mt-6 max-w-[58ch] space-y-5 text-lg leading-relaxed">
                <p>
                  Sabemos que la carga académica es un dolor de... profesores que chocan entre sí, materias que no puedes tomar
                  por elegir a un docente, actualizaciones constantes y el horrible Excel.
                </p>
                <p>
                  Esto inició como proyecto escolar, pero nos sorprendió tanto la aceptación que, aun después de aprobar la
                  materia, decidimos continuar y lanzar una versión pública.
                </p>
                <p>
                  Quizá no podamos mejorar SICEI, pero sí ofrecerte una forma más sencilla y eficiente de planear tu carga.
                </p>
                <p className="font-semibold text-[#d9c9ff]">El equipo de Kiin</p>
              </div>
              <p className="mt-8 max-w-[58ch] border-t border-white/15 pt-6 leading-relaxed text-[#d5cce6]">
                K’iin significa sol, día y tiempo en maya.
              </p>
            </div>
          </div>
        </section>

        <section id="equipo" className={`${wrap} py-20 lg:py-28`}>
          <h2 className={h2}>De estudiantes para estudiantes</h2>
          <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-[var(--kiin-muted)]">Este proyecto es posible gracias a:</p>
          <div className="mt-10 space-y-12 lg:mt-14">
            <Team title="Core" icon={Star} tone="bg-[#7c3aed] text-white" members={CORE} />
            <Team
              title="Otros"
              icon={HeartHandshake}
              tone="bg-[var(--kiin-primary-soft)] text-[var(--kiin-primary-strong)]"
              members={OTHERS}
            />
            <p className="mx-auto max-w-[46ch] text-balance text-center leading-relaxed text-[var(--kiin-muted)]">
              <strong className="mb-1 block text-2xl tracking-[-0.02em] text-[var(--kiin-text)]">Y... ¿tú?</strong>
              Kiin es de código abierto: si programas, diseñas o encontraste un error y quieres apoyar, puedes ayudar a mejorarlo.{' '}
              <a
                href={`${GITHUB}/blob/main/CONTRIBUTING.md`}
                target="_blank"
                rel="noreferrer"
                className={`rounded font-bold text-[var(--kiin-primary-strong)] underline underline-offset-4 ${focusRing}`}
              >
                Súmate
              </a>
            </p>
          </div>
        </section>

        <section id="faq" className={`${wrap} grid gap-10 pb-20 pt-10 lg:grid-cols-[5fr_7fr] lg:gap-16 lg:pb-28 lg:pt-14`}>
          <div>
            <h2 className={h2}>Preguntas frecuentes</h2>
          </div>
          <div className="border-t border-[var(--kiin-border)]">
            {FAQS.map(([question, answer], index) => (
              <details key={question} open={index === 0} className="group border-b border-[var(--kiin-border)]">
                <summary
                  className={`flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-5 text-lg font-bold [&::-webkit-details-marker]:hidden ${focusRing}`}
                >
                  {question}
                  <Plus aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform duration-200 group-open:rotate-45" />
                </summary>
                <p className="max-w-[60ch] pb-6 leading-relaxed text-[var(--kiin-muted)]">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={`${wrap} pb-24 pt-8 lg:pb-32`}>
          <div className="flex flex-col items-start gap-8 md:flex-row md:items-end md:justify-between">
            <h2 className={h2}>
              Tu próximo semestre
              <br /> empieza aquí
            </h2>
            <StartButton />
          </div>
        </section>

        <footer className={wrap}>
          <div className="flex flex-col gap-4 border-t border-[var(--kiin-border)] pb-28 pt-8 text-sm md:flex-row md:justify-between">
            <p>Kiin no es un sistema oficial de inscripción.</p>
            <div className="-my-3 flex flex-wrap gap-x-6 underline underline-offset-4 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:min-w-11 [&>a]:items-center">
              <a href={WA_COMMUNITY} target="_blank" rel="noreferrer">Comunidad de WhatsApp</a>
              <a href={WA_SUPPORT} target="_blank" rel="noreferrer">Ayuda y errores</a>
              <a href={GITHUB} target="_blank" rel="noreferrer">GitHub</a>
            </div>
          </div>
        </footer>
      </main>
    </MotionConfig>
  );
};

export default HomeContent;
