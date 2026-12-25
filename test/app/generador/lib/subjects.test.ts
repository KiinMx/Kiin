import type { CatalogGroup } from "@/lib/catalog/types";
import { summarizeGroups } from "@/app/generador/lib/subjects";

const group = (modality: string, credits: number): CatalogGroup => ({
  id: `${modality}-${credits}`,
  subjectId: "probabilidad",
  subjectName: "Probabilidad",
  group: "1",
  professor: "Profesor",
  professorKey: "profesor",
  credits,
  type: "Obligatoria",
  modality,
  location: "Aula",
  weeklyHours: 4,
  semesters: [4],
  pes: ["IS(2016)"],
  slots: [],
});

describe("subject group summary", () => {
  it("uses the group modality and credits when there is only one", () => {
    const summary = summarizeGroups([group("Regular", 7)]);

    expect(summary.modality).toBe("Regular");
    expect(summary.modalities).toEqual(["Regular"]);
    expect(summary.credits).toBe(7);
  });

  it("marks mixed modalities and keeps the highest credit value", () => {
    const summary = summarizeGroups([
      group("Regular", 7),
      group("Acompañamiento", 10),
    ]);

    expect(summary.modality).toBe("Mixta");
    expect(summary.modalities).toEqual(["Regular", "Acompañamiento"]);
    expect(summary.credits).toBe(10);
  });

  it("returns an empty modality when groups have no modality", () => {
    const summary = summarizeGroups([group("", 8)]);

    expect(summary.modality).toBe("");
    expect(summary.credits).toBe(8);
  });
});
