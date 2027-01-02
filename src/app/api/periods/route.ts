import { NextResponse } from "next/server";
import { DEV_PERIODS, listPeriods } from "@/lib/offers/facultyRegistry";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { periods: DEV_PERIODS },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const periods = await listPeriods(supabase);
    return NextResponse.json(
      { periods },
      {
        status: 200,
        headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
      }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "No se pudieron obtener los periodos.",
      },
      { status: 500 }
    );
  }
}
