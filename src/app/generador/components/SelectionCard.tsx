"use client";

import type { CatalogGroup, CatalogSubject, SelectedSubjectState } from "@/lib/catalog/types";
import type { SubjectColor } from "../lib/colors";
import { summarizeGroups } from "../lib/subjects";
import { Pin, Trash2, User, Users } from "lucide-react";
import { SubjectBadges } from "./Badges";

interface SelectionCardProps {
  subject: CatalogSubject;
  groups: CatalogGroup[];
  state: SelectedSubjectState;
  color: SubjectColor;
  onTogglePin: (subjectId: string) => void;
  onRemove: (subjectId: string) => void;
  onToggleProfessor: (subjectId: string, professor: string) => void;
}

export function SelectionCard({
  subject,
  groups,
  state,
  color,
  onTogglePin,
  onRemove,
  onToggleProfessor,
}: SelectionCardProps) {
  const professors = Array.from(new Set(groups.map((group) => group.professor))).sort((a, b) =>
    a.localeCompare(b, "es")
  );
  const summary = summarizeGroups(groups);

  return (
    <div
      data-tour="selection-card"
      className="overflow-hidden rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] shadow-none dark:shadow-sm"
      style={{ borderLeft: `4px solid ${color.strong}` }}
    >
      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h4 className="text-[13px] font-semibold leading-snug text-[var(--kiin-text)]">
              {subject.name}
            </h4>
            <div className="mt-1.5">
              <SubjectBadges
                subject={subject}
                modality={summary.modality}
                credits={summary.credits}
                compact
              />
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onTogglePin(subject.id)}
              data-tour="pin-subject"
              className={`rounded-full border p-1.5 transition ${
                state.pinned
                  ? "border-transparent text-white"
                  : "border-[var(--kiin-border)] text-[var(--kiin-muted)] hover:border-[var(--kiin-primary-border)] hover:text-[var(--kiin-primary)]"
              }`}
              style={state.pinned ? { backgroundColor: color.strong } : undefined}
              title={state.pinned ? "Quitar fijación de la materia" : "Fijar materia en todas las combinaciones"}
              aria-pressed={state.pinned}
            >
              <Pin className={`h-3.5 w-3.5 ${state.pinned ? "fill-current" : ""}`} />
            </button>
            <button
              type="button"
              onClick={() => onRemove(subject.id)}
              data-tour="remove-subject"
              className="rounded-full border border-[var(--kiin-border)] p-1.5 text-[var(--kiin-muted)] transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
              title="Quitar materia de la selección"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[var(--kiin-muted)]">
          <span className="inline-flex items-center gap-1">
            <Users className="h-3 w-3" /> {groups.length} {groups.length === 1 ? "grupo" : "grupos"}
          </span>
          <span className="inline-flex items-center gap-1">
            <User className="h-3 w-3" /> {professors.length}{" "}
            {professors.length === 1 ? "profesor" : "profesores"}
          </span>
          {state.pinned && (
            <span className="rounded-full bg-[var(--kiin-primary-soft)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--kiin-primary-strong)]">
              Fijada
            </span>
          )}
        </div>
      </div>

      <div
        data-tour="pin-professor"
        className="border-t border-[var(--kiin-border)] bg-[var(--kiin-surface-2)]/50 px-3 py-2"
      >
        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--kiin-subtle)]">
          Fijar profesor
        </p>
        {professors.length === 0 ? (
          <p className="pb-1 text-[11px] text-[var(--kiin-muted)]">
            No hay profesores para los planes seleccionados.
          </p>
        ) : (
          <div className="grid max-h-40 gap-1 overflow-y-auto pr-1">
            {professors.map((professor) => {
              const active = state.pinnedProfessor === professor;
              return (
                <button
                  key={professor}
                  type="button"
                  onClick={() => onToggleProfessor(subject.id, professor)}
                  className={`flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-[11px] transition ${
                    active
                      ? "bg-[var(--kiin-primary-soft)] font-semibold text-[var(--kiin-primary-strong)]"
                      : "text-[var(--kiin-muted)] hover:bg-[var(--kiin-surface)] hover:text-[var(--kiin-text)]"
                  }`}
                  aria-pressed={active}
                >
                  <span className="truncate">{professor}</span>
                  <Pin
                    className={`h-3 w-3 shrink-0 ${active ? "fill-current" : "opacity-40"}`}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
