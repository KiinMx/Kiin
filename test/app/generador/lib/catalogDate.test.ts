import type { Catalog } from "@/lib/catalog/types";
import { getCatalogDateLabel } from "@/app/generador/lib/catalogDate";

const catalog = (version: string, filename = ""): Catalog =>
  ({ version, filename } as Catalog);

describe("catalog date label", () => {
  it("extracts the date from the catalog version", () => {
    expect(getCatalogDateLabel(catalog("1.6.0_03.12.2026"))).toBe("03 dic 2026");
  });

  it("falls back to the filename when the version has no date", () => {
    expect(
      getCatalogDateLabel(
        catalog("desconocida", "data_Horarios_enero_mayo_2027_03.12.2026.xlsx")
      )
    ).toBe("03 dic 2026");
  });

  it("returns null without a catalog or a valid date", () => {
    expect(getCatalogDateLabel(null)).toBeNull();
    expect(getCatalogDateLabel(catalog("desconocida", "archivo.xlsx"))).toBeNull();
  });
});
