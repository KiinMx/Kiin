import { NextResponse } from "next/server";
import { DEV_FACULTIES, listFaculties } from "@/lib/offers/facultyRegistry";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { faculties: DEV_FACULTIES },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const faculties = await listFaculties(supabase);
    return NextResponse.json(
      { faculties },
      {
        status: 200,
        headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
      }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "No se pudieron obtener las facultades.",
      },
      { status: 500 }
    );
  }
}
