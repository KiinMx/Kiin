import type { StaticParserModule } from "./types";

export const PARSERS: Record<string, () => Promise<StaticParserModule>> = {
  fmat: () => import("./fmat/v3").then((mod) => mod.fmatParserV3),
};

export function hasStaticParser(facultyId: string): boolean {
  return Object.prototype.hasOwnProperty.call(PARSERS, facultyId);
}

export async function loadStaticParser(
  facultyId: string
): Promise<StaticParserModule | null> {
  const loader = PARSERS[facultyId];
  if (!loader) return null;
  return loader();
}
