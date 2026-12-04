"use client";

import type { CatalogGroup } from "@/lib/catalog/types";
import type { SubjectColor } from "../lib/colors";
import { useScheduleExport, type ExportFormat } from "../hooks/useScheduleExport";
import {
  CalendarPlus,
  ChevronDown,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface ExportMenuProps {
  groups: CatalogGroup[];
  periodLabel: string;
  catalogDateLabel?: string | null;
  colorBySubject?: Record<string, SubjectColor>;
  onNotify: (message: string, tone?: "success" | "info" | "warning") => void;
}

const options: {
  format: ExportFormat;
  label: string;
  description: string;
  icon: typeof FileText;
}[] = [
  {
    format: "pdf",
    label: "PDF",
    description: "Documento para imprimir o compartir",
    icon: FileText,
  },
  {
    format: "png",
    label: "PNG",
    description: "Imagen lista para redes y WhatsApp",
    icon: ImageIcon,
  },
  {
    format: "ics",
    label: "Calendario .ics",
    description: "Google Calendar, Outlook o Apple",
    icon: CalendarPlus,
  },
];

export function ExportMenu({
  groups,
  periodLabel,
  catalogDateLabel,
  colorBySubject,
  onNotify,
}: ExportMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { busy, disabled, exportSchedule } = useScheduleExport({
    groups,
    periodLabel,
    catalogDateLabel,
    colorBySubject,
    onNotify,
  });

  useEffect(() => {
    if (!open) return;
    const handleClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative" data-tour="export">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        disabled={groups.length === 0}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Exportar horario"
        title="Exportar horario"
        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--kiin-primary)] px-3 py-2 text-[11px] font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {busy ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
        <span className="hidden sm:inline">{busy ? "Generando…" : "Exportar"}</span>
        <ChevronDown
          className={`hidden h-3 w-3 transition-transform sm:inline ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Exportar horario"
          className="absolute right-0 top-full z-[70] mt-2 w-64 overflow-hidden rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-1.5 shadow-2xl"
        >
          {options.map(({ format, label, description, icon: Icon }) => {
            const isLoading = busy === format;
            return (
              <button
                key={format}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  void exportSchedule(format);
                }}
                disabled={disabled}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-[var(--kiin-surface-2)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--kiin-primary-soft)] text-[var(--kiin-primary-strong)]">
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Icon className="h-4 w-4" />
                  )}
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-semibold text-[var(--kiin-text)]">
                    {label}
                  </span>
                  <span className="mt-0.5 block truncate text-[9.5px] text-[var(--kiin-muted)]">
                    {description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
