import {
  buildCourseId,
  buildOfferKey,
  formatOfferVersionId,
  normalizeCatalogPes,
  normalizeProfessorKey,
  normalizeSubjectId,
  parsePeList,
  parseSemesters,
  parseTimeToMinutes,
} from "@/lib/offers/ids";

describe("offers/ids (frozen contracts)", () => {
  it("normalizes subjectId using the exact legacy catalog.ts rule (spaces, no hyphens)", () => {
    expect(normalizeSubjectId("Cálculo  Diferencial e   Integral")).toBe(
      "calculo diferencial e integral"
    );
    expect(
      normalizeSubjectId("Análisis y crítica de la arquitectura a través de la historia B")
    ).toBe("analisis y critica de la arquitectura a traves de la historia b");
  });

  it("normalizes professorKey consistently with accents and whitespace", () => {
    expect(normalizeProfessorKey("  José   María  López Pérez ")).toBe(
      "jose maria lopez perez"
    );
    expect(normalizeProfessorKey("Profesor por asignar")).toBe(
      "profesor por asignar"
    );
  });

  it("builds stable offerKey and deterministic courseId regardless of session order", () => {
    expect(buildOfferKey("fmat", "2027-1", "5_2026.12.22")).toBe(
      "fmat::2027-1::5_2026.12.22"
    );

    const idA = buildCourseId({
      subjectId: "algebra superior",
      programs: ["LIS", "LCC"],
      group: "A",
      professorKey: "juan perez",
      sessions: [
        { day: "Miércoles", start: "09:00", end: "11:00", room: "H-1" },
        { day: "Lunes", start: "09:00", end: "11:00", room: "H-1" },
      ],
    });
    const idB = buildCourseId({
      subjectId: "algebra superior",
      programs: ["LIS", "LCC"],
      group: "A",
      professorKey: "juan perez",
      sessions: [
        { day: "Lunes", start: "09:00", end: "11:00", room: "H-1" },
        { day: "Miércoles", start: "09:00", end: "11:00", room: "H-1" },
      ],
    });
    expect(idA).toBe(idB);
  });

  it("parses PE lists including hyphenated and versioned plans", () => {
    expect(parsePeList("LIS - LCC - LIC")).toEqual(["LIS", "LCC", "LIC"]);
    expect(parsePeList("MEFI-A-E")).toEqual(["MEFI", "A", "E"]);
    expect(parsePeList("ARQ")).toEqual(["ARQ"]);
  });

  it("normalizes catalog PEs preserving every plan present in the offer", () => {
    expect(normalizeCatalogPes(["A", "A(2014)", "A(2026)", "LIS"])).toEqual([
      "A",
      "A(2014)",
      "A(2026)",
      "LIS",
    ]);
    expect(normalizeCatalogPes(["ARQ", "AV", "AV(2026)", "DH", "DHU(2026)"])).toEqual([
      "ARQ",
      "AV",
      "AV(2026)",
      "DH",
      "DHU(2026)",
    ]);
  });

  it("parses semesters from mixed separators and sorts ascending", () => {
    expect(parseSemesters("5, 3 y 1")).toEqual([1, 3, 5]);
    expect(parseSemesters("5,7,9")).toEqual([5, 7, 9]);
    expect(parseSemesters("7")).toEqual([7]);
    expect(parseSemesters("")).toEqual([]);
  });

  it("parses semester ranges with 'X A Y' format (case-insensitive)", () => {
    expect(parseSemesters("5 A 10")).toEqual([5, 6, 7, 8, 9, 10]);
    expect(parseSemesters("5 a 10")).toEqual([5, 6, 7, 8, 9, 10]);
    expect(parseSemesters("3, 5 A 8")).toEqual([3, 5, 6, 7, 8]);
    expect(parseSemesters("10 A 5")).toEqual([5, 6, 7, 8, 9, 10]);
    expect(parseSemesters("7 A 7")).toEqual([7]);
    expect(parseSemesters("1 a 25")).toEqual([]);
  });

  it("parses HH:MM to minutes and rejects invalid times", () => {
    expect(parseTimeToMinutes("07:30")).toBe(450);
    expect(parseTimeToMinutes("21:00")).toBe(1260);
    expect(Number.isNaN(parseTimeToMinutes("24:00"))).toBe(true);
    expect(Number.isNaN(parseTimeToMinutes("12:60"))).toBe(true);
    expect(Number.isNaN(parseTimeToMinutes("invalid"))).toBe(true);
  });

  it("formats offer version id as {seq}_{YYYY.MM.DD}", () => {
    expect(formatOfferVersionId(5, new Date(Date.UTC(2026, 11, 22)))).toBe(
      "5_2026.12.22"
    );
  });
});
