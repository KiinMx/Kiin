/**
 * @jest-environment node
 */
import fs from "fs";
import path from "path";
import { validateCanonicalCsv } from "@/lib/offers/validator";
import { fmatParserV3 } from "@/lib/parsers/fmat/v3";

describe("parsers/fmat/v3", () => {
  it("parses real latest FMAT xlsx into canonical CSV passing Validator with single Profesor column", async () => {
    const dataDir = path.join(process.cwd(), "test", "fixtures", "fmat");
    const targetFile =
      "data_Horarios_enero_mayo_2027_difusion_17diciembre2026_17.12.2026.xlsx";
    const fullPath = path.join(dataDir, targetFile);
    if (!fs.existsSync(fullPath)) return;

    const fileBuffer = fs.readFileSync(fullPath);
    const arrayBuffer = fileBuffer.buffer.slice(
      fileBuffer.byteOffset,
      fileBuffer.byteOffset + fileBuffer.byteLength
    );

    const parsed = await fmatParserV3.parse(arrayBuffer);
    expect(parsed.csv.length).toBeGreaterThan(100);
    expect(parsed.csv.split("\n")[0]).toContain("Profesor");
    expect(parsed.csv.split("\n")[0]).not.toContain("Nombre(s)");

    const validated = validateCanonicalCsv(parsed.csv, {
      faculty: "fmat",
      period: { code: "2027-1", label: "Enero – Mayo 2027" },
      seq: 1,
      date: new Date(Date.UTC(2026, 11, 24)),
      provenance: {
        kind: "parser",
        parserId: fmatParserV3.parserId,
        parsingVersion: fmatParserV3.parsingVersion,
        sourceName: targetFile,
        warnings: parsed.warnings,
        importedBy: "test",
        importedAt: "2026-12-24T18:00:00.000Z",
      },
    });

    expect(validated.ok).toBe(true);
    if (!validated.ok) return;
    expect(validated.offer.courses.length).toBeGreaterThan(50);
  }, 15000);
});
