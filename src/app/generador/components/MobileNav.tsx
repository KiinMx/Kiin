"use client";

import { BookOpen, CalendarDays, ListFilter } from "lucide-react";

interface MobileNavProps {
  active: "subjects" | "schedule" | "summary";
  onOpenSubjects: () => void;
  onShowSchedule: () => void;
  onOpenSummary: () => void;
  subjectCount: number;
}

export function MobileNav({
  active,
  onOpenSubjects,
  onShowSchedule,
  onOpenSummary,
  subjectCount,
}: MobileNavProps) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--kiin-border)] bg-[var(--kiin-surface)]/95 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md lg:hidden"
      aria-label="Navegación del generador"
    >
      <div className="mx-auto grid max-w-md grid-cols-3 gap-1">
        <button
          type="button"
          onClick={onOpenSubjects}
          data-tour="mobile-subjects"
          className={`relative flex flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[9px] font-semibold transition ${
            active === "subjects"
              ? "bg-[var(--kiin-primary-soft)] text-[var(--kiin-primary-strong)]"
              : "text-[var(--kiin-muted)]"
          }`}
        >
          <ListFilter className="h-4 w-4" />
          Materias
          {subjectCount > 0 && (
            <span className="absolute right-4 top-0.5 rounded-full bg-[var(--kiin-primary)] px-1 text-[8px] font-bold text-white">
              {subjectCount}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={onShowSchedule}
          data-tour="mobile-schedule"
          className={`flex flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[9px] font-semibold transition ${
            active === "schedule"
              ? "bg-[var(--kiin-primary-soft)] text-[var(--kiin-primary-strong)]"
              : "text-[var(--kiin-muted)]"
          }`}
        >
          <CalendarDays className="h-4 w-4" />
          Horario
        </button>
        <button
          type="button"
          onClick={onOpenSummary}
          data-tour="mobile-summary"
          className={`flex flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[9px] font-semibold transition ${
            active === "summary"
              ? "bg-[var(--kiin-primary-soft)] text-[var(--kiin-primary-strong)]"
              : "text-[var(--kiin-muted)]"
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Resumen
        </button>
      </div>
    </nav>
  );
}
