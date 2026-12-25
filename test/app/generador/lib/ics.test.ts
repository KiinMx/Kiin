import type { CatalogGroup } from "@/lib/catalog/types";
import { generateIcsContent, getSemesterRange } from "@/app/generador/lib/ics";

const group: CatalogGroup = {
  id: "calculo-1",
  subjectId: "calculo",
  subjectName: "Cálculo, diferencial",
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
};

describe("ICS export", () => {
  it("derives the January–May semester range", () => {
    const range = getSemesterRange("Enero – Mayo 2027");
    expect(range.start.getFullYear()).toBe(2027);
    expect(range.start.getMonth()).toBe(0);
    expect(range.start.getDate()).toBe(13);
    expect(range.end.getFullYear()).toBe(2027);
    expect(range.end.getMonth()).toBe(4);
    expect(range.end.getDate()).toBe(27);
  });

  it("creates a weekly event with the first Monday after the semester starts", () => {
    const content = generateIcsContent([group], getSemesterRange("Enero – Mayo 2027"));

    expect(content).toContain("BEGIN:VCALENDAR");
    expect(content).toContain("BEGIN:VEVENT");
    expect(content).toContain("DTSTART;TZID=America/Mexico_City:20270118T080000");
    expect(content).toContain("RRULE:FREQ=WEEKLY;UNTIL=20270527T235959Z");
    expect(content).toContain("SUMMARY:Cálculo\\, diferencial · 1");
    expect(content).toContain("LOCATION:H1");
    expect(content).toContain("END:VCALENDAR");
  });

  it("starts the first Wednesday on January 13 and keeps the May 27 limit", () => {
    const wednesdayGroup: CatalogGroup = {
      ...group,
      slots: [
        {
          day: "Miércoles",
          start: "08:00",
          end: "10:00",
          startMinutes: 480,
          endMinutes: 600,
          room: "H1",
        },
      ],
    };
    const content = generateIcsContent(
      [wednesdayGroup],
      getSemesterRange("Enero – Mayo 2027")
    );

    expect(content).toContain("DTSTART;TZID=America/Mexico_City:20270113T080000");
    expect(content).toContain("RRULE:FREQ=WEEKLY;UNTIL=20270527T235959Z");
  });
});
