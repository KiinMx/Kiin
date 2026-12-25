import { clearCatalogCache, getCatalog, parsePeList, parseSemesters } from "@/lib/catalog/catalog";

describe("catalog", () => {
  it("normalizes semester expressions used by the official file", () => {
    expect(parseSemesters("4,4,6,6")).toEqual([4, 6]);
    expect(parseSemesters("2 y 3")).toEqual([2, 3]);
    expect(parseSemesters("1.2")).toEqual([1, 2]);
    expect(parseSemesters(6)).toEqual([6]);
  });

  it("splits combined plans without breaking the year suffix", () => {
    expect(parsePeList("CC(2016)-IS(2016)-IC(2013)")).toEqual([
      "CC(2016)",
      "IS(2016)",
      "IC(2013)",
    ]);
    expect(parsePeList("M(2011)-M(2024)")).toEqual(["M(2011)", "M(2024)"]);
  });

  it("reads the latest 2027 diffusion file", async () => {
    clearCatalogCache();
    const catalog = await getCatalog();

    expect(catalog.filename).toBe(
      "data_Horarios_enero_mayo_2027_difusion_17diciembre2026_17.12.2026.xlsx"
    );
    expect(catalog.version).toContain("17.12.2026");
    expect(catalog.periodLabel.toLowerCase()).toContain("enero");
    expect(catalog.stats.subjects).toBeGreaterThan(200);
    expect(catalog.stats.groups).toBeGreaterThan(300);
    expect(catalog.stats.professors).toBeGreaterThan(100);
    expect(catalog.pes).toContain("IS(2016)");
    expect(catalog.pes).not.toContain("A");
  });

  it("keeps modality and credits on the group for repeated subject names", async () => {
    clearCatalogCache();
    const catalog = await getCatalog();

    const probability = catalog.subjects.find((subject) => subject.name === "Probabilidad");
    const probabilityIsGroups = probability?.groups.filter((group) =>
      group.pes.includes("IS(2016)")
    );
    expect(probabilityIsGroups?.length).toBeGreaterThan(0);
    expect(probabilityIsGroups?.every((group) => group.modality === "Regular")).toBe(true);
    expect(probabilityIsGroups?.every((group) => group.credits === 7)).toBe(true);

    const structures = catalog.subjects.find(
      (subject) => subject.name === "Estructuras de Datos"
    );
    const structuresIsGroups = structures?.groups.filter((group) =>
      group.pes.includes("IS(2016)")
    );
    expect(structuresIsGroups?.length).toBeGreaterThan(0);
    expect(structuresIsGroups?.every((group) => group.modality === "Regular")).toBe(true);
  });

  it("builds usable groups for subjects without an explicit group number", async () => {
    clearCatalogCache();
    const catalog = await getCatalog();
    const subject = catalog.subjects.find((item) => item.name === "Álgebra Lineal");

    expect(subject).toBeDefined();
    expect(subject?.groups.length).toBeGreaterThan(1);
    expect(subject?.groups.every((group) => group.group.length > 0)).toBe(true);
    expect(subject?.groups.every((group) => group.slots.length > 0)).toBe(true);
    expect(subject?.groups.some((group) => group.pes.includes("IS(2016)"))).toBe(true);
  });
});
