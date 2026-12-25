import type { CatalogGroup, CatalogSubject } from "@/lib/catalog/types";
import { generateSchedules } from "@/app/generador/lib/generator";

const buildGroup = (
  id: string,
  professor: string,
  day: "Lunes" | "Martes",
  startMinutes: number,
  endMinutes: number,
  pes = ["IS(2016)"]
): CatalogGroup => ({
  id,
  subjectId: id.slice(0, 1),
  subjectName: id.slice(0, 1),
  group: "1",
  professor,
  professorKey: professor.toLowerCase(),
  credits: 8,
  type: "Obligatoria",
  modality: "Regular",
  location: "Aula",
  weeklyHours: 4,
  semesters: [1],
  pes,
  slots: [
    {
      day,
      start: `${startMinutes / 60}:00`,
      end: `${endMinutes / 60}:00`,
      startMinutes,
      endMinutes,
      room: "H1",
    },
  ],
});

const buildSubject = (id: string, groups: CatalogGroup[]): CatalogSubject => ({
  id,
  name: id,
  searchText: id.toLowerCase(),
  type: "Obligatoria",
  modality: "Regular",
  credits: 8,
  semesters: [1],
  pes: ["IS(2016)"],
  professors: groups.map((group) => group.professor),
  groups,
});

describe("Generation filters", () => {
  it("filters by plan and free day", () => {
    const subject = buildSubject("A", [
      buildGroup("A-1", "Prof Lunes", "Lunes", 480, 600, ["IS(2016)"]),
      buildGroup("A-2", "Prof Martes", "Martes", 480, 600, ["M(2011)"]),
    ]);

    const onlyMonday = generateSchedules(
      [{ subject, pinned: false, pinnedProfessor: null }],
      { subjectCount: 1, includeConflicts: false, selectedPes: ["IS(2016)"] }
    );
    expect(onlyMonday).toHaveLength(1);
    expect(onlyMonday[0].groups[0].professor).toBe("Prof Lunes");

    const freeMonday = generateSchedules(
      [{ subject, pinned: false, pinnedProfessor: null }],
      {
        subjectCount: 1,
        includeConflicts: false,
        selectedPes: ["IS(2016)"],
        freeDays: ["Lunes"],
      }
    );
    expect(freeMonday).toHaveLength(0);
  });

  it("prunes overlapping branches without generating invalid combinations", () => {
    const subjectA = buildSubject("A", [buildGroup("A-1", "Prof A", "Lunes", 480, 600)]);
    const subjectB = buildSubject("B", [buildGroup("B-1", "Prof B", "Lunes", 540, 660)]);

    const combinations = generateSchedules(
      [
        { subject: subjectA, pinned: false, pinnedProfessor: null },
        { subject: subjectB, pinned: false, pinnedProfessor: null },
      ],
      { subjectCount: 2, includeConflicts: false, selectedPes: ["IS(2016)"] }
    );

    expect(combinations).toHaveLength(0);
  });
});
