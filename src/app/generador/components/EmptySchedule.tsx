"use client";

import { AlertTriangle, ArrowRight, CalendarPlus, Layers, Sparkles } from "lucide-react";

interface EmptyScheduleProps {
  variant: "no-pes" | "no-subjects" | "no-combinations" | "loading" | "error";
  onOpenSubjects: () => void;
  onAllowConflicts?: () => void;
  onClearFreeDays?: () => void;
  error?: string | null;
  onRetry?: () => void;
}

export function EmptySchedule({
  variant,
  onOpenSubjects,
  onAllowConflicts,
  onClearFreeDays,
  error,
  onRetry,
}: EmptyScheduleProps) {
  if (variant === "loading") {
    return (
      <div className="overflow-hidden rounded-3xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-4 shadow-sm">
        <div className="h-10 animate-pulse rounded-2xl bg-[var(--kiin-surface-2)]" />
        <div className="mt-3 grid grid-cols-6 gap-2">
          {Array.from({ length: 30 }).map((_, index) => (
            <div
              key={index}
              className="h-14 animate-pulse rounded-xl bg-[var(--kiin-surface-2)]"
            />
          ))}
        </div>
      </div>
    );
  }

  if (variant === "error") {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center dark:border-amber-500/30 dark:bg-amber-500/10">
        <AlertTriangle className="mx-auto h-8 w-8 text-amber-500" />
        <h2 className="mt-3 text-base font-semibold text-[var(--kiin-text)]">
          No pudimos cargar los horarios
        </h2>
        <p className="mx-auto mt-1 max-w-md text-xs text-[var(--kiin-muted)]">
          {error ?? "Revisa tu conexión y vuelve a intentarlo."}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-4 rounded-full bg-[var(--kiin-primary)] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110"
          >
            Reintentar
          </button>
        )}
      </div>
    );
  }

  if (variant === "no-combinations") {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50/70 p-8 text-center dark:border-amber-500/30 dark:bg-amber-500/10">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
          <AlertTriangle className="h-6 w-6" />
        </span>
        <h2 className="mt-3 text-base font-semibold text-[var(--kiin-text)]">
          No encontramos combinaciones
        </h2>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[var(--kiin-muted)]">
          Las materias seleccionadas se cruzan entre sí, tus días libres no dejan espacio, o la
          cantidad de materias por horario es muy alta.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {onAllowConflicts && (
            <button
              type="button"
              onClick={onAllowConflicts}
              className="rounded-full bg-[var(--kiin-primary)] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-110"
            >
              Permitir choques
            </button>
          )}
          {onClearFreeDays && (
            <button
              type="button"
              onClick={onClearFreeDays}
              className="rounded-full border border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-4 py-2 text-xs font-semibold text-[var(--kiin-text)] transition hover:bg-[var(--kiin-surface-2)]"
            >
              Quitar días libres
            </button>
          )}
        </div>
      </div>
    );
  }

  const isNoPes = variant === "no-pes";

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-8 text-center shadow-sm sm:p-12">
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[var(--kiin-primary-soft)] blur-2xl" />
      <div className="pointer-events-none absolute -bottom-20 -left-16 h-56 w-56 rounded-full bg-sky-100/60 blur-3xl dark:bg-sky-500/10" />
      <div className="relative">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-3xl bg-[var(--kiin-primary-soft)] text-[var(--kiin-primary-strong)]">
          {isNoPes ? <Layers className="h-7 w-7" /> : <Sparkles className="h-7 w-7" />}
        </span>
        <h2 className="mt-4 text-xl font-semibold tracking-tight text-[var(--kiin-text)]">
          {isNoPes ? "Empieza con tu plan de estudios" : "Tu horario está a un clic"}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[var(--kiin-muted)]">
          {isNoPes
            ? "Elige uno o más planes para ver solo las materias que te corresponden. Después selecciona lo que quieras cursar."
            : "Selecciona tus materias y Kiin generará todas las combinaciones sin choques, con créditos, grupos, profesores y aulas."}
        </p>
        <button
          type="button"
          onClick={onOpenSubjects}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[var(--kiin-primary)] px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-[var(--kiin-primary-shadow)] transition hover:-translate-y-0.5 hover:brightness-110"
        >
          {isNoPes ? "Elegir plan de estudios" : "Seleccionar materias"}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-[10px] font-medium text-[var(--kiin-muted)]">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--kiin-surface-2)] px-2.5 py-1">
            <CalendarPlus className="h-3 w-3 text-[var(--kiin-primary)]" /> Exporta a .ics, PNG o PDF
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--kiin-surface-2)] px-2.5 py-1">
            <Sparkles className="h-3 w-3 text-[var(--kiin-primary)]" /> Sin registro
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--kiin-surface-2)] px-2.5 py-1">
            <Layers className="h-3 w-3 text-[var(--kiin-primary)]" /> Comparación instantánea
          </span>
        </div>
      </div>
    </div>
  );
}
