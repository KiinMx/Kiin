import type { Catalog } from "@/lib/catalog/types";

const DATE_PATTERN = /_(\d{1,2})\.(\d{1,2})\.(\d{4})/;

const parseCatalogDate = (catalog: Catalog): Date | null => {
  const match = catalog.version.match(DATE_PATTERN) ?? catalog.filename.match(DATE_PATTERN);
  if (!match) return null;

  const date = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  return Number.isNaN(date.getTime()) ? null : date;
};

export function getCatalogDateLabel(catalog: Catalog | null): string | null {
  if (!catalog) return null;

  const date = parseCatalogDate(catalog);
  if (!date) return null;

  return new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}
