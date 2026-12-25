import fs from "fs";
import path from "path";
import { offerToCanonicalCsv } from "@/lib/offers/csvCodec";
import { validateCanonicalCsv } from "@/lib/offers/validator";
import type { OfferProvenance } from "@/lib/offers/types";

const baseProvenance: OfferProvenance = {
  kind: "csv-import",
  sourceName: "test.csv",
  warnings: [],
  importedBy: "test-user",
  importedAt: "2026-12-24T18:00:00.000Z",
};

describe("offers/validator", () => {
  it("supports round-trip CSV -> CommonOffer -> CSV -> CommonOffer with single Profesor column", () => {
    const csv = [
      "Tipo,Asignatura,Grupo,Programa (PE),Semestre,Horas a la semana,Modalidad,Créditos,Lugar,Profesor,Lunes,Aula lunes,Martes,Aula martes,Miércoles,Aula miércoles,Jueves,Aula jueves,Viernes,Aula viernes,Sábado,Aula sábado",
      'Obligatoria,Álgebra Superior,A,LIS - LCC,1,4,Presencial,8,Aula,Juan Pérez López,09:00-11:00,H-1,,,,,09:00-11:00,H-1,,,,',
      'Optativa,Seminario Asíncrono,B,ARQ,7,2,Virtual,4,Virtual,Ana Gómez,,,,,,,,,,,,',
    ].join("\n");

    const first = validateCanonicalCsv(csv, {
      faculty: "fmat",
      period: { code: "2027-1", label: "Enero – Mayo 2027" },
      seq: 1,
      date: new Date(Date.UTC(2026, 11, 24)),
      provenance: baseProvenance,
    });

    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const exportedCsv = offerToCanonicalCsv(first.offer);
    const second = validateCanonicalCsv(exportedCsv, {
      faculty: "fmat",
      period: { code: "2027-1", label: "Enero – Mayo 2027" },
      seq: 1,
      date: new Date(Date.UTC(2026, 11, 24)),
      provenance: baseProvenance,
    });

    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.offer.courses).toEqual(first.offer.courses);
  });

  it("accepts multi-range day cells with warning (no regression vs catalog.ts)", () => {
    const csv = [
      "Tipo,Asignatura,Grupo,Programa (PE),Semestre,Horas a la semana,Modalidad,Créditos,Lugar,Profesor,Lunes,Aula lunes",
      'Obligatoria,Laboratorio,A,LIS,3,4,Presencial,6,Lab,Luis Díaz,"12:00-14:00\n15:00-17:00","L1\nL2"',
    ].join("\n");

    const result = validateCanonicalCsv(csv, {
      faculty: "fmat",
      period: { code: "2027-1", label: "Enero – Mayo 2027" },
      provenance: baseProvenance,
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.offer.courses[0].sessions).toEqual([
      { day: "Lunes", start: "12:00", end: "14:00", room: "L1" },
      { day: "Lunes", start: "15:00", end: "17:00", room: "L2" },
    ]);
    expect(result.warnings.some((w) => w.includes("multi-rango"))).toBe(true);
  });

  it("rejects invalid rows with structured errors (422 report)", () => {
    const csv = [
      "Tipo,Asignatura,Grupo,Programa (PE),Semestre,Horas a la semana,Modalidad,Créditos,Lugar,Profesor,Lunes,Aula lunes",
      "Obligatoria,,A,LIS,1,4,Presencial,8,Aula,Juan,09:00-11:00,H-1",
      "Obligatoria,Cálculo,A,LIS,1,abc,Presencial,-2,Aula,Juan,11:00-09:00,H-1",
    ].join("\n");

    const result = validateCanonicalCsv(csv, {
      faculty: "fmat",
      period: { code: "2027-1", label: "Enero – Mayo 2027" },
      provenance: baseProvenance,
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.length).toBeGreaterThanOrEqual(4);
    expect(result.errors.some((e) => e.row === 2 && e.column === "Asignatura")).toBe(true);
    expect(result.errors.some((e) => e.row === 3 && e.column === "Horas a la semana")).toBe(true);
    expect(result.errors.some((e) => e.row === 3 && e.column === "Créditos")).toBe(true);
    expect(result.errors.some((e) => e.row === 3 && e.column === "Lunes")).toBe(true);
  });

  it("validates real CAHAD Architecture CSV (multi-faculty test data)", () => {
    const csvPath = path.join(process.cwd(), "temp", "CAHAD_semestres_aleatorios.csv");
    if (!fs.existsSync(csvPath)) {
      return;
    }

    const csvText = fs.readFileSync(csvPath, "utf8");
    const result = validateCanonicalCsv(csvText, {
      faculty: "arqui",
      period: { code: "2027-1", label: "Enero – Mayo 2027" },
      seq: 1,
      date: new Date(Date.UTC(2026, 11, 24)),
      provenance: {
        ...baseProvenance,
        sourceName: "CAHAD_semestres_aleatorios.csv",
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.offer.courses).toHaveLength(523);
    expect(
      result.offer.courses.filter((course) =>
        course.sessions.some((session) => session.day === "Sábado")
      ).length
    ).toBe(23);
    expect(
      result.offer.courses.filter((course) => course.sessions.length === 0).length
    ).toBe(16);
    expect(result.warnings.some((w) => w.includes("Actualizado"))).toBe(true);
    expect(result.warnings.some((w) => w.includes("Nota"))).toBe(true);
  });
});
