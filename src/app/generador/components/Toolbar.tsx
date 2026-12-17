"use client";

import type { Day, ScheduleCombination } from "@/lib/catalog/types";
import { DAYS } from "@/lib/catalog/types";
import type { SortStrategy } from "../lib/generator";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  GraduationCap,
  ListFilter,
  Share2
} from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

function BuyMeCoffeeButton() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const script = document.createElement("script");
    script.type = "text/javascript";
    script.src = "https://cdnjs.buymeacoffee.com/1.0.0/button.prod.min.js";
    script.setAttribute("data-name", "bmc-button");
    script.setAttribute("data-slug", "ikino");
    script.setAttribute("data-color", "#FFDD00");
    script.setAttribute("data-emoji", "☕");
    script.setAttribute("data-font", "Poppins");
    script.setAttribute("data-text", "Invítame un café");
    script.setAttribute("data-outline-color", "#000000");
    script.setAttribute("data-font-color", "#000000");
    script.setAttribute("data-coffee-color", "#ffffff");
    container.appendChild(script);

    return () => {
      container.innerHTML = "";
    };
  }, []);

  return <div ref={containerRef} className="inline-flex items-center" />;
}

interface ToolbarProps {
  periodLabel?: string;
  catalogDateLabel?: string | null;
  selectedCount: number;
  subjectCount: number;
  minSubjectCount: number;
  maxSubjectCount: number;
  onSubjectCountChange: (value: number) => void;
  includeConflicts: boolean;
  onToggleConflicts: () => void;
  freeDays: Day[];
  onToggleFreeDay: (day: Day) => void;
  sort: SortStrategy;
  onSortChange: (value: SortStrategy) => void;
  combinations: number;
  currentIndex: number;
  onPrevious: () => void;
  onNext: () => void;
  combination: ScheduleCombination | null;
  actions: ReactNode;
  onShare: () => void;
  onOpenSubjects: () => void;
  onOpenSummary: () => void;
}

const sortLabels: Record<SortStrategy, string> = {
  recommended: "Recomendado",
  credits: "Más créditos",
  "fewest-days": "Menos días",
  earliest: "Termina antes",
};

export function Toolbar({
  periodLabel,
  catalogDateLabel,
  selectedCount,
  subjectCount,
  minSubjectCount,
  maxSubjectCount,
  onSubjectCountChange,
  includeConflicts,
  onToggleConflicts,
  freeDays,
  onToggleFreeDay,
  sort,
  onSortChange,
  combinations,
  currentIndex,
  onPrevious,
  onNext,
  combination,
  actions,
  onShare,
  onOpenSubjects,
  onOpenSummary,
}: ToolbarProps) {
  const sliderDisabled = maxSubjectCount <= 1;
  const clampedCount = Math.min(subjectCount, Math.max(minSubjectCount, maxSubjectCount));
  const sliderProgress =
    maxSubjectCount > minSubjectCount
      ? ((clampedCount - minSubjectCount) / (maxSubjectCount - minSubjectCount)) * 100
      : 100;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <BuyMeCoffeeButton />
            {periodLabel && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--kiin-surface-2)] px-2.5 py-1 text-[10px] font-semibold text-[var(--kiin-muted)] ring-1 ring-[var(--kiin-border)]">
                <CalendarDays className="h-3 w-3" /> {periodLabel}
              </span>
            )}
            {catalogDateLabel && (
              <span
                title="Fecha de actualización del catálogo"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/70 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold leading-none text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-300"
              >
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:animate-none" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Horarios de {catalogDateLabel}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[var(--kiin-text)] sm:text-3xl">
            Compara, ajusta y elige
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--kiin-muted)]">
            {selectedCount === 0
              ? "Selecciona tus materias para empezar a generar combinaciones."
              : `${selectedCount} ${selectedCount === 1 ? "materia seleccionada" : "materias seleccionadas"} · ${combinations} ${
                  combinations === 1 ? "combinación" : "combinaciones"
                } ${includeConflicts ? "válidas y con choques" : "sin choques"}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenSubjects}
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-3 py-2 text-[11px] font-semibold text-[var(--kiin-text)] transition hover:border-[var(--kiin-primary-border)] hover:bg-[var(--kiin-surface-2)] lg:hidden"
          >
            <ListFilter className="h-3.5 w-3.5" /> Materias
          </button>
          <button
            type="button"
            onClick={onShare}
            data-tour="share"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-3 py-2 text-[11px] font-semibold text-[var(--kiin-text)] transition hover:border-[var(--kiin-primary-border)] hover:bg-[var(--kiin-surface-2)]"
          >
            <Share2 className="h-3.5 w-3.5" /> Compartir
          </button>
          {actions}
          <button
            type="button"
            onClick={onOpenSummary}
            className="hidden items-center gap-1.5 rounded-full border border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-3 py-2 text-[11px] font-semibold text-[var(--kiin-text)] transition hover:border-[var(--kiin-primary-border)] lg:inline-flex xl:hidden"
          >
            <GraduationCap className="h-3.5 w-3.5" /> Resumen
          </button>
        </div>
      </div>

      <div
        data-tour="controls"
        className="rounded-3xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-3 shadow-sm sm:p-4"
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 rounded-2xl bg-[var(--kiin-surface-2)] p-1">
                <button
                  type="button"
                  onClick={onPrevious}
                  disabled={currentIndex <= 0 || combinations === 0}
                  className="rounded-xl p-2 text-[var(--kiin-text)] transition hover:bg-[var(--kiin-surface)] disabled:cursor-not-allowed disabled:opacity-35"
                  aria-label="Combinación anterior"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[64px] px-1 text-center text-[11px] font-bold text-[var(--kiin-text)]">
                  {combinations === 0 ? "—" : `${currentIndex + 1} / ${combinations}`}
                </span>
                <button
                  type="button"
                  onClick={onNext}
                  disabled={currentIndex >= combinations - 1 || combinations === 0}
                  className="rounded-xl p-2 text-[var(--kiin-text)] transition hover:bg-[var(--kiin-surface)] disabled:cursor-not-allowed disabled:opacity-35"
                  aria-label="Siguiente combinación"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              {combination && (
                <div className="hidden items-center gap-2 sm:flex">
                  <Stat icon={<Clock3 className="h-3 w-3" />} label={`${combination.totalCredits} cr.`} />
                  <Stat
                    icon={<CalendarDays className="h-3 w-3" />}
                    label={`${combination.campusDays} ${combination.campusDays === 1 ? "día" : "días"}`}
                  />
                  {combination.gapMinutes > 0 && (
                    <Stat
                      icon={<AlertTriangle className="h-3 w-3" />}
                      label={`${Math.round(combination.gapMinutes / 60)}h hueco`}
                      tone="amber"
                    />
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface-2)] px-2.5 py-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--kiin-subtle)]">
                  Ordenar
                </span>
                <select
                  value={sort}
                  onChange={(event) => onSortChange(event.target.value as SortStrategy)}
                  className="bg-transparent text-[11px] font-semibold text-[var(--kiin-text)] outline-none"
                >
                  {Object.entries(sortLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={onToggleConflicts}
                className={`inline-flex items-center gap-1.5 rounded-2xl border px-2.5 py-1.5 text-[10px] font-semibold transition ${
                  includeConflicts
                    ? "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
                    : "border-[var(--kiin-border)] bg-[var(--kiin-surface)] text-[var(--kiin-muted)] hover:bg-[var(--kiin-surface-2)]"
                }`}
                aria-pressed={includeConflicts}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    includeConflicts ? "bg-rose-500" : "bg-slate-300 dark:bg-slate-600"
                  }`}
                />
                Permitir choques
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--kiin-subtle)]">
                  Materias por horario
                </span>
                <span className="rounded-full bg-[var(--kiin-primary-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--kiin-primary-strong)]">
                  {subjectCount}
                </span>
              </div>
              <input
                type="range"
                min={minSubjectCount}
                max={Math.max(minSubjectCount, maxSubjectCount)}
                step={1}
                value={clampedCount}
                onChange={(event) => onSubjectCountChange(Number(event.target.value))}
                disabled={sliderDisabled}
                className="kiin-range mt-2 w-full"
                style={{
                  background: `linear-gradient(90deg, var(--kiin-primary) 0%, var(--kiin-primary) ${sliderProgress}%, var(--kiin-surface-2) ${sliderProgress}%, var(--kiin-surface-2) 100%)`,
                }}
                aria-label="Cantidad de materias por combinación"
              />
              <div className="mt-1 flex justify-between text-[9px] font-medium text-[var(--kiin-subtle)]">
                <span>{minSubjectCount}</span>
                <span>
                  {sliderDisabled
                    ? "Selecciona más materias para combinar"
                    : `${maxSubjectCount} ${maxSubjectCount === 1 ? "materia" : "materias"}`}
                </span>
              </div>
            </div>

            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--kiin-subtle)]">
                Días libres
              </span>
              <div className="mt-2 flex items-center gap-1">
                {DAYS.map((day) => {
                  const active = freeDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => onToggleFreeDay(day)}
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-[10px] font-bold uppercase transition ${
                        active
                          ? "bg-[var(--kiin-primary)] text-white shadow-sm"
                          : "bg-[var(--kiin-surface-2)] text-[var(--kiin-muted)] hover:bg-[var(--kiin-primary-soft)] hover:text-[var(--kiin-primary-strong)]"
                      }`}
                      title={active ? `Quitar ${day} libre` : `Quiero ${day} libre`}
                      aria-pressed={active}
                    >
                      {day.slice(0, 2)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({
  icon,
  label,
  tone = "default",
}: {
  icon: ReactNode;
  label: string;
  tone?: "default" | "amber";
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
        tone === "amber"
          ? "bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20"
          : "bg-[var(--kiin-surface-2)] text-[var(--kiin-muted)]"
      }`}
    >
      {icon}
      {label}
    </span>
  );
}
