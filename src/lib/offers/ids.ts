import type { Session } from "./types";

export const stripAccents = (value: string): string =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export const cleanText = (value: unknown): string =>
  String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Regla exacta congelada de `src/lib/catalog/catalog.ts` para mantener
 * retrocompatibilidad con `WorkspaceConfig` v2 y enlaces cortos existentes.
 */
export const normalizeSubjectId = (name: string): string =>
  stripAccents(cleanText(name)).toLowerCase().replace(/\s+/g, " ").trim();

export const normalizeProfessorKey = (professor: string): string =>
  stripAccents(cleanText(professor)).toLowerCase().replace(/\s+/g, " ").trim();

export const buildOfferKey = (
  faculty: string,
  period: string,
  versionId: string
): string => `${faculty}::${period}::${versionId}`;

export const buildSlotSignature = (sessions: Session[]): string =>
  [...sessions]
    .sort((a, b) => {
      const dayCmp = a.day.localeCompare(b.day, "es");
      if (dayCmp !== 0) return dayCmp;
      const startCmp = a.start.localeCompare(b.start);
      if (startCmp !== 0) return startCmp;
      const endCmp = a.end.localeCompare(b.end);
      if (endCmp !== 0) return endCmp;
      return a.room.localeCompare(b.room, "es");
    })
    .map((session) => `${session.day}${session.start}-${session.end}-${session.room}`)
    .join("|");

export interface CourseIdInput {
  subjectId: string;
  programs: string[];
  group: string;
  professorKey: string;
  sessions: Session[];
}

export const buildCourseId = (input: CourseIdInput): string => {
  const peKey = input.programs.length > 0 ? input.programs.join("-") : "SIN-PE";
  const slotSignature = buildSlotSignature(input.sessions);
  return `${input.subjectId}::${peKey}::${input.group}::${input.professorKey}::${slotSignature}`;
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

/**
 * Elimina prefijos cortos que solo existen como base de planes versionados
 * (por ejemplo, omite "A" cuando existen "A(2014)" y "A(2026)").
 */
export const normalizeCatalogPes = (pes: string[]): string[] => {
  const uniqueSorted = Array.from(new Set(pes.map(cleanText).filter(Boolean))).sort(
    (a, b) => a.localeCompare(b, "es", { numeric: true })
  );
  return uniqueSorted.filter(
    (pe) =>
      !uniqueSorted.some(
        (candidate) => candidate !== pe && candidate.startsWith(`${pe}(`)
      )
  );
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
    const rangeMatch = token.match(/^(\d+)\s+a\s+(\d+)$/i);
    if (rangeMatch) {
      const a = Number.parseInt(rangeMatch[1], 10);
      const b = Number.parseInt(rangeMatch[2], 10);
      if (a >= 0 && b >= 0 && a <= 20 && b <= 20) {
        const start = Math.min(a, b);
        const end = Math.max(a, b);
        for (let s = start; s <= end; s += 1) {
          result.push(s);
        }
      }
      continue;
    }

    const numeric = Number.parseFloat(token.replace(/[^\d.-]/g, ""));
    if (Number.isFinite(numeric) && numeric >= 0 && numeric <= 20) {
      result.push(Math.trunc(numeric));
    }
  }

  return Array.from(new Set(result)).sort((a, b) => a - b);
};

export const parseTimeToMinutes = (hhmm: string): number => {
  const match = cleanText(hhmm).match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return Number.NaN;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return Number.NaN;
  return hour * 60 + minute;
};

export const formatMinutesToTime = (minutes: number): string => {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
};

export const formatOfferVersionId = (seq: number, date: Date): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${seq}_${year}.${month}.${day}`;
};
