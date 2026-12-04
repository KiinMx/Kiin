import type { CatalogSubject } from "@/lib/catalog/types";

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function typeClass(type?: string): string {
  const normalized = normalize(type ?? "");
  if (normalized.includes("obligatoria")) {
    return "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300";
  }
  if (normalized.includes("optativa")) {
    return "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300";
  }
  if (normalized.includes("libre")) {
    return "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300";
  }
  if (normalized.includes("ingles") || normalized.includes("inglés")) {
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300";
  }
  return "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300";
}

export function modalityClass(modality?: string): string {
  const normalized = normalize(modality ?? "");
  if (normalized.includes("virtual")) {
    return "bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200 dark:bg-cyan-500/10 dark:text-cyan-300 dark:ring-cyan-500/20";
  }
  if (normalized.includes("acompanamiento") || normalized.includes("acompañamiento")) {
    return "bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/20";
  }
  if (normalized.includes("ordinario")) {
    return "bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20";
  }
  return "bg-[var(--kiin-surface-2)] text-[var(--kiin-muted)] ring-1 ring-[var(--kiin-border)]";
}

interface SubjectBadgesProps {
  subject: CatalogSubject;
  compact?: boolean;
  modality?: string;
  credits?: number;
}

export function SubjectBadges({
  subject,
  compact = false,
  modality,
  credits,
}: SubjectBadgesProps) {
  const displayModality = modality ?? subject.modality;
  const displayCredits = credits ?? subject.credits;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {subject.type && (
        <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${typeClass(subject.type)}`}>
          {subject.type}
        </span>
      )}
      {displayModality && (
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${modalityClass(
            displayModality
          )}`}
        >
          {displayModality}
        </span>
      )}
      {!compact && displayCredits > 0 && (
        <span className="rounded-full bg-[var(--kiin-surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--kiin-muted)] ring-1 ring-[var(--kiin-border)]">
          {displayCredits} cr.
        </span>
      )}
    </div>
  );
}
