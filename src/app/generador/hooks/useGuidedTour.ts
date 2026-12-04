"use client";

import { driver, type DriveStep, type Driver } from "driver.js";
import "driver.js/dist/driver.css";
import { useCallback, useEffect, useRef } from "react";

export const TOUR_SEEN_KEY = "kiin-tour-seen-v1";

const welcomeStep: DriveStep = {
  popover: {
    title: "Bienvenido a Kiin",
    description:
      "Te muestro lo esencial para armar tu horario en menos de un minuto. Puedes cerrar este tour y repetirlo cuando quieras con el botón de ayuda junto a Compartir.",
  },
};

const finalStep: DriveStep = {
  popover: {
    title: "Listo para empezar",
    description:
      "Tu configuración se guarda automáticamente en este navegador. Cuando quieras repasar el tour, usa el botón de ayuda junto a Compartir.",
  },
};

const desktopSteps: DriveStep[] = [
  welcomeStep,
  {
    element: '[data-tour="desktop-sidebar"] [data-tour="plan"]',
    popover: {
      title: "Elige tu plan de estudios",
      description:
        "Selecciona uno o varios PE. Kiin solo mostrará las materias que pertenecen a esos planes.",
      side: "right",
    },
  },
  {
    element: '[data-tour="desktop-sidebar"] [data-tour="search"]',
    skipMissingElement: true,
    popover: {
      title: "Busca tus materias",
      description:
        "Escribe el nombre sin preocuparte por acentos. También puedes explorar por semestre en la lista de abajo.",
      side: "right",
    },
  },
  {
    element: '[data-tour="desktop-sidebar"] [data-tour="obligatory"]',
    skipMissingElement: true,
    popover: {
      title: "Explora las obligatorias",
      description:
        "Ábrelas por semestre y toca una tarjeta para agregarla. El botón «Ver» muestra grupos, profesores y aulas.",
      side: "right",
    },
  },
  {
    element: '[data-tour="desktop-sidebar"] [data-tour="optatives"]',
    skipMissingElement: true,
    popover: {
      title: "Las optativas van directo",
      description:
        "Aquí no hay menús extra: cada optativa es una tarjeta con los semestres en los que se oferta.",
      side: "right",
    },
  },
  {
    element: '[data-tour="desktop-sidebar"] [data-tour="selection-tab"]',
    skipMissingElement: true,
    popover: {
      title: "Fija lo importante",
      description:
        "En «Mi selección» puedes fijar materias o profesores para que siempre aparezcan en tus combinaciones.",
      side: "right",
    },
  },
  {
    element: '[data-tour="controls"]',
    popover: {
      title: "Ajusta las combinaciones",
      description:
        "Elige cuántas materias combinar, marca días libres, permite choques y ordena por recomendación, créditos, días o hora de salida.",
      side: "bottom",
    },
  },
  {
    element: '[data-tour="schedule"]',
    popover: {
      title: "Compara tu horario",
      description:
        "Aquí ves la semana completa. Pasa el cursor sobre un bloque para ver profesor, aula y horario; en móvil, tócalo.",
      side: "bottom",
    },
  },
  {
    element: '[data-tour="share"]',
    popover: {
      title: "Comparte tu configuración",
      description:
        "Este botón copia un enlace corto con tus planes, materias, pines y filtros. Quien lo abra verá exactamente tu propuesta.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: '[data-tour="export"]',
    popover: {
      title: "Exporta tu horario",
      description:
        "Descarga tu horario en PDF o PNG para compartirlo, o en .ics para Google Calendar, Outlook y Apple Calendar.",
      side: "bottom",
      align: "end",
    },
  },
  finalStep,
];

const mobileSteps: DriveStep[] = [
  welcomeStep,
  {
    element: '[data-tour="mobile-subjects"]',
    popover: {
      title: "Tus materias",
      description:
        "Toca aquí para abrir el panel donde eliges tu plan, buscas materias y filtras por modalidad.",
      side: "top",
    },
  },
  {
    element: '[data-tour="controls"]',
    popover: {
      title: "Ajusta el horario",
      description:
        "Define cuántas materias combinar, marca días libres y decide si quieres ver también las combinaciones con choques.",
      side: "bottom",
    },
  },
  {
    element: '[data-tour="schedule"]',
    popover: {
      title: "Vista semanal",
      description:
        "Toca cualquier bloque de tiempo para ver la materia, el profesor, el aula y el horario exacto.",
      side: "bottom",
    },
  },
  {
    element: '[data-tour="share"]',
    popover: {
      title: "Comparte",
      description:
        "Copia un enlace corto con toda tu configuración para enviarlo por WhatsApp o donde quieras.",
      side: "bottom",
      align: "end",
    },
  },
  {
    element: '[data-tour="mobile-summary"]',
    popover: {
      title: "Revisa el resumen",
      description:
        "Aquí ves créditos, aulas, profesores y el detalle de la combinación que tienes activa.",
      side: "top",
    },
  },
  finalStep,
];

export const filterAvailableSteps = (steps: DriveStep[]): DriveStep[] =>
  steps.filter((step) => {
    if (typeof step.element !== "string" || !step.skipMissingElement) return true;
    return Boolean(document.querySelector(step.element));
  });

export const createKiinDriver = (
  steps: DriveStep[],
  onDestroyed?: () => void
): Driver =>
  driver({
    showProgress: true,
    progressText: "{{current}} de {{total}}",
    nextBtnText: "Siguiente",
    prevBtnText: "Atrás",
    doneBtnText: "Listo",
    closeBtnLabel: "Cerrar tutorial",
    overlayColor: "#090510",
    overlayOpacity: 0.68,
    stagePadding: 8,
    stageRadius: 16,
    smoothScroll: true,
    popoverClass: "kiin-driver",
    steps,
    onDestroyed,
  });

export function useGuidedTour() {
  const tourRef = useRef<Driver | null>(null);

  const startTour = useCallback(() => {
    if (typeof window === "undefined") return;

    tourRef.current?.destroy();

    const isMobile = window.matchMedia("(max-width: 1023px)").matches;
    const steps = filterAvailableSteps(isMobile ? mobileSteps : desktopSteps);
    const tour = createKiinDriver(steps, () => {
      localStorage.setItem(TOUR_SEEN_KEY, "1");
    });

    localStorage.setItem(TOUR_SEEN_KEY, "1");
    tourRef.current = tour;
    tour.drive();
  }, []);

  useEffect(
    () => () => {
      tourRef.current?.destroy();
      tourRef.current = null;
    },
    []
  );

  return { startTour };
}
