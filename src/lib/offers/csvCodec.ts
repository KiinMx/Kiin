import { CANONICAL_DAYS, type CanonicalDay, type CommonOffer, type Course, type Session } from "./types";

export const CANONICAL_CSV_HEADERS = [
  "Tipo",
  "Asignatura",
  "Grupo",
  "Programa (PE)",
  "Semestre",
  "Horas a la semana",
  "Modalidad",
  "Créditos",
  "Lugar",
  "Profesor",
  "Lunes",
  "Aula lunes",
  "Martes",
  "Aula martes",
  "Miércoles",
  "Aula miércoles",
  "Jueves",
  "Aula jueves",
  "Viernes",
  "Aula viernes",
  "Sábado",
  "Aula sábado",
] as const;

export const DAY_ROOM_HEADER: Record<CanonicalDay, string> = {
  Lunes: "Aula lunes",
  Martes: "Aula martes",
  Miércoles: "Aula miércoles",
  Jueves: "Aula jueves",
  Viernes: "Aula viernes",
  Sábado: "Aula sábado",
};

/**
 * Parser CSV conforme a RFC 4180:
 * - Soporta campos entrecomillados con comas y saltos de línea (\n o \r\n).
 * - Soporta comillas escapadas ("").
 * - Elimina BOM UTF-8 inicial si existe.
 */
export function parseCsvRfc4180(input: string): { rows: string[][]; error?: string } {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (field.length > 0) {
        return {
          rows,
          error: `Comilla doble inesperada dentro de un campo no entrecomillado (fila ${rows.length + 1}).`,
        };
      }
      inQuotes = true;
      continue;
    }

    if (ch === ",") {
      row.push(field);
      field = "";
      continue;
    }

    if (ch === "\r") {
      if (text[i + 1] === "\n") {
        i += 1;
      }
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
      continue;
    }

    if (ch === "\n") {
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
      continue;
    }

    field += ch;
  }

  if (inQuotes) {
    return {
      rows,
      error: `Campo entrecomillado sin cerrar al final del archivo (fila ${rows.length + 1}).`,
    };
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return { rows };
}

export function escapeCsvField(value: string | number | null | undefined): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function formatDayCells(sessions: Session[], day: CanonicalDay): { time: string; room: string } {
  const daySessions = sessions.filter((session) => session.day === day);
  if (daySessions.length === 0) return { time: "", room: "" };
  return {
    time: daySessions.map((session) => `${session.start}-${session.end}`).join("\n"),
    room: daySessions.map((session) => session.room).join("\n"),
  };
}

export function courseToCsvRow(course: Course): string[] {
  const row: string[] = [
    course.type,
    course.subject,
    course.group,
    course.programs.join(" - "),
    course.semesters.join(", "),
    String(course.weeklyHours),
    course.modality,
    String(course.credits),
    course.location,
    course.professor,
  ];

  for (const day of CANONICAL_DAYS) {
    const { time, room } = formatDayCells(course.sessions, day);
    row.push(time, room);
  }

  return row;
}

/**
 * Serializa un CommonOffer (o lista de Courses) al CSV canónico RFC 4180
 * con columna única `Profesor` y `Sábado / Aula sábado`.
 */
export function offerToCanonicalCsv(offer: Pick<CommonOffer, "courses">): string {
  const lines: string[] = [
    CANONICAL_CSV_HEADERS.map(escapeCsvField).join(","),
    ...offer.courses.map((course) => courseToCsvRow(course).map(escapeCsvField).join(",")),
  ];
  return lines.join("\n");
}
