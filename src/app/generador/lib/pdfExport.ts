import { createElement, type ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import type { CatalogGroup } from "@/lib/catalog/types";
import type { SubjectColor } from "./colors";

export interface ScheduleExportOptions {
  groups: CatalogGroup[];
  periodLabel: string;
  catalogDateLabel?: string | null;
  colorBySubject?: Record<string, SubjectColor>;
}

const normalize = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const scheduleFileName = (periodLabel: string, extension: string): string => {
  const period = normalize(periodLabel) || "semestre";
  return `horario-kiin-${period}.${extension}`;
};

const logoSrc = (): string =>
  typeof window === "undefined"
    ? "/img/logo/color_black.png"
    : new URL("/img/logo/color_black.png", window.location.origin).toString();

const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const buildSchedulePdfBlob = async (
  options: ScheduleExportOptions
): Promise<Blob> => {
  const [{ pdf }, { ScheduleDocument }] = await Promise.all([
    import("@react-pdf/renderer"),
    import("./pdf/ScheduleDocument"),
  ]);

  const document = createElement(ScheduleDocument, {
    ...options,
    logoSrc: logoSrc(),
    generatedAt: new Date(),
  }) as ReactElement<DocumentProps>;

  return pdf(document).toBlob();
};

const canvasToBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("No pudimos convertir el horario a PNG."));
    }, "image/png");
  });

const rasterizePdf = async (pdfBlob: Blob, scale: number): Promise<Blob> => {
  const pdfjs = await import("pdfjs-dist");

  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();

  const data = new Uint8Array(await pdfBlob.arrayBuffer());
  const pdfDocument = await pdfjs.getDocument({ data }).promise;
  const canvases: HTMLCanvasElement[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
      const page = await pdfDocument.getPage(pageNumber);
      const viewport = page.getViewport({ scale });
      const canvas = window.document.createElement("canvas");

      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("No pudimos preparar el lienzo del PNG.");

      context.fillStyle = "#F7F5FC";
      context.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: context, viewport }).promise;
      canvases.push(canvas);
    }
  } finally {
    await pdfDocument.destroy();
  }

  if (canvases.length === 1) return canvasToBlob(canvases[0]);

  const gap = Math.round(scale * 16);
  const width = Math.max(...canvases.map((canvas) => canvas.width));
  const height =
    canvases.reduce((total, canvas) => total + canvas.height, 0) +
    gap * Math.max(canvases.length - 1, 0);
  const output = window.document.createElement("canvas");
  output.width = width;
  output.height = height;
  const context = output.getContext("2d");
  if (!context) throw new Error("No pudimos preparar el lienzo del PNG.");

  context.fillStyle = "#F7F5FC";
  context.fillRect(0, 0, width, height);

  let offset = 0;
  canvases.forEach((canvas) => {
    context.drawImage(canvas, Math.round((width - canvas.width) / 2), offset);
    offset += canvas.height + gap;
  });

  return canvasToBlob(output);
};

export const buildSchedulePngBlob = async (
  options: ScheduleExportOptions,
  scale = 2
): Promise<Blob> => {
  const pdfBlob = await buildSchedulePdfBlob(options);
  return rasterizePdf(pdfBlob, scale);
};

export const downloadSchedulePdf = async (
  options: ScheduleExportOptions
): Promise<void> => {
  const blob = await buildSchedulePdfBlob(options);
  downloadBlob(blob, scheduleFileName(options.periodLabel, "pdf"));
};

export const downloadSchedulePng = async (
  options: ScheduleExportOptions
): Promise<void> => {
  const blob = await buildSchedulePngBlob(options);
  downloadBlob(blob, scheduleFileName(options.periodLabel, "png"));
};
