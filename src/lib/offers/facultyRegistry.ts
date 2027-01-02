import type { SupabaseClient } from "@supabase/supabase-js";

export interface FacultyRecord {
  id: string;
  name: string;
  active: boolean;
}

export interface PeriodRecord {
  code: string;
  label: string;
  kind: "semester" | "summer";
  starts_at: string | null;
  active: boolean;
}

export const DEV_FACULTIES: FacultyRecord[] = [
  { id: "fmat", name: "Facultad de Matemáticas", active: true },
  { id: "arqui", name: "Facultad de Arquitectura (CAHAD)", active: true },
];

export const DEV_PERIODS: PeriodRecord[] = [
  { code: "2027-1", label: "Enero – Mayo 2027", kind: "semester", starts_at: "2027-01-01", active: true },
  { code: "2026-2", label: "Agosto – Diciembre 2026", kind: "semester", starts_at: "2026-08-01", active: true },
  { code: "2026-V", label: "Verano 2026", kind: "summer", starts_at: "2026-06-01", active: true },
];

export async function listFaculties(supabase: SupabaseClient): Promise<FacultyRecord[]> {
  const { data, error } = await supabase
    .from("faculties")
    .select("id, name, active")
    .eq("active", true)
    .order("name", { ascending: true });

  if (error) {
    throw new Error(`No se pudieron cargar las facultades: ${error.message}`);
  }
  return (data ?? []) as FacultyRecord[];
}

export async function listPeriods(supabase: SupabaseClient): Promise<PeriodRecord[]> {
  const { data, error } = await supabase
    .from("periods")
    .select("code, label, kind, starts_at, active")
    .eq("active", true)
    .order("starts_at", { ascending: false });

  if (error) {
    throw new Error(`No se pudieron cargar los periodos: ${error.message}`);
  }
  return (data ?? []) as PeriodRecord[];
}

export async function getFacultyById(
  supabase: SupabaseClient,
  facultyId: string
): Promise<FacultyRecord | null> {
  const { data, error } = await supabase
    .from("faculties")
    .select("id, name, active")
    .eq("id", facultyId)
    .maybeSingle();

  if (error) {
    throw new Error(`No se pudo consultar la facultad "${facultyId}": ${error.message}`);
  }
  return (data as FacultyRecord | null) ?? null;
}

export async function getPeriodByCode(
  supabase: SupabaseClient,
  periodCode: string
): Promise<PeriodRecord | null> {
  const { data, error } = await supabase
    .from("periods")
    .select("code, label, kind, starts_at, active")
    .eq("code", periodCode)
    .maybeSingle();

  if (error) {
    throw new Error(`No se pudo consultar el periodo "${periodCode}": ${error.message}`);
  }
  return (data as PeriodRecord | null) ?? null;
}
