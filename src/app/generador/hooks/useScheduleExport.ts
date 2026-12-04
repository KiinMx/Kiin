"use client";

import { useRef, useState } from "react";
import type { CatalogGroup } from "@/lib/catalog/types";
import type { SubjectColor } from "../lib/colors";
import { downloadIcsFile, getSemesterRange } from "../lib/ics";

export type ExportFormat = "ics" | "pdf" | "png";

interface UseScheduleExportOptions {
  groups: CatalogGroup[];
  periodLabel: string;
  catalogDateLabel?: string | null;
  colorBySubject?: Record<string, SubjectColor>;
  onNotify: (message: string, tone?: "success" | "info" | "warning") => void;
}

const formatLabels: Record<ExportFormat, string> = {
  ics: "calendario .ics",
  pdf: "PDF",
  png: "PNG",
};

export function useScheduleExport({
  groups,
  periodLabel,
  catalogDateLabel,
  colorBySubject,
  onNotify,
}: UseScheduleExportOptions) {
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const busyRef = useRef<ExportFormat | null>(null);

  const exportSchedule = async (format: ExportFormat): Promise<void> => {
    if (groups.length === 0) {
      onNotify("Selecciona al menos una materia para exportar.", "warning");
      return;
    }
    if (busyRef.current) return;

    busyRef.current = format;
    setBusy(format);

    try {
      if (format === "ics") {
        downloadIcsFile(groups, getSemesterRange(periodLabel), periodLabel);
        onNotify(
          "Archivo .ics descargado. Puedes importarlo en Google Calendar, Outlook o Apple Calendar.",
          "success"
        );
        return;
      }

      const { downloadSchedulePdf, downloadSchedulePng } = await import("../lib/pdfExport");
      const options = {
        groups,
        periodLabel,
        catalogDateLabel,
        colorBySubject,
      };

      if (format === "pdf") {
        await downloadSchedulePdf(options);
        onNotify("PDF descargado. Listo para imprimir o compartir.", "success");
      } else {
        await downloadSchedulePng(options);
        onNotify("Imagen PNG descargada. Lista para compartir.", "success");
      }
    } catch (error) {
      console.error(`No pudimos exportar el horario como ${format}`, error);
      onNotify(
        `No pudimos generar el ${formatLabels[format]}. Intenta de nuevo.`,
        "warning"
      );
    } finally {
      busyRef.current = null;
      setBusy(null);
    }
  };

  return {
    busy,
    disabled: groups.length === 0 || busy !== null,
    exportSchedule,
  };
}
