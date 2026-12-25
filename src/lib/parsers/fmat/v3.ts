import type { CellValue, Worksheet } from "exceljs";
import { CANONICAL_CSV_HEADERS, escapeCsvField } from "@/lib/offers/csvCodec";
import { cleanText, stripAccents } from "@/lib/offers/ids";
import { CANONICAL_DAYS, type CanonicalDay } from "@/lib/offers/types";
import type { ParserResult, StaticParserModule } from "../types";

const HEADER_ALIASES: Record<string, string[]> = {
  type: ["tipo"],
  subject: ["asignatura", "materia", "nombreasignatura"],
  group: ["grupo", "group", "gpo"],
  pe: ["programape", "pe", "programa", "plan", "plandeestudios", "programaeducativo"],
  semester: ["semestre", "semestres", "semestreacademico"],
  weeklyHours: ["horasalasemana", "horassemanales", "horasemana", "horas"],
  modality: ["modalidad"],
  credits: ["creditos", "credito"],
  location: ["lugar", "espacio", "sede"],
  professor: ["profesor", "docente"],
  names: ["nombres", "nombresprofesor", "nombreprofesor", "nombre"],
  lastNames: ["apellidos", "apellidoprofesor", "apellidosprofesor"],
};

const normalizeHeader = (value: string): string =>
  stripAccents(value)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const findColumnIndex = (headers: string[], aliases: string[]): number =>
  headers.findIndex((header) => aliases.includes(header));

const findRoomColumn = (headers: string[], day: CanonicalDay, dayIndex: number): number => {
  const dayKey = normalizeHeader(day);
  const exact = headers.findIndex(
    (header) => header.startsWith("aula") && header.includes(dayKey)
  );
  if (exact >= 0) return exact;
  return headers.findIndex((header) => header === normalizeHeader(`Aula${dayIndex + 1}`));
};

const cellText = (value: CellValue): string => {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    const candidate = value as unknown as Record<string, unknown>;
    if (Array.isArray(candidate.richText)) {
      return (candidate.richText as { text?: string }[])
        .map((part) => part.text ?? "")
        .join("");
    }
    if (typeof candidate.text === "string") return candidate.text;
    if (typeof candidate.result === "string" || typeof candidate.result === "number") {
      return String(candidate.result);
    }
  }
  return String(value);
};

const getHeaders = (worksheet: Worksheet): string[] => {
  const headers: string[] = [];
  worksheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber - 1] = normalizeHeader(cellText(cell.value));
  });
  return headers;
};

const isCatalogWorksheet = (worksheet: Worksheet): boolean => {
  const headers = getHeaders(worksheet);
  return (
    findColumnIndex(headers, HEADER_ALIASES.subject) >= 0 &&
    findColumnIndex(headers, HEADER_ALIASES.pe) >= 0
  );
};

export const fmatParserV3: StaticParserModule = {
  parserId: "fmat",
  parsingVersion: 3,
  supportedExtensions: [".xlsx", ".xls"],
  async parse(buffer: ArrayBuffer): Promise<ParserResult> {
    // Import dinámico para aislar exceljs fuera del bundle del generador.
    const ExcelJS = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);

    const worksheet =
      workbook.worksheets.find((sheet) => sheet.rowCount > 0 && isCatalogWorksheet(sheet)) ??
      workbook.worksheets.find((sheet) => sheet.rowCount > 0) ??
      workbook.worksheets[0];

    if (!worksheet) {
      throw new Error("El archivo Excel no contiene hojas de cálculo.");
    }

    const headers = getHeaders(worksheet);
    const columns = {
      type: findColumnIndex(headers, HEADER_ALIASES.type),
      subject: findColumnIndex(headers, HEADER_ALIASES.subject),
      group: findColumnIndex(headers, HEADER_ALIASES.group),
      pe: findColumnIndex(headers, HEADER_ALIASES.pe),
      semester: findColumnIndex(headers, HEADER_ALIASES.semester),
      weeklyHours: findColumnIndex(headers, HEADER_ALIASES.weeklyHours),
      modality: findColumnIndex(headers, HEADER_ALIASES.modality),
      credits: findColumnIndex(headers, HEADER_ALIASES.credits),
      location: findColumnIndex(headers, HEADER_ALIASES.location),
      professor: findColumnIndex(headers, HEADER_ALIASES.professor),
      names: findColumnIndex(headers, HEADER_ALIASES.names),
      lastNames: findColumnIndex(headers, HEADER_ALIASES.lastNames),
    };

    if (columns.subject < 0 || columns.pe < 0) {
      throw new Error(
        "El archivo Excel no contiene las columnas obligatorias 'Asignatura' y 'Programa (PE)'."
      );
    }

    const dayColumns = CANONICAL_DAYS.map((day, index) => ({
      day,
      time: findColumnIndex(headers, [normalizeHeader(day)]),
      room: findRoomColumn(headers, day, index),
    }));

    const warnings: string[] = [];
    let skippedRows = 0;
    let footnoteCleanedCount = 0;
    const csvLines: string[] = [CANONICAL_CSV_HEADERS.map(escapeCsvField).join(",")];

    const cleanNumericCell = (raw: string): string => {
      const cleaned = cleanText(raw);
      if (!cleaned) return "";
      if (/^\d+(?:[.,]\d+)?$/.test(cleaned)) return cleaned;
      const match = cleaned.match(/^(\d+(?:[.,]\d+)?)\s*\(/);
      if (match) {
        footnoteCleanedCount += 1;
        return match[1];
      }
      return cleaned;
    };

    worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber === 1) return;

      const valueAt = (index: number): string =>
        index >= 0 ? cellText(row.getCell(index + 1).value) : "";

      const subject = cleanText(valueAt(columns.subject));
      if (!subject) {
        skippedRows += 1;
        return;
      }

      const professor =
        columns.professor >= 0
          ? cleanText(valueAt(columns.professor))
          : cleanText(`${cleanText(valueAt(columns.names))} ${cleanText(valueAt(columns.lastNames))}`);

      const outputRow: string[] = [
        cleanText(valueAt(columns.type)),
        subject,
        cleanText(valueAt(columns.group)),
        cleanText(valueAt(columns.pe)),
        cleanText(valueAt(columns.semester)),
        cleanNumericCell(valueAt(columns.weeklyHours)),
        cleanText(valueAt(columns.modality)),
        cleanNumericCell(valueAt(columns.credits)),
        cleanText(valueAt(columns.location)),
        professor || "Profesor por asignar",
      ];

      for (const col of dayColumns) {
        const rawTime = col.time >= 0 ? valueAt(col.time).trim() : "";
        const rawRoom = col.room >= 0 ? valueAt(col.room).trim() : "";
        outputRow.push(rawTime, rawRoom);
      }

      csvLines.push(outputRow.map(escapeCsvField).join(","));
    });

    if (skippedRows > 0) {
      warnings.push(`Se omitieron ${skippedRows} fila(s) sin asignatura.`);
    }
    if (footnoteCleanedCount > 0) {
      warnings.push(
        `Se limpiaron anotaciones al pie (p. ej. "8 (**)") en ${footnoteCleanedCount} celda(s) numérica(s).`
      );
    }

    return {
      csv: csvLines.join("\n"),
      warnings,
      skippedRows,
    };
  },
};
