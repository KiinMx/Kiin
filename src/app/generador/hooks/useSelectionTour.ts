"use client";

import type { DriveStep, Driver } from "driver.js";
import { useCallback, useEffect, useRef } from "react";
import { createKiinDriver, filterAvailableSteps } from "./useGuidedTour";

export const SELECTION_TOUR_SEEN_KEY = "kiin-selection-tour-seen-v1";

const buildSteps = (scope: string, isMobile: boolean): DriveStep[] => {
  const side = isMobile ? "bottom" : "right";

  return [
    {
      popover: {
        title: "Fija materias y profesores",
        description:
          "En «Mi selección» decides qué materias y profesores no pueden faltar en tus combinaciones. Te muestro cómo funciona.",
      },
    },
    {
      element: `${scope} [data-tour="selection-summary"]`,
      skipMissingElement: true,
      popover: {
        title: "Tu selección de un vistazo",
        description:
          "Aquí ves cuántas materias llevas y cuántos créditos suman. Los pines no cambian estos números: solo limitan las combinaciones que genera Kiin.",
        side: "bottom",
      },
    },
    {
      element: `${scope} [data-tour="selection-card"]`,
      skipMissingElement: true,
      popover: {
        title: "Cada materia es una tarjeta",
        description:
          "Cada tarjeta resume la materia, sus grupos y sus profesores. Las acciones de fijación viven aquí.",
        side,
      },
    },
    {
      element: `${scope} [data-tour="pin-subject"]`,
      skipMissingElement: true,
      popover: {
        title: "Fijar una materia",
        description:
          "Toca el pin de la materia para que aparezca en todas las combinaciones. Vuelve a tocarlo para quitar la fijación.",
        side,
      },
    },
    {
      element: `${scope} [data-tour="pin-professor"]`,
      skipMissingElement: true,
      popover: {
        title: "Fijar un profesor",
        description:
          "Elige un profesor de la lista para que Kiin solo considere sus grupos en esa materia. Si no fijas ninguno, se consideran todos.",
        side,
      },
    },
    {
      element: `${scope} [data-tour="remove-subject"]`,
      skipMissingElement: true,
      popover: {
        title: "Quitar de la selección",
        description:
          "La papelera elimina la materia de Mi selección. No borra tus planes ni la configuración del resto del horario.",
        side,
      },
    },
    {
      popover: {
        title: "Los pines se guardan solos",
        description:
          "Tus fijaciones se guardan en este navegador y también viajan en los enlaces compartidos. Puedes repetir este recorrido con «Cómo fijar».",
      },
    },
  ];
};

export function useSelectionTour() {
  const tourRef = useRef<Driver | null>(null);

  const startSelectionTour = useCallback(() => {
    if (typeof window === "undefined") return;

    tourRef.current?.destroy();

    const isMobile = window.matchMedia("(max-width: 1023px)").matches;
    const scope = isMobile
      ? '[data-tour="mobile-sidebar"][data-open="true"]'
      : '[data-tour="desktop-sidebar"]';
    const steps = filterAvailableSteps(buildSteps(scope, isMobile));
    const tour = createKiinDriver(steps, () => {
      localStorage.setItem(SELECTION_TOUR_SEEN_KEY, "1");
    });

    localStorage.setItem(SELECTION_TOUR_SEEN_KEY, "1");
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

  return { startSelectionTour };
}
