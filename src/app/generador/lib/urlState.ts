import { DAYS, type Day } from "@/lib/catalog/types";
import type { SortStrategy } from "./generator";

export const WORKSPACE_STORAGE_KEY = "kiin-workspace-v2";
export const workspaceStorageKeyForFaculty = (faculty: string): string =>
  `kiin-workspace-v3:${faculty}`;
export const SHORT_WORKSPACE_CODE_PATTERN = /^[a-z0-9]{7}$/;

const SORT_STRATEGIES: SortStrategy[] = ["recommended", "credits", "fewest-days", "earliest"];

export interface WorkspaceConfigV2 {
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

export interface WorkspaceConfigV3 {
  version: 3;
  faculty: string;
  period: string;
  offerVersion: string;
  pes: string[];
  subjects: string[];
  pinned: string[];
  pinnedProfessors: Record<string, string>;
  k: number;
  conflicts: boolean;
  freeDays: Day[];
  sort: SortStrategy;
}

export type WorkspaceConfig = WorkspaceConfigV2 | WorkspaceConfigV3;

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

  const parsed = value as Partial<Omit<WorkspaceConfigV3, "version">> & { version?: unknown };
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

  const subjects = parsed.subjects.filter((item): item is string => typeof item === "string");
  const k =
    typeof parsed.k === "number" && Number.isFinite(parsed.k) && parsed.k > 0
      ? Math.floor(parsed.k)
      : subjects.length;

  const common = {
    pes: parsed.pes.filter((item): item is string => typeof item === "string"),
    subjects,
    pinned: Array.isArray(parsed.pinned)
      ? parsed.pinned.filter((item): item is string => typeof item === "string")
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

  if (
    parsed.version === 3 &&
    typeof parsed.faculty === "string" &&
    parsed.faculty.trim().length > 0 &&
    typeof parsed.period === "string" &&
    parsed.period.trim().length > 0 &&
    typeof parsed.offerVersion === "string" &&
    parsed.offerVersion.trim().length > 0
  ) {
    return {
      version: 3,
      faculty: parsed.faculty.trim(),
      period: parsed.period.trim(),
      offerVersion: parsed.offerVersion.trim(),
      ...common,
    };
  }

  return {
    version: 2,
    ...common,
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

export const saveWorkspaceToStorage = (
  config: WorkspaceConfig,
  faculty?: string
): string | null => {
  if (typeof window === "undefined") return null;
  try {
    const timestamp = new Date().toISOString();
    const key =
      config.version === 3
        ? workspaceStorageKeyForFaculty(config.faculty)
        : faculty
        ? workspaceStorageKeyForFaculty(faculty)
        : WORKSPACE_STORAGE_KEY;
    localStorage.setItem(key, JSON.stringify({ config, timestamp }));
    return timestamp;
  } catch {
    return null;
  }
};

export const readWorkspaceFromStorage = (
  faculty?: string
): {
  config: WorkspaceConfig;
  timestamp: string;
} | null => {
  if (typeof window === "undefined") return null;
  try {
    const keysToCheck = faculty
      ? [
          workspaceStorageKeyForFaculty(faculty),
          ...(faculty === "fmat" ? [WORKSPACE_STORAGE_KEY] : []),
        ]
      : [WORKSPACE_STORAGE_KEY];

    for (const key of keysToCheck) {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { config?: unknown; timestamp?: string };
      const normalized = normalizeWorkspaceConfig(parsed.config);
      if (normalized) {
        return {
          config: normalized,
          timestamp: parsed.timestamp ?? new Date().toISOString(),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
};

export const clearWorkspaceFromStorage = (faculty?: string): void => {
  if (typeof window === "undefined") return;
  if (faculty) {
    localStorage.removeItem(workspaceStorageKeyForFaculty(faculty));
    if (faculty === "fmat") {
      localStorage.removeItem(WORKSPACE_STORAGE_KEY);
    }
    return;
  }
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
  faculty?: string;
  period?: string;
  offerVersion?: string;
}): WorkspaceConfig => {
  const pinnedProfessorsFiltered: Record<string, string> = {};
  Object.entries(input.pinnedProfessors).forEach(([subjectId, professor]) => {
    if (professor) pinnedProfessorsFiltered[subjectId] = professor;
  });

  const common = {
    pes: input.selectedPes,
    subjects: input.selectedSubjectIds,
    pinned: input.pinnedSubjectIds,
    pinnedProfessors: pinnedProfessorsFiltered,
    k: Math.max(1, input.subjectCount || input.selectedSubjectIds.length || 1),
    conflicts: input.includeConflicts,
    freeDays: input.freeDays,
    sort: input.sort,
  };

  if (input.faculty && input.period && input.offerVersion) {
    return {
      version: 3,
      faculty: input.faculty,
      period: input.period,
      offerVersion: input.offerVersion,
      ...common,
    };
  }

  return {
    version: 2,
    ...common,
  };
};
