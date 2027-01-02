import {
  cleanText,
  formatOfferVersionId,
  normalizeCatalogPes,
  normalizeSubjectId,
  parsePeList,
  parseSemesters,
  stripAccents,
} from "./ids";
import { parseCsvRfc4180 } from "./csvCodec";
import {
  CANONICAL_DAYS,
  type CanonicalDay,
  type CommonOffer,
  type Course,
  type OfferPeriod,
  type OfferProvenance,
  type Session,
  type ValidationIssue,
  type ValidationResult,
} from "./types";

export interface ValidateCsvContext {
  faculty: string;
  period: OfferPeriod;
  seq?: number;
  date?: Date;
  parentOffer?: string;
  provenance: OfferProvenance;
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

const TIME_RANGE = /(\d{1,2})\s*:\s*(\d{2})\s*[-–]\s*(\d{1,2})\s*:\s*(\d{2})/g;

const parseStrictNumber = (raw: string): number | null => {
  const cleaned = cleanText(raw);
  if (!cleaned) return 0;
  const normalized = cleaned.replace(",", ".");
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) return null;
  const parsed = Number.parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : null;
};

const letterFor = (index: number): string => {
  let value = "";
  let current = index;
  do {
    value = String.fromCharCode(65 + (current % 26)) + value;
    current = Math.floor(current / 26) - 1;
  } while (current >= 0);
  return value;
};

interface ParsedDayResult {
  sessions: Session[];
  errors: string[];
  warnings: string[];
}

function parseDaySessions(
  day: CanonicalDay,
  rawTime: string,
  rawRoom: string,
  rowNumber: number
): ParsedDayResult {
  const timeText = rawTime.replace(/\u00a0/g, " ").trim();
  if (!timeText) {
    return { sessions: [], errors: [], warnings: [] };
  }

  const rooms = rawRoom
    .split(/[\n,;]+/)
    .map((room) => cleanText(room))
    .filter(Boolean);

  const sessions: Session[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  TIME_RANGE.lastIndex = 0;
  const matches = Array.from(timeText.matchAll(TIME_RANGE));

  if (matches.length === 0) {
    errors.push(`Formato de horario inválido en ${day}: "${cleanText(timeText)}".`);
    return { sessions, errors, warnings };
  }

  if (matches.length > 1) {
    warnings.push(
      `Fila ${rowNumber} (${day}): celda multi-rango con ${matches.length} sesiones normalizada (solo lectura en hoja admin v1).`
    );
  }

  matches.forEach((match, index) => {
    const startHour = Number(match[1]);
    const startMinute = Number(match[2]);
    const endHour = Number(match[3]);
    const endMinute = Number(match[4]);

    if (
      startHour < 0 ||
      startHour > 23 ||
      endHour < 0 ||
      endHour > 23 ||
      startMinute < 0 ||
      startMinute > 59 ||
      endMinute < 0 ||
      endMinute > 59
    ) {
      errors.push(`Hora fuera de rango en ${day}: "${match[0]}".`);
      return;
    }

    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;

    if (endMinutes <= startMinutes) {
      errors.push(`La hora de fin debe ser mayor a la hora de inicio en ${day}: "${match[0]}".`);
      return;
    }

    sessions.push({
      day,
      start: `${String(startHour).padStart(2, "0")}:${String(startMinute).padStart(2, "0")}`,
      end: `${String(endHour).padStart(2, "0")}:${String(endMinute).padStart(2, "0")}`,
      room: rooms[index] ?? rooms[0] ?? "",
    });
  });

  return { sessions, errors, warnings };
}

export function validateCanonicalCsv(
  csvText: string,
  context: ValidateCsvContext
): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: string[] = [...(context.provenance.warnings ?? [])];

  if (!csvText || !csvText.trim()) {
    return {
      ok: false,
      errors: [{ row: 1, column: "CSV", message: "El archivo CSV está vacío." }],
      warnings,
    };
  }

  const parsed = parseCsvRfc4180(csvText);
  if (parsed.error) {
    return {
      ok: false,
      errors: [{ row: 1, column: "CSV", message: parsed.error }],
      warnings,
    };
  }

  const nonEmptyRows = parsed.rows.filter((row) =>
    row.some((cell) => cleanText(cell).length > 0)
  );

  if (nonEmptyRows.length < 2) {
    return {
      ok: false,
      errors: [
        {
          row: 1,
          column: "CSV",
          message: "El CSV debe incluir fila de encabezados y al menos una fila de datos.",
        },
      ],
      warnings,
    };
  }

  const rawHeaders = nonEmptyRows[0].map((header) => cleanText(header));
  const normalizedHeaders = rawHeaders.map(normalizeHeader);

  const columns = {
    type: findColumnIndex(normalizedHeaders, HEADER_ALIASES.type),
    subject: findColumnIndex(normalizedHeaders, HEADER_ALIASES.subject),
    group: findColumnIndex(normalizedHeaders, HEADER_ALIASES.group),
    pe: findColumnIndex(normalizedHeaders, HEADER_ALIASES.pe),
    semester: findColumnIndex(normalizedHeaders, HEADER_ALIASES.semester),
    weeklyHours: findColumnIndex(normalizedHeaders, HEADER_ALIASES.weeklyHours),
    modality: findColumnIndex(normalizedHeaders, HEADER_ALIASES.modality),
    credits: findColumnIndex(normalizedHeaders, HEADER_ALIASES.credits),
    location: findColumnIndex(normalizedHeaders, HEADER_ALIASES.location),
    professor: findColumnIndex(normalizedHeaders, HEADER_ALIASES.professor),
    names: findColumnIndex(normalizedHeaders, HEADER_ALIASES.names),
    lastNames: findColumnIndex(normalizedHeaders, HEADER_ALIASES.lastNames),
  };

  if (columns.subject < 0) {
    errors.push({
      row: 1,
      column: "Asignatura",
      message: "Falta la columna obligatoria 'Asignatura'.",
    });
  }
  if (columns.pe < 0) {
    errors.push({
      row: 1,
      column: "Programa (PE)",
      message: "Falta la columna obligatoria 'Programa (PE)'.",
    });
  }
  if (columns.professor < 0 && columns.names < 0 && columns.lastNames < 0) {
    errors.push({
      row: 1,
      column: "Profesor",
      message: "Falta la columna 'Profesor' (o 'Nombre(s)' y 'Apellidos').",
    });
  }

  const dayColumns = CANONICAL_DAYS.map((day, index) => ({
    day,
    time: findColumnIndex(normalizedHeaders, [normalizeHeader(day)]),
    room: findRoomColumn(normalizedHeaders, day, index),
  }));

  const usedIndices = new Set<number>(
    [
      ...Object.values(columns),
      ...dayColumns.flatMap((col) => [col.time, col.room]),
    ].filter((idx) => idx >= 0)
  );

  const ignoredHeaders = rawHeaders.filter(
    (header, index) => header.length > 0 && !usedIndices.has(index)
  );
  if (ignoredHeaders.length > 0) {
    warnings.push(
      `Columnas extra ignoradas al importar: ${ignoredHeaders.join(", ")}.`
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const courses: Course[] = [];
  const blankGroupCounters = new Map<string, number>();

  for (let dataIndex = 1; dataIndex < nonEmptyRows.length; dataIndex += 1) {
    const row = nonEmptyRows[dataIndex];
    const rowNumber = dataIndex + 1;
    const cellAt = (index: number): string => (index >= 0 ? row[index] ?? "" : "");

    const subject = cleanText(cellAt(columns.subject));
    if (!subject) {
      errors.push({
        row: rowNumber,
        column: "Asignatura",
        message: "La columna 'Asignatura' no puede estar vacía.",
      });
      continue;
    }

    const programs = parsePeList(cellAt(columns.pe));
    const semesters = parseSemesters(cellAt(columns.semester));

    const weeklyHours = parseStrictNumber(cellAt(columns.weeklyHours));
    if (weeklyHours === null || weeklyHours < 0) {
      errors.push({
        row: rowNumber,
        column: "Horas a la semana",
        message: `Valor numérico inválido: "${cleanText(cellAt(columns.weeklyHours))}".`,
      });
    }

    const credits = parseStrictNumber(cellAt(columns.credits));
    if (credits === null || credits < 0) {
      errors.push({
        row: rowNumber,
        column: "Créditos",
        message: `Valor numérico inválido: "${cleanText(cellAt(columns.credits))}".`,
      });
    }

    let professor = "";
    if (columns.professor >= 0) {
      professor = cleanText(cellAt(columns.professor));
    } else {
      const names = cleanText(cellAt(columns.names));
      const lastNames = cleanText(cellAt(columns.lastNames));
      professor = cleanText(`${names} ${lastNames}`);
    }
    if (!professor) {
      professor = "Profesor por asignar";
    }

    const rawGroup = cleanText(cellAt(columns.group));
    const subjectId = normalizeSubjectId(subject);
    const peKey = programs.join("-") || "SIN-PE";
    let group = rawGroup;
    if (!group || group === "0") {
      const counterKey = `${subjectId}::${peKey}`;
      const next = (blankGroupCounters.get(counterKey) ?? 0) + 1;
      blankGroupCounters.set(counterKey, next);
      group = letterFor(next - 1);
    }

    const sessions: Session[] = [];
    for (const column of dayColumns) {
      if (column.time < 0) continue;
      const dayResult = parseDaySessions(
        column.day,
        cellAt(column.time),
        cellAt(column.room),
        rowNumber
      );
      dayResult.errors.forEach((message) => {
        errors.push({ row: rowNumber, column: column.day, message });
      });
      warnings.push(...dayResult.warnings);
      sessions.push(...dayResult.sessions);
    }

    // Deduplicación exacta de sesiones dentro del mismo curso.
    const uniqueSessions = sessions.filter(
      (session, index, all) =>
        all.findIndex(
          (candidate) =>
            candidate.day === session.day &&
            candidate.start === session.start &&
            candidate.end === session.end &&
            candidate.room === session.room
        ) === index
    );

    courses.push({
      subject,
      group,
      professor,
      type: cleanText(cellAt(columns.type)),
      programs,
      semesters,
      credits: credits ?? 0,
      modality: cleanText(cellAt(columns.modality)),
      weeklyHours: weeklyHours ?? 0,
      location: cleanText(cellAt(columns.location)),
      sessions: uniqueSessions,
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors, warnings };
  }

  const now = context.date ?? new Date();
  const seq = context.seq ?? 1;
  const versionId = formatOfferVersionId(seq, now);
  const datePart = versionId.slice(versionId.indexOf("_") + 1);
  const pes = normalizeCatalogPes(courses.flatMap((course) => course.programs));

  const offer: CommonOffer = {
    schemaVersion: "1",
    faculty: context.faculty,
    period: context.period,
    offerVersion: {
      seq,
      date: datePart,
    },
    provenance: {
      ...context.provenance,
      warnings,
    },
    ...(context.parentOffer ? { parentOffer: context.parentOffer } : {}),
    pes,
    courses,
  };

  return { ok: true, offer, warnings };
}
