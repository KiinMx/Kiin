import type { CatalogGroup } from "@/lib/catalog/types";
import {
  buildScheduleLayout,
  formatGap,
  formatHourMark,
  groupSlotLabel,
  summarizeExport,
} from "@/app/generador/lib/pdf/scheduleLayout";

const group = (overrides: Partial<CatalogGroup> = {}): CatalogGroup => ({
  id: "calculo-1",
  subjectId: "calculo",
  subjectName: "Cálculo diferencial",
  group: "1",
  professor: "Ada Lovelace",
  professorKey: "ada lovelace",
  credits: 8,
  type: "Obligatoria",
  modality: "Regular",
  location: "Aula",
  weeklyHours: 4,
  semesters: [1],
  pes: ["IS(2016)"],
  slots: [
    {
      day: "Lunes",
      start: "08:00",
      end: "10:00",
      startMinutes: 480,
      endMinutes: 600,
      room: "H1",
    },
  ],
  ...overrides,
});

describe("PDF schedule layout", () => {
  it("keeps a readable default range and groups blocks by day", () => {
    const layout = buildScheduleLayout([group()]);

    expect(layout.startMinutes).toBe(7 * 60);
    expect(layout.endMinutes).toBe(19 * 60);
    expect(layout.hourMarks).toHaveLength(12);
    expect(layout.blocksByDay.Lunes).toHaveLength(1);
    expect(layout.blocksByDay.Martes).toHaveLength(0);
    expect(layout.conflictingGroupIds).toHaveLength(0);
  });

  it("expands the grid when classes happen outside the default range", () => {
    const layout = buildScheduleLayout([
      group({
        slots: [
          {
            day: "Viernes",
            start: "06:30",
            end: "21:15",
            startMinutes: 390,
            endMinutes: 1275,
            room: "H2",
          },
        ],
      }),
    ]);

    expect(layout.startMinutes).toBe(6 * 60);
    expect(layout.endMinutes).toBe(22 * 60);
  });

  it("marks overlapping groups as conflicts", () => {
    const layout = buildScheduleLayout([
      group(),
      group({
        id: "fisica-2",
        subjectId: "fisica",
        subjectName: "Física",
        slots: [
          {
            day: "Lunes",
            start: "09:00",
            end: "11:00",
            startMinutes: 540,
            endMinutes: 660,
            room: "H3",
          },
        ],
      }),
    ]);

    expect(layout.conflictingGroupIds).toHaveLength(2);
  });

  it("summarizes credits, days, gaps and subjects", () => {
    const summary = summarizeExport([
      group(),
      group({
        id: "fisica-2",
        subjectId: "fisica",
        subjectName: "Física",
        credits: 6,
        slots: [
          {
            day: "Lunes",
            start: "12:00",
            end: "14:00",
            startMinutes: 720,
            endMinutes: 840,
            room: "H3",
          },
          {
            day: "Miércoles",
            start: "08:00",
            end: "10:00",
            startMinutes: 480,
            endMinutes: 600,
            room: "H3",
          },
        ],
      }),
    ]);

    expect(summary.subjectCount).toBe(2);
    expect(summary.totalCredits).toBe(14);
    expect(summary.campusDays).toBe(2);
    expect(summary.gapMinutes).toBe(120);
    expect(summary.hasConflict).toBe(false);
  });

  it("formats helper labels for the document", () => {
    expect(formatHourMark(480)).toBe("08:00");
    expect(formatGap(0)).toBe("0h");
    expect(formatGap(90)).toBe("1.5h");
    expect(groupSlotLabel([group().slots[0]])).toBe("Lun 08:00–10:00 · H1");
    expect(groupSlotLabel([])).toBe("Sin horario presencial");
  });
});
