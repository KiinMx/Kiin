import fs from "fs";
import path from "path";
import ExcelJS from "exceljs";
import {
  DAYS,
  type Catalog,
  type CatalogGroup,
  type CatalogSlot,
  type CatalogSubject,
  type Day,
} from "./types";

export type { Catalog, CatalogGroup, CatalogSlot, CatalogSubject, Day } from "./types";
export { DAYS } from "./types";

interface ExcelFileInfo {
  filename: string;
  label: string;
  date: Date;
  version: number;
  fullPath: string;
}

interface RawRow {
  type: string;
  subject: string;
  group: string;
  pes: string[];
  semesters: number[];
  weeklyHours: number;
  modality: string;
  credits: number;
  location: string;
  professor: string;
  slots: CatalogSlot[];
}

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
  names: ["nombres", "nombresprofesor", "nombreprofesor", "nombre", "profesor", "docente"],
  lastNames: ["apellidos", "apellidoprofesor", "apellidosprofesor"],
};

const stripAccents = (value: string): string =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const normalizeHeader = (value: unknown): string =>
  stripAccents(String(value ?? ""))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const cleanText = (value: unknown): string =>
  String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const cellText = (value: ExcelJS.CellValue): string => {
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

const parseNumber = (value: unknown): number => {
  const parsed = Number.parseFloat(cleanText(value).replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
};

export const parsePeList = (value: unknown): string[] => {
  const raw = cleanText(value);
  if (!raw) return [];
  const pieces = raw
    .split(/\s*-\s*(?=[A-ZÁÉÍÓÚÑ])/)
    .map((piece) => piece.trim())
    .filter(Boolean);
  return Array.from(new Set(pieces));
};

export const parseSemesters = (value: unknown): number[] => {
  const raw = cleanText(value);
  if (!raw) return [];

  const tokens = raw
    .replace(/\s+y\s+/gi, ",")
    .replace(/[.;/|]/g, ",")
    .split(",")
    .map((token) => token.trim())
    .filter(Boolean);

  const result: number[] = [];
  for (const token of tokens) {
    const numeric = Number.parseFloat(token.replace(/[^\d.-]/g, ""));
    if (Number.isFinite(numeric) && numeric >= 0 && numeric <= 20) {
      result.push(Math.trunc(numeric));
    }
  }

  return Array.from(new Set(result)).sort((a, b) => a - b);
};

const TIME_RANGE = /(\d{1,2})\s*:\s*(\d{2})\s*[-–]\s*(\d{1,2})\s*:\s*(\d{2})/g;

const parseSlots = (day: Day, timeValue: unknown, roomValue: unknown): CatalogSlot[] => {
  const timeText = cellText(timeValue as ExcelJS.CellValue);
  if (!timeText.trim()) return [];

  const rooms = cellText(roomValue as ExcelJS.CellValue)
    .split(/[\n,;]+/)
    .map((room) => room.trim())
    .filter(Boolean);

  const slots: CatalogSlot[] = [];
  let match: RegExpExecArray | null;
  TIME_RANGE.lastIndex = 0;

  while ((match = TIME_RANGE.exec(timeText)) !== null) {
    const startHour = Number(match[1]);
    const startMinute = Number(match[2]);
    const endHour = Number(match[3]);
    const endMinute = Number(match[4]);
    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;

    if (endMinutes <= startMinutes) continue;

    slots.push({
      day,
      start: `${String(startHour).padStart(2, "0")}:${String(startMinute).padStart(2, "0")}`,
      end: `${String(endHour).padStart(2, "0")}:${String(endMinute).padStart(2, "0")}`,
      startMinutes,
      endMinutes,
      room: rooms[slots.length] ?? rooms[0] ?? "",
    });
  }

  return slots;
};

const parseExcelFileName = (filename: string, fullPath: string): ExcelFileInfo | null => {
  const nameWithoutExt = filename.replace(/\.(xlsx|xls)$/i, "");
  const pattern = /^data_([^_]+(?:_[^_]+)*)_(\d{1,2})\.(\d{1,2})\.(\d{4})(?:_(\d+))?$/;
  const match = nameWithoutExt.match(pattern);
  if (!match) return null;

  const day = Number(match[2]);
  const month = Number(match[3]);
  const year = Number(match[4]);
  if (day < 1 || day > 31 || month < 1 || month > 12) return null;

  return {
    filename,
    label: match[1],
    date: new Date(year, month - 1, day),
    version: match[5] ? Number(match[5]) : 0,
    fullPath,
  };
};

const getLatestExcelFile = (): ExcelFileInfo | null => {
  const dataDir = path.join(process.cwd(), "public", "data");
  const files = fs.readdirSync(dataDir).filter((file) => /\.xlsx?$/i.test(file));

  const candidates = files
    .map((filename) => parseExcelFileName(filename, path.join(dataDir, filename)))
    .filter((file): file is ExcelFileInfo => file !== null);

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const delta = b.date.getTime() - a.date.getTime();
    return delta !== 0 ? delta : b.version - a.version;
  });

  return candidates[0];
};

const formatPeriodLabel = (label: string): string => {
  const value = label.replace(/_/g, " ");
  const match = value.match(
    /(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|verano)\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)?\s*(\d{4})/i
  );
  if (!match) return value.replace(/\b\w/g, (letter) => letter.toUpperCase());

  const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  const start = capitalize(match[1]);
  const end = match[2] ? capitalize(match[2]) : "";
  const year = match[3];

  return end ? `${start} – ${end} ${year}` : `${start} ${year}`;
};

const findColumnIndex = (headers: string[], aliases: string[]): number =>
  headers.findIndex((header) => typeof header === "string" && aliases.includes(header));

const findRoomColumn = (headers: string[], day: Day, dayIndex: number): number => {
  const dayKey = normalizeHeader(day);
  const exact = headers.findIndex(
    (header) =>
      typeof header === "string" && header.startsWith("aula") && header.includes(dayKey)
  );
  if (exact >= 0) return exact;

  return headers.findIndex(
    (header) => typeof header === "string" && header === normalizeHeader(`Aula${dayIndex + 1}`)
  );
};

const getHeaderValues = (worksheet: ExcelJS.Worksheet): string[] => {
  const headers: string[] = [];
  worksheet.getRow(1).eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber - 1] = normalizeHeader(cellText(cell.value));
  });
  return headers;
};

const isCatalogWorksheet = (worksheet: ExcelJS.Worksheet): boolean => {
  const headers = getHeaderValues(worksheet);
  return (
    findColumnIndex(headers, HEADER_ALIASES.subject) >= 0 &&
    findColumnIndex(headers, HEADER_ALIASES.pe) >= 0
  );
};

const readRows = (worksheet: ExcelJS.Worksheet): RawRow[] => {
  const headerRow = worksheet.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber - 1] = normalizeHeader(cellText(cell.value));
  });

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
    names: findColumnIndex(headers, HEADER_ALIASES.names),
    lastNames: findColumnIndex(headers, HEADER_ALIASES.lastNames),
  };

  if (columns.subject < 0 || columns.pe < 0) {
    throw new Error("El archivo de horarios no contiene las columnas de materia y programa (PE).");
  }

  const dayColumns = DAYS.map((day, index) => ({
    day,
    time: findColumnIndex(headers, [normalizeHeader(day)]),
    room: findRoomColumn(headers, day, index),
  }));

  const rows: RawRow[] = [];

  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;

    const valueAt = (index: number): ExcelJS.CellValue =>
      index >= 0 ? row.getCell(index + 1).value : null;

    const subject = cleanText(cellText(valueAt(columns.subject)));
    if (!subject) return;

    const names = cleanText(cellText(valueAt(columns.names)));
    const lastNames = cleanText(cellText(valueAt(columns.lastNames)));
    const professor = cleanText(`${names} ${lastNames}`) || "Profesor por asignar";

    const slots: CatalogSlot[] = [];
    for (const column of dayColumns) {
      if (column.time < 0) continue;
      slots.push(...parseSlots(column.day, valueAt(column.time), valueAt(column.room)));
    }

    const uniqueSlots = slots.filter(
      (slot, index, all) =>
        all.findIndex(
          (candidate) =>
            candidate.day === slot.day &&
            candidate.startMinutes === slot.startMinutes &&
            candidate.endMinutes === slot.endMinutes &&
            candidate.room === slot.room
        ) === index
    );

    rows.push({
      type: cleanText(cellText(valueAt(columns.type))),
      subject,
      group: cleanText(cellText(valueAt(columns.group))),
      pes: parsePeList(cellText(valueAt(columns.pe))),
      semesters: parseSemesters(cellText(valueAt(columns.semester))),
      weeklyHours: parseNumber(valueAt(columns.weeklyHours)),
      modality: cleanText(cellText(valueAt(columns.modality))),
      credits: parseNumber(valueAt(columns.credits)),
      location: cleanText(cellText(valueAt(columns.location))),
      professor,
      slots: uniqueSlots,
    });
  });

  return rows;
};

const buildCatalog = (rows: RawRow[], file: ExcelFileInfo): Catalog => {
  const subjectKey = (name: string) => stripAccents(name).toLowerCase().replace(/\s+/g, " ").trim();
  const subjectMap = new Map<string, CatalogSubject>();

  const blankGroupCounters = new Map<string, number>();
  const letterFor = (index: number): string => {
    let value = "";
    let current = index;
    do {
      value = String.fromCharCode(65 + (current % 26)) + value;
      current = Math.floor(current / 26) - 1;
    } while (current >= 0);
    return value;
  };

  rows.forEach((row, rowIndex) => {
    const key = subjectKey(row.subject);
    const peKey = row.pes.join("-") || "SIN-PE";
    const groupKey = `${key}::${peKey}`;

    let groupLabel = row.group;
    if (!groupLabel || groupLabel === "0") {
      const next = (blankGroupCounters.get(groupKey) ?? 0) + 1;
      blankGroupCounters.set(groupKey, next);
      groupLabel = letterFor(next - 1);
    }

    const professorKey = stripAccents(row.professor).toLowerCase().replace(/\s+/g, " ").trim();
    const slotSignature = row.slots
      .map((slot) => `${slot.day}${slot.start}-${slot.end}-${slot.room}`)
      .join("|");
    const groupId = `${key}::${peKey}::${groupLabel}::${professorKey}::${slotSignature}`;

    const group: CatalogGroup = {
      id: groupId,
      subjectId: key,
      subjectName: row.subject,
      group: groupLabel,
      professor: row.professor,
      professorKey,
      credits: row.credits,
      type: row.type,
      modality: row.modality,
      location: row.location,
      weeklyHours: row.weeklyHours,
      semesters: row.semesters,
      pes: row.pes,
      slots: row.slots,
    };

    const existing = subjectMap.get(key);
    if (!existing) {
      subjectMap.set(key, {
        id: key,
        name: row.subject,
        searchText: stripAccents(row.subject).toLowerCase(),
        type: row.type,
        modality: row.modality,
        credits: row.credits,
        semesters: [...row.semesters],
        pes: [...row.pes],
        professors: [row.professor],
        groups: [group],
      });
    } else {
      existing.groups.push(group);
      existing.semesters = Array.from(new Set([...existing.semesters, ...row.semesters])).sort(
        (a, b) => a - b
      );
      existing.pes = Array.from(new Set([...existing.pes, ...row.pes])).sort((a, b) =>
        a.localeCompare(b, "es", { numeric: true })
      );
      if (!existing.professors.includes(row.professor)) {
        existing.professors.push(row.professor);
      }
      existing.credits = Math.max(existing.credits, row.credits);
      if (!existing.type) existing.type = row.type;
    }

    // Stable synthetic id when the source row has no explicit id.
    if (!group.id) group.id = `group-${rowIndex}`;
  });

  const subjects = Array.from(subjectMap.values()).map((subject) => {
    subject.groups.sort((a, b) => {
      const groupDelta = a.group.localeCompare(b.group, "es", { numeric: true });
      return groupDelta !== 0 ? groupDelta : a.professor.localeCompare(b.professor, "es");
    });
    subject.professors.sort((a, b) => a.localeCompare(b, "es"));

    // Modality belongs to each group. The subject-level value is only a
    // fallback for consumers that do not have a selected PE/filter context.
    const modalities = Array.from(
      new Set(subject.groups.map((group) => group.modality.trim()).filter(Boolean))
    );
    subject.modality =
      modalities.length === 0 ? "" : modalities.length === 1 ? modalities[0] : "Mixta";

    return subject;
  });

  subjects.sort((a, b) => a.name.localeCompare(b.name, "es"));

  const rawPes = Array.from(new Set(subjects.flatMap((subject) => subject.pes))).sort((a, b) =>
    a.localeCompare(b, "es", { numeric: true })
  );
  // Some rows list compact program groups such as "MEFI-A-E". The single
  // letters are not standalone plans, so drop prefixes that only exist inside
  // a real plan ("A" when "A(2014)" and "A(2026)" exist).
  const pes = rawPes.filter(
    (pe) => !rawPes.some((candidate) => candidate !== pe && candidate.startsWith(`${pe}(`))
  );

  const professors = new Set<string>();
  subjects.forEach((subject) => subject.professors.forEach((name) => professors.add(name)));

  const day = String(file.date.getDate()).padStart(2, "0");
  const month = String(file.date.getMonth() + 1).padStart(2, "0");
  const year = file.date.getFullYear();
  const version = `1.6.0_${day}.${month}.${year}${file.version > 0 ? `_${file.version}` : ""}`;

  return {
    version,
    periodLabel: formatPeriodLabel(file.label),
    filename: file.filename,
    generatedAt: new Date().toISOString(),
    pes,
    subjects,
    stats: {
      subjects: subjects.length,
      groups: subjects.reduce((sum, subject) => sum + subject.groups.length, 0),
      professors: professors.size,
    },
  };
};

let cachedCatalog: Catalog | null = null;
let cachedFilename: string | null = null;

export async function getCatalog(): Promise<Catalog> {
  const file = getLatestExcelFile();
  if (!file) {
    throw new Error("No se encontró ningún archivo de horarios en public/data.");
  }

  if (cachedCatalog && cachedFilename === file.filename) {
    return cachedCatalog;
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(file.fullPath);
  // Updated files may include empty leading sheets (e.g. "Hoja1"), so pick
  // the sheet that actually contains the schedule headers.
  const worksheet =
    workbook.worksheets.find((sheet) => sheet.rowCount > 0 && isCatalogWorksheet(sheet)) ??
    workbook.worksheets.find((sheet) => sheet.rowCount > 0) ??
    workbook.worksheets[0];
  if (!worksheet) {
    throw new Error("El archivo de horarios no contiene hojas de cálculo.");
  }

  const rows = readRows(worksheet);
  const catalog = buildCatalog(rows, file);

  cachedCatalog = catalog;
  cachedFilename = file.filename;

  return catalog;
}

export function clearCatalogCache(): void {
  cachedCatalog = null;
  cachedFilename = null;
}
