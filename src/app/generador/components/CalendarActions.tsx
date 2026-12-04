"use client";

import type { CatalogGroup } from "@/lib/catalog/types";
import type { SubjectColor } from "../lib/colors";
import { useScheduleExport, type ExportFormat } from "../hooks/useScheduleExport";
import { CalendarPlus, FileText, Image as ImageIcon, Loader2 } from "lucide-react";

interface CalendarActionsProps {
  groups: CatalogGroup[];
  periodLabel: string;
  catalogDateLabel?: string | null;
  colorBySubject?: Record<string, SubjectColor>;
  onNotify: (message: string, tone?: "success" | "info" | "warning") => void;
}

const formats: {
  format: ExportFormat;
  label: string;
  icon: typeof FileText;
  primary?: boolean;
  title: string;
}[] = [
  {
    format: "ics",
    label: "ICS",
    icon: CalendarPlus,
    title: "Descargar calendario .ics",
  },
  {
    format: "png",
    label: "PNG",
    icon: ImageIcon,
    title: "Descargar imagen PNG",
  },
  {
    format: "pdf",
    label: "PDF",
    icon: FileText,
    primary: true,
    title: "Descargar documento PDF",
  },
];

export function CalendarActions({
  groups,
  periodLabel,
  catalogDateLabel,
  colorBySubject,
  onNotify,
}: CalendarActionsProps) {
  const { busy, disabled, exportSchedule } = useScheduleExport({
    groups,
    periodLabel,
    catalogDateLabel,
    colorBySubject,
    onNotify,
  });

  return (
    <div>
      <p className="mb-2 text-[9px] font-semibold uppercase tracking-wide text-[var(--kiin-subtle)]">
        Exportar horario
      </p>
      <div className="grid grid-cols-3 gap-1.5">
        {formats.map(({ format, label, icon: Icon, primary, title }) => {
          const isLoading = busy === format;
          return (
            <button
              key={format}
              type="button"
              onClick={() => void exportSchedule(format)}
              disabled={disabled}
              title={title}
              aria-label={title}
              className={
                primary
                  ? "inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--kiin-primary)] px-2 py-2.5 text-[10px] font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                  : "inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-2 py-2.5 text-[10px] font-semibold text-[var(--kiin-text)] transition hover:border-[var(--kiin-primary-border)] hover:bg-[var(--kiin-surface-2)] disabled:cursor-not-allowed disabled:opacity-40"
              }
            >
              {isLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Icon
                  className={`h-3.5 w-3.5 ${
                    primary ? "text-white" : "text-[var(--kiin-primary)]"
                  }`}
                />
              )}
              {isLoading ? "…" : label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
