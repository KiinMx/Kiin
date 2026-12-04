import type { CatalogGroup } from "@/lib/catalog/types";

export interface GroupSummary {
  groups: CatalogGroup[];
  modalities: string[];
  modality: string;
  credits: number;
}

const uniqueValues = (values: string[]): string[] => Array.from(new Set(values));

export function summarizeGroups(groups: CatalogGroup[]): GroupSummary {
  const modalities = uniqueValues(
    groups.map((group) => group.modality.trim()).filter(Boolean)
  );
  const credits = groups.reduce(
    (max, group) => Math.max(max, Number.isFinite(group.credits) ? group.credits : 0),
    0
  );

  return {
    groups,
    modalities,
    modality:
      modalities.length === 0 ? "" : modalities.length === 1 ? modalities[0] : "Mixta",
    credits,
  };
}
