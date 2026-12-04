"use client";

import type { CatalogSubject, ScheduleCombination } from "@/lib/catalog/types";
import type { SubjectColor } from "../lib/colors";
import { getSubjectColorFromId } from "../lib/colors";
import { BookOpen, CalendarDays, CheckCircle2, Clock3, MapPin, User, X } from "lucide-react";
import type { ReactNode } from "react";
import { modalityClass, typeClass } from "./Badges";
import { CalendarActions } from "./CalendarActions";

interface SummaryPanelProps {
  combination: ScheduleCombination | null;
  selectedSubjectMap: Map<string, CatalogSubject>;
  colorBySubject: Record<string, SubjectColor>;
  periodLabel: string;
  catalogDateLabel?: string | null;
  onNotify: (message: string, tone?: "success" | "info" | "warning") => void;
  onClose?: () => void;
}

export function SummaryPanel({
  combination,
  selectedSubjectMap,
  colorBySubject,
  periodLabel,
  catalogDateLabel,
  onNotify,
  onClose,
}: SummaryPanelProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--kiin-surface)]">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--kiin-border)] px-4 py-3.5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold tracking-tight text-[var(--kiin-text)]">
            Resumen del horario
          </h2>
          <p className="mt-0.5 text-[10px] text-[var(--kiin-muted)]">
            {combination
              ? `${combination.groups.length} ${
                  combination.groups.length === 1 ? "materia" : "materias"
                } · ${combination.totalCredits} créditos`
              : "Sin combinación activa"}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[var(--kiin-muted)] transition hover:bg-[var(--kiin-surface-2)] hover:text-[var(--kiin-text)] xl:hidden"
            aria-label="Cerrar resumen"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {!combination ? (
          <div className="rounded-3xl border border-dashed border-[var(--kiin-border)] p-6 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-[var(--kiin-subtle)]" />
            <p className="mt-2 text-xs font-semibold text-[var(--kiin-text)]">
              Aún no hay horario
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--kiin-muted)]">
              Selecciona materias y ajusta las combinaciones para ver aquí el detalle de grupos,
              profesores y aulas.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div
              className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-[10px] font-semibold ${
                combination.hasConflict
                  ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20"
                  : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {combination.hasConflict ? "Este horario tiene choques" : "Sin choques de horario"}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Metric label="Materias" value={String(combination.groups.length)} />
              <Metric label="Créditos" value={String(combination.totalCredits)} accent />
              <Metric
                label="Días de clase"
                value={String(combination.campusDays)}
                icon={<CalendarDays className="h-3.5 w-3.5" />}
              />
              <Metric
                label="Huecos"
                value={
                  combination.gapMinutes > 0
                    ? `${Math.round((combination.gapMinutes / 60) * 10) / 10}h`
                    : "0h"
                }
                icon={<Clock3 className="h-3.5 w-3.5" />}
              />
            </div>

            <div className="space-y-2">
              {combination.groups.map((group) => {
                const subject = selectedSubjectMap.get(group.subjectId);
                const color =
                  colorBySubject[group.subjectId] ?? getSubjectColorFromId(group.subjectId);
                const type = subject?.type || group.type;
                const modality = group.modality || subject?.modality;

                return (
                  <div
                    key={group.id}
                    className="overflow-hidden rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface-2)]/40"
                    style={{ borderLeft: `4px solid ${color.strong}` }}
                  >
                    <div className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-[12px] font-semibold text-[var(--kiin-text)]">
                            {group.subjectName}
                          </h3>
                          <p className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-[var(--kiin-muted)]">
                            <User className="h-3 w-3 shrink-0" />
                            {group.professor}
                          </p>
                        </div>
                        <span
                          className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[9px] font-bold text-white"
                          style={{ backgroundColor: color.strong }}
                        >
                          Grupo {group.group}
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-1">
                          {type && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9px] font-medium ${typeClass(
                                type
                              )}`}
                            >
                              {type}
                            </span>
                          )}
                          {modality && (
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9px] font-medium ${modalityClass(
                                modality
                              )}`}
                            >
                              {modality}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 whitespace-nowrap text-[9px] font-medium text-[var(--kiin-subtle)]">
                          {group.credits} créditos
                        </span>
                      </div>

                      {group.slots.length === 0 ? (
                        <p className="mt-2 rounded-xl bg-[var(--kiin-surface)] px-2 py-1.5 text-[10px] text-[var(--kiin-muted)]">
                          Sin horario presencial · {group.modality || "Virtual"}
                        </p>
                      ) : (
                        <div className="mt-2 space-y-1">
                          {group.slots.map((slot, index) => (
                            <div
                              key={`${slot.day}-${slot.start}-${index}`}
                              className="flex items-center justify-between gap-2 rounded-xl bg-[var(--kiin-surface)] px-2 py-1.5 text-[9.5px] ring-1 ring-[var(--kiin-border)]"
                            >
                              <span className="font-semibold text-[var(--kiin-text)]">
                                {slot.day.slice(0, 3)}
                              </span>
                              <span className="tabular-nums text-[var(--kiin-muted)]">
                                {slot.start}–{slot.end}
                              </span>
                              <span className="inline-flex items-center gap-0.5 font-medium text-[var(--kiin-primary-strong)]">
                                <MapPin className="h-2.5 w-2.5" />
                                {slot.room || "S/A"}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-[var(--kiin-border)] pt-3">
              <CalendarActions
                groups={combination.groups}
                periodLabel={periodLabel}
                catalogDateLabel={catalogDateLabel}
                colorBySubject={colorBySubject}
                onNotify={onNotify}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  accent = false,
  icon,
}: {
  label: string;
  value: string;
  accent?: boolean;
  icon?: ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl p-2.5 ${
        accent ? "bg-[var(--kiin-primary-soft)]" : "bg-[var(--kiin-surface-2)]"
      }`}
    >
      <p
        className={`text-[9px] font-semibold uppercase tracking-wide ${
          accent ? "text-[var(--kiin-primary-strong)]" : "text-[var(--kiin-subtle)]"
        }`}
      >
        {label}
      </p>
      <p
        className={`mt-0.5 flex items-center gap-1 text-lg font-bold ${
          accent ? "text-[var(--kiin-primary-strong)]" : "text-[var(--kiin-text)]"
        }`}
      >
        {icon}
        {value}
      </p>
    </div>
  );
}
