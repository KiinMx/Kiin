import type { CatalogGroup, CatalogSlot, CatalogSubject, Day } from "@/lib/catalog/types";
import {
  findMaxFeasibleSubjectCount,
  generateSchedules,
  sortCombinations,
  type SubjectSelection,
} from "@/app/generador/lib/generator";

const slot = (day: Day, start: string, end: string): CatalogSlot => {
  const [startHour, startMinute] = start.split(":").map(Number);
  const [endHour, endMinute] = end.split(":").map(Number);
  return {
    day,
    start,
    end,
    startMinutes: startHour * 60 + startMinute,
    endMinutes: endHour * 60 + endMinute,
    room: "A1",
  };
};

const group = (
  id: string,
  professor: string,
  slots: CatalogSlot[],
  pes = ["IS(2016)"]
): CatalogGroup => ({
  id,
  subjectId: id.split("-")[0],
  subjectName: id.split("-")[0],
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
  slots,
});

const subject = (id: string, groups: CatalogGroup[]): CatalogSubject => ({
  id,
  name: id,
  searchText: id.toLowerCase(),
  type: "Obligatoria",
  modality: "Regular",
  credits: 8,
  semesters: [1],
  pes: ["IS(2016)"],
  professors: Array.from(new Set(groups.map((item) => item.professor))),
  groups,
});

const selection = (
  id: string,
  groups: CatalogGroup[],
  pinned = false,
  pinnedProfessor: string | null = null
): SubjectSelection => ({
  subject: subject(id, groups),
  pinned,
  pinnedProfessor,
});

describe("generator", () => {
  it("returns every conflict-free group combination", () => {
    const selections = [
      selection("A", [group("A-1", "Prof A", [slot("Lunes", "08:00", "10:00")])]),
      selection("B", [group("B-1", "Prof B", [slot("Martes", "08:00", "10:00")])]),
    ];

    const combinations = generateSchedules(selections, {
      subjectCount: 2,
      includeConflicts: false,
      selectedPes: ["IS(2016)"],
    });

    expect(combinations).toHaveLength(1);
    expect(combinations[0].hasConflict).toBe(false);
    expect(combinations[0].groups).toHaveLength(2);
    expect(combinations[0].totalCredits).toBe(16);
  });

  it("excludes overlapping groups unless conflicts are allowed", () => {
    const selections = [
      selection("A", [group("A-1", "Prof A", [slot("Lunes", "08:00", "10:00")])]),
      selection("B", [group("B-1", "Prof B", [slot("Lunes", "09:00", "11:00")])]),
    ];

    const withoutConflicts = generateSchedules(selections, {
      subjectCount: 2,
      includeConflicts: false,
      selectedPes: ["IS(2016)"],
    });
    expect(withoutConflicts).toHaveLength(0);

    const withConflicts = generateSchedules(selections, {
      subjectCount: 2,
      includeConflicts: true,
      selectedPes: ["IS(2016)"],
    });
    expect(withConflicts).toHaveLength(1);
    expect(withConflicts[0].hasConflict).toBe(true);
    expect(new Set(withConflicts[0].conflictingGroupIds)).toEqual(new Set(["A-1", "B-1"]));
  });

  it("builds every subset of size K and always includes pinned subjects", () => {
    const selections = [
      selection("A", [group("A-1", "Prof A", [slot("Lunes", "08:00", "10:00")])], true),
      selection("B", [group("B-1", "Prof B", [slot("Martes", "08:00", "10:00")])]),
      selection("C", [group("C-1", "Prof C", [slot("Miércoles", "08:00", "10:00")])]),
    ];

    const combinations = generateSchedules(selections, {
      subjectCount: 2,
      includeConflicts: false,
      selectedPes: ["IS(2016)"],
    });

    expect(combinations).toHaveLength(2);
    expect(
      combinations.every((combination) => combination.groups.some((item) => item.subjectId === "A"))
    ).toBe(true);
  });

  it("honors a pinned professor", () => {
    const selections = [
      selection(
        "A",
        [
          group("A-1", "Prof A", [slot("Lunes", "08:00", "10:00")]),
          group("A-2", "Prof B", [slot("Lunes", "10:00", "12:00")]),
        ],
        false,
        "Prof B"
      ),
    ];

    const combinations = generateSchedules(selections, {
      subjectCount: 1,
      includeConflicts: false,
      selectedPes: ["IS(2016)"],
    });

    expect(combinations).toHaveLength(1);
    expect(combinations[0].groups[0].professor).toBe("Prof B");
  });

  it("falls back to available groups when a professor pin is stale", () => {
    const selections = [
      selection(
        "A",
        [group("A-1", "Prof A", [slot("Lunes", "08:00", "10:00")], ["IS(2016)"])],
        false,
        "Profesor de otro plan"
      ),
    ];

    const combinations = generateSchedules(selections, {
      subjectCount: 1,
      includeConflicts: false,
      selectedPes: ["IS(2016)"],
    });

    expect(combinations).toHaveLength(1);
    expect(combinations[0].groups[0].professor).toBe("Prof A");
  });

  it("filters groups that fall on a requested free day", () => {
    const selections = [
      selection("A", [group("A-1", "Prof A", [slot("Viernes", "08:00", "10:00")])]),
    ];

    const combinations = generateSchedules(selections, {
      subjectCount: 1,
      includeConflicts: false,
      selectedPes: ["IS(2016)"],
      freeDays: ["Viernes"],
    });

    expect(combinations).toHaveLength(0);
  });

  it("filters groups by the selected modalities", () => {
    const selections = [
      selection("A", [
        group("A-1", "Prof Regular", [slot("Lunes", "08:00", "10:00")]),
        {
          ...group("A-2", "Prof Acompañamiento", [slot("Lunes", "10:00", "12:00")]),
          modality: "Acompañamiento",
        },
      ]),
    ];

    const combinations = generateSchedules(selections, {
      subjectCount: 1,
      includeConflicts: false,
      selectedPes: ["IS(2016)"],
      selectedModalities: ["Regular"],
    });

    expect(combinations).toHaveLength(1);
    expect(combinations[0].groups[0].professor).toBe("Prof Regular");
  });

  it("filters groups by the selected plans", () => {
    const selections = [
      selection("A", [
        group("A-1", "Prof A", [slot("Lunes", "08:00", "10:00")], ["IS(2016)"]),
        group("A-2", "Prof B", [slot("Lunes", "10:00", "12:00")], ["M(2011)"]),
      ]),
    ];

    const combinations = generateSchedules(selections, {
      subjectCount: 1,
      includeConflicts: false,
      selectedPes: ["M(2011)"],
    });

    expect(combinations).toHaveLength(1);
    expect(combinations[0].groups[0].pes).toEqual(["M(2011)"]);
  });

  it("sorts conflict-free combinations first and computes campus metrics", () => {
    const selections = [
      selection("A", [group("A-1", "Prof A", [slot("Lunes", "08:00", "10:00")])]),
      selection("B", [
        group("B-1", "Prof B", [slot("Lunes", "08:00", "10:00")]),
        group("B-2", "Prof C", [slot("Martes", "08:00", "10:00")]),
      ]),
    ];

    const combinations = generateSchedules(selections, {
      subjectCount: 2,
      includeConflicts: true,
      selectedPes: ["IS(2016)"],
    });

    expect(combinations[0].hasConflict).toBe(false);
    expect(combinations[0].campusDays).toBe(2);
    expect(combinations[0].gapMinutes).toBe(0);
    expect(combinations[1].hasConflict).toBe(true);
  });

  it("sorts by credits when requested", () => {
    const combinations = [
      { totalCredits: 8, campusDays: 1, gapMinutes: 0, endMinutes: 600, hasConflict: false },
      { totalCredits: 16, campusDays: 2, gapMinutes: 0, endMinutes: 700, hasConflict: false },
    ] as never[];
    const sorted = sortCombinations(combinations, "credits");
    expect((sorted[0] as { totalCredits: number }).totalCredits).toBe(16);
  });

  it("finds the maximum feasible subject count when some selected subjects conflict", () => {
    const selections = [
      selection("A", [group("A-1", "Prof A", [slot("Lunes", "08:00", "10:00")])]),
      selection("B", [group("B-1", "Prof B", [slot("Lunes", "10:00", "12:00")])]),
      selection("C", [group("C-1", "Prof C", [slot("Martes", "08:00", "10:00")])]),
      selection("D", [group("D-1", "Prof D", [slot("Miércoles", "08:00", "10:00")])]),
      // Conflicts with A at Lunes 08:00-10:00
      selection("E", [group("E-1", "Prof E", [slot("Lunes", "08:00", "10:00")])]),
    ];

    expect(
      findMaxFeasibleSubjectCount(selections, {
        includeConflicts: false,
        selectedPes: ["IS(2016)"],
      })
    ).toBe(4);

    expect(
      findMaxFeasibleSubjectCount(selections, {
        includeConflicts: true,
        selectedPes: ["IS(2016)"],
      })
    ).toBe(5);
  });
});
