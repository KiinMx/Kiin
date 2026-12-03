import type { CatalogGroup } from "@/lib/catalog/types";

export interface SemesterRange {
  start: Date;
  end: Date;
}

const pad = (value: number) => String(value).padStart(2, "0");

const formatDate = (date: Date): string =>
  `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;

const formatDateTime = (date: Date): string =>
  `${formatDate(date)}T${pad(date.getHours())}${pad(date.getMinutes())}00`;

const formatUtcDateTime = (date: Date): string =>
  `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T${pad(
    date.getUTCHours()
  )}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`;

const escapeIcs = (value: string): string =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

export const getSemesterRange = (periodLabel: string): SemesterRange => {
  const yearMatch = periodLabel.match(/(\d{4})/);
  const year = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
  const normalized = periodLabel.toLowerCase();

  if (normalized.includes("enero")) {
    return { start: new Date(year, 0, 12, 0, 0, 0), end: new Date(year, 4, 31, 23, 59, 59) };
  }
  if (normalized.includes("verano")) {
    return { start: new Date(year, 5, 15, 0, 0, 0), end: new Date(year, 6, 31, 23, 59, 59) };
  }
  return { start: new Date(year, 7, 10, 0, 0, 0), end: new Date(year, 11, 4, 23, 59, 59) };
};

const firstOccurrence = (start: Date, day: string): Date => {
  const weekdays: Record<string, number> = {
    Domingo: 0,
    Lunes: 1,
    Martes: 2,
    Miércoles: 3,
    Jueves: 4,
    Viernes: 5,
    Sábado: 6,
  };
  const target = weekdays[day];
  const result = new Date(start);
  const delta = (target - result.getDay() + 7) % 7;
  result.setDate(result.getDate() + delta);
  return result;
};

export const generateIcsContent = (
  groups: CatalogGroup[],
  range: SemesterRange,
  calendarName = "Horario Kiin"
): string => {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kiin//Horario Académico//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcs(calendarName)}`,
    "X-WR-TIMEZONE:America/Mexico_City",
  ];

  groups.forEach((group) => {
    group.slots.forEach((slot) => {
      const startDate = firstOccurrence(range.start, slot.day);
      if (startDate > range.end) return;

      const [startHour, startMinute] = slot.start.split(":").map(Number);
      const [endHour, endMinute] = slot.end.split(":").map(Number);
      const eventStart = new Date(startDate);
      eventStart.setHours(startHour, startMinute, 0, 0);
      const eventEnd = new Date(startDate);
      eventEnd.setHours(endHour, endMinute, 0, 0);

      lines.push("BEGIN:VEVENT");
      lines.push(
        `UID:${escapeIcs(`${group.id}-${slot.day}-${slot.start}`).replace(/[^a-zA-Z0-9@._-]/g, "")}@kiin`
      );
      lines.push(`DTSTAMP:${formatUtcDateTime(new Date())}`);
      lines.push(`DTSTART;TZID=America/Mexico_City:${formatDateTime(eventStart)}`);
      lines.push(`DTEND;TZID=America/Mexico_City:${formatDateTime(eventEnd)}`);
      lines.push(`RRULE:FREQ=WEEKLY;UNTIL=${formatDate(range.end)}T235959Z`);
      lines.push(`SUMMARY:${escapeIcs(`${group.subjectName} · ${group.group}`)}`);
      lines.push(
        `DESCRIPTION:${escapeIcs(
          `Profesor: ${group.professor}\nGrupo: ${group.group}\nCréditos: ${group.credits}`
        )}`
      );
      lines.push(`LOCATION:${escapeIcs(slot.room || group.location || "Sin aula asignada")}`);
      lines.push("STATUS:CONFIRMED");
      lines.push("TRANSP:OPAQUE");
      lines.push("END:VEVENT");
    });
  });

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
};

export const downloadIcsFile = (
  groups: CatalogGroup[],
  range: SemesterRange,
  periodLabel: string
): void => {
  const content = generateIcsContent(groups, range, `Horario Kiin · ${periodLabel}`);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `horario-kiin-${range.start.getFullYear()}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
