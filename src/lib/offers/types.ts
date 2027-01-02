export const CANONICAL_DAYS = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
] as const;

export type CanonicalDay = (typeof CANONICAL_DAYS)[number];

export type OfferStatus =
  | "imported"
  | "published"
  | "current"
  | "superseded"
  | "archived";

export type OfferManifestStatus = "published" | "current" | "superseded";

export type SortStrategy =
  | "recommended"
  | "credits"
  | "fewest-days"
  | "earliest";

export interface Session {
  day: CanonicalDay;
  start: string; // "HH:MM" 24h
  end: string; // "HH:MM" 24h
  room: string;
}

export interface Course {
  subject: string;
  group: string;
  professor: string;
  type: string;
  programs: string[];
  semesters: number[];
  credits: number;
  modality: string;
  weeklyHours: number;
  location: string;
  sessions: Session[];
}

export interface OfferProvenance {
  kind: "csv-import" | "parser";
  parserId?: string;
  parsingVersion?: number;
  sourceName?: string;
  sourceSha256?: string;
  warnings: string[];
  importedBy: string;
  importedAt: string;
}

export interface OfferPeriod {
  code: string;
  label: string;
}

export interface OfferVersionInfo {
  seq: number;
  date: string; // "YYYY.MM.DD"
}

/**
 * Contrato N2: CommonOffer almacenado como offer.json inmutable en Supabase Storage.
 * No incluye `checksum` para evitar referencia circular: el SHA-256 se calcula sobre
 * los bytes UTF-8 crudos del archivo y se almacena en Postgres + OfferManifest.
 */
export interface CommonOffer {
  schemaVersion: "1";
  faculty: string;
  period: OfferPeriod;
  offerVersion: OfferVersionInfo;
  provenance: OfferProvenance;
  parentOffer?: string;
  pes: string[];
  courses: Course[];
}

export interface OfferManifestVersion {
  id: string; // "${seq}_${YYYY.MM.DD}"
  status: OfferManifestStatus;
  checksum: string; // SHA-256 hex de los bytes UTF-8 de offer.json
  url: string;
  updatedAt: string;
}

export interface OfferManifest {
  faculty: string;
  period: string;
  schemaVersion: "1";
  current: string | null;
  updatedAt: string;
  versions: OfferManifestVersion[];
}

export interface SessionRow extends Session {
  startMinutes: number;
  endMinutes: number;
}

export interface OfferMetaRow {
  faculty: string;
  period: string;
  versionId: string;
  offerKey: string;
  periodLabel: string;
  checksum: string;
  pes: string[];
  url: string;
  cachedAt: string;
}

export interface SubjectRow {
  offerKey: string;
  subjectId: string;
  name: string;
  searchText: string;
  type: string;
  modality: string;
  credits: number;
  semesters: number[];
  programs: string[];
  professors: string[];
}

export interface CourseRow {
  offerKey: string;
  courseId: string;
  subjectId: string;
  subjectName: string;
  group: string;
  professor: string;
  professorKey: string;
  credits: number;
  type: string;
  modality: string;
  location: string;
  weeklyHours: number;
  semesters: number[];
  programs: string[];
  sessions: SessionRow[];
}

export interface WorkspaceConfigV3 {
  version: 3;
  faculty: string;
  period: string;
  offerVersion: string;
  pes: string[];
  subjects: string[];
  pinned: string[];
  pinnedProfessors: Record<string, string>; // subjectId -> professorKey
  k: number;
  conflicts: boolean;
  freeDays: CanonicalDay[];
  sort: SortStrategy;
}

export interface ValidationIssue {
  row: number; // 1-indexed (fila de datos incluyendo encabezado = 1)
  column: string;
  message: string;
}

export type ValidationResult =
  | {
      ok: true;
      offer: CommonOffer;
      warnings: string[];
    }
  | {
      ok: false;
      errors: ValidationIssue[];
      warnings: string[];
    };
