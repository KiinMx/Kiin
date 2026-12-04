"use client";

import type { CSSProperties } from "react";
import type { CatalogGroup, CatalogSubject } from "@/lib/catalog/types";
import type { SubjectColor } from "../lib/colors";
import { summarizeGroups } from "../lib/subjects";
import { CalendarDays, Check, Eye, User, Users } from "lucide-react";
import { SubjectBadges } from "./Badges";
import { SubjectPreview, useSubjectPreview } from "./SubjectPreview";

interface SubjectCardProps {
  subject: CatalogSubject;
  groups: CatalogGroup[];
  selected: boolean;
  color: SubjectColor;
  onToggle: (subject: CatalogSubject) => void;
  offeringLabel?: string;
}

export function SubjectCard({
  subject,
  groups,
  selected,
  color,
  onToggle,
  offeringLabel,
}: SubjectCardProps) {
  const preview = useSubjectPreview();
  const professors = new Set(groups.map((group) => group.professor));
  const summary = summarizeGroups(groups);

  return (
    <>
      <div
        ref={preview.cardRef}
        {...preview.bindHandlers}
        onClick={() => onToggle(subject)}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onToggle(subject);
          }
        }}
        className={`group relative cursor-pointer rounded-2xl border p-3 text-left transition-all duration-150 ${
          selected
            ? "kiin-subject-selected shadow-none dark:shadow-sm"
            : "border-[var(--kiin-border)] bg-[var(--kiin-surface)] hover:-translate-y-0.5 hover:border-[var(--kiin-primary-border)] hover:shadow-md"
        }`}
        style={
          selected
            ? ({
                borderColor: color.strong,
                "--subject-tint-light": color.soft,
                "--subject-tint-dark": `${color.strong}24`,
              } as CSSProperties)
            : undefined
        }
        aria-pressed={selected}
      >
        <div className="flex items-start gap-2 overflow-hidden">
          <span
            className="mt-1 h-8 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: color.strong }}
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h4 className="line-clamp-2 text-[13px] font-semibold leading-snug text-[var(--kiin-text)]">
                {subject.name}
              </h4>
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                  selected ? "text-white" : "border-[var(--kiin-border)] text-transparent"
                }`}
                style={selected ? { backgroundColor: color.strong, borderColor: color.strong } : undefined}
              >
                <Check className="h-3 w-3" strokeWidth={3} />
              </span>
            </div>

            <div className="mt-2">
              <SubjectBadges
                subject={subject}
                modality={summary.modality}
                credits={summary.credits}
              />
            </div>

            {offeringLabel && (
              <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[var(--kiin-surface-2)] px-2 py-0.5 text-[9px] font-semibold text-[var(--kiin-muted)] ring-1 ring-[var(--kiin-border)]">
                <CalendarDays className="h-2.5 w-2.5" />
                {offeringLabel}
              </p>
            )}

            <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-[var(--kiin-muted)]">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3" /> {groups.length} {groups.length === 1 ? "grupo" : "grupos"}
                <span className="text-[var(--kiin-subtle)]">·</span>
                <User className="h-3 w-3" /> {professors.size}
              </span>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  preview.openTouchPreview();
                }}
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium text-[var(--kiin-primary)] transition hover:bg-[var(--kiin-primary-soft)]"
                aria-label={`Ver horarios de ${subject.name}`}
              >
                <Eye className="h-3 w-3" /> Ver
              </button>
            </div>
          </div>
        </div>
      </div>

      <SubjectPreview
        subject={subject}
        groups={groups}
        color={color}
        mode={preview.mode}
        position={preview.position}
        onClose={preview.closePreview}
        popoverHandlers={preview.popoverHandlers}
      />
    </>
  );
}
