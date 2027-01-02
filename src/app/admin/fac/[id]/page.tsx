import { notFound } from "next/navigation";
import {
  DEV_FACULTIES,
  DEV_PERIODS,
  getFacultyById,
  listPeriods,
} from "@/lib/offers/facultyRegistry";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { AdminFacultyClient } from "./AdminFacultyClient";

export const dynamic = "force-dynamic";

export default async function AdminFacultyPage(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;

  let faculty = DEV_FACULTIES.find((f) => f.id === id) ?? null;
  let periods = DEV_PERIODS;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const [dbFaculty, dbPeriods] = await Promise.all([
        getFacultyById(supabase, id),
        listPeriods(supabase),
      ]);
      if (dbFaculty) faculty = dbFaculty;
      if (dbPeriods.length > 0) periods = dbPeriods;
    } catch {
      // Fallback a metadata local si aún no se han corrido migraciones.
    }
  }

  if (!faculty) {
    notFound();
  }

  return (
    <AdminFacultyClient
      facultyId={faculty.id}
      facultyName={faculty.name}
      periods={periods}
    />
  );
}
