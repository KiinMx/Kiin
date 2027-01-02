import { notFound } from "next/navigation";
import { DEV_FACULTIES, getFacultyById } from "@/lib/offers/facultyRegistry";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import Workspace from "../../Workspace";

export const dynamic = "force-dynamic";

export default async function FacultyGeneratorPage(props: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { id } = await props.params;
  const searchParams = await props.searchParams;

  let facultyExists = DEV_FACULTIES.some((f) => f.id === id);

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const dbFaculty = await getFacultyById(supabase, id);
      if (dbFaculty && dbFaculty.active) {
        facultyExists = true;
      }
    } catch {
      // Fallback a lista local en dev si aún no se han ejecutado migraciones.
    }
  }

  if (!facultyExists) {
    notFound();
  }

  return <Workspace facultyId={id} periodCode={searchParams.period ?? "2027-1"} />;
}
