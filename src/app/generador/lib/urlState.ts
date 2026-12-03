import { DAYS, type Day } from "@/lib/catalog/types";
import type { SortStrategy } from "./generator";

export const WORKSPACE_STORAGE_KEY = "kiin-workspace-v2";
export const SHORT_WORKSPACE_CODE_PATTERN = /^[a-z0-9]{7}$/;

const SORT_STRATEGIES: SortStrategy[] = ["recommended", "credits", "fewest-days", "earliest"];

export interface WorkspaceConfig {
  version: 2;
  pes: string[];
  subjects: string[];
  pinned: string[];
  pinnedProfessors: Record<string, string>;
  k: number;
  conflicts: boolean;
  freeDays: Day[];
  sort: SortStrategy;
}

const toBase64Url = (value: string): string => {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
};

const fromBase64Url = (value: string): string => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new TextDecoder().decode(bytes);
};

export const encodeWorkspace = (config: WorkspaceConfig): string =>
  toBase64Url(JSON.stringify(config));

export const normalizeWorkspaceConfig = (value: unknown): WorkspaceConfig | null => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const parsed = value as Partial<WorkspaceConfig>;
  if (!Array.isArray(parsed.pes) || !Array.isArray(parsed.subjects)) return null;

  const pinnedProfessors: Record<string, string> = {};
  if (
    parsed.pinnedProfessors &&
    typeof parsed.pinnedProfessors === "object" &&
    !Array.isArray(parsed.pinnedProfessors)
  ) {
    Object.entries(parsed.pinnedProfessors).forEach(([subjectId, professor]) => {
      if (typeof professor === "string") pinnedProfessors[subjectId] = professor;
    });
  }

  const k =
    typeof parsed.k === "number" && Number.isFinite(parsed.k) && parsed.k > 0
      ? Math.floor(parsed.k)
      : parsed.subjects.filter((value): value is string => typeof value === "string").length;

  return {
    version: 2,
    pes: parsed.pes.filter((value): value is string => typeof value === "string"),
    subjects: parsed.subjects.filter((value): value is string => typeof value === "string"),
    pinned: Array.isArray(parsed.pinned)
      ? parsed.pinned.filter((value): value is string => typeof value === "string")
      : [],
    pinnedProfessors,
    k: Math.max(1, k),
    conflicts: Boolean(parsed.conflicts),
    freeDays: Array.isArray(parsed.freeDays)
      ? parsed.freeDays.filter((day): day is Day => DAYS.includes(day as Day))
      : [],
    sort:
      typeof parsed.sort === "string" &&
      SORT_STRATEGIES.includes(parsed.sort as SortStrategy)
        ? (parsed.sort as SortStrategy)
        : "recommended",
  };
};

export const decodeWorkspace = (encoded: string): WorkspaceConfig | null => {
  try {
    return normalizeWorkspaceConfig(JSON.parse(fromBase64Url(encoded)));
  } catch {
    return null;
  }
};

export const isShortWorkspaceCode = (value: string): boolean =>
  SHORT_WORKSPACE_CODE_PATTERN.test(value);

export const readWorkspaceCodeFromUrl = (): string | null => {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("c");
};

export const buildWorkspaceCodeUrl = (code: string): string =>
  `${window.location.origin}${window.location.pathname}?c=${code}`;

export const writeWorkspaceCodeToUrl = (code: string): string => {
  const url = buildWorkspaceCodeUrl(code);
  window.history.replaceState({}, document.title, url);
  return url;
};

export const writeWorkspaceToUrl = (config: WorkspaceConfig): string => {
  const encoded = encodeWorkspace(config);
  const url = `${window.location.origin}${window.location.pathname}?c=${encoded}`;
  window.history.replaceState({}, document.title, url);
  return url;
};

export const clearWorkspaceFromUrl = (): void => {
  if (typeof window === "undefined") return;
  window.history.replaceState(
    {},
    document.title,
    `${window.location.origin}${window.location.pathname}`
  );
};

export const saveWorkspaceToStorage = (config: WorkspaceConfig): string | null => {
  if (typeof window === "undefined") return null;
  try {
    const timestamp = new Date().toISOString();
    localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify({ config, timestamp }));
    return timestamp;
  } catch {
    return null;
  }
};

export const readWorkspaceFromStorage = (): {
  config: WorkspaceConfig;
  timestamp: string;
} | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { config?: WorkspaceConfig; timestamp?: string };
    if (!parsed.config) return null;
    return {
      config: parsed.config,
      timestamp: parsed.timestamp ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
};

export const clearWorkspaceFromStorage = (): void => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(WORKSPACE_STORAGE_KEY);
};

export const buildWorkspaceConfig = (input: {
  selectedPes: string[];
  selectedSubjectIds: string[];
  pinnedSubjectIds: string[];
  pinnedProfessors: Record<string, string | null>;
  subjectCount: number;
  includeConflicts: boolean;
  freeDays: Day[];
  sort: SortStrategy;
}): WorkspaceConfig => {
  const pinnedProfessorsFiltered: Record<string, string> = {};
  Object.entries(input.pinnedProfessors).forEach(([subjectId, professor]) => {
    if (professor) pinnedProfessorsFiltered[subjectId] = professor;
  });

  return {
    version: 2,
    pes: input.selectedPes,
    subjects: input.selectedSubjectIds,
    pinned: input.pinnedSubjectIds,
    pinnedProfessors: pinnedProfessorsFiltered,
    k: Math.max(1, input.subjectCount || input.selectedSubjectIds.length || 1),
    conflicts: input.includeConflicts,
    freeDays: input.freeDays,
    sort: input.sort,
  };
};
