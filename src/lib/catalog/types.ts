export type Day = "Lunes" | "Martes" | "Miércoles" | "Jueves" | "Viernes" | "Sábado";

export const DAYS: Day[] = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export interface CatalogSlot {
  day: Day;
  start: string;
  end: string;
  startMinutes: number;
  endMinutes: number;
  room: string;
}

export interface CatalogGroup {
  id: string;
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
  pes: string[];
  slots: CatalogSlot[];
}

export interface CatalogSubject {
  id: string;
  name: string;
  searchText: string;
  type: string;
  modality: string;
  credits: number;
  semesters: number[];
  pes: string[];
  professors: string[];
  groups: CatalogGroup[];
}

export interface Catalog {
  version: string;
  periodLabel: string;
  filename: string;
  generatedAt: string;
  pes: string[];
  subjects: CatalogSubject[];
  stats: {
    subjects: number;
    groups: number;
    professors: number;
  };
}

export interface SelectedSubjectState {
  subjectId: string;
  pinned: boolean;
  pinnedProfessor: string | null;
}

export interface ScheduleCombination {
  id: string;
  groups: CatalogGroup[];
  hasConflict: boolean;
  conflictingGroupIds: string[];
  totalCredits: number;
  subjectCount: number;
  campusDays: number;
  gapMinutes: number;
  endMinutes: number;
}
