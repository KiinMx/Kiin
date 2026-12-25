import { NextResponse } from "next/server";
import { OFFERS_BUCKET } from "@/lib/offers/offerService";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const faculty = url.searchParams.get("faculty")?.trim();
  const period = url.searchParams.get("period")?.trim();

  if (!faculty || !period) {
    return NextResponse.json(
      { error: "Los parámetros 'faculty' y 'period' son obligatorios." },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase no está configurado en este entorno." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const { data: membership } = await supabase
    .from("faculty_members")
    .select("role")
    .eq("faculty_id", faculty)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json(
      { error: `No tienes permisos para administrar "${faculty}".` },
      { status: 403 }
    );
  }

  const { data: rows, error } = await supabase
    .from("offers")
    .select("*")
    .eq("faculty_id", faculty)
    .eq("period_code", period)
    .order("seq", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const offers = (rows ?? []).map((row) => ({
    ...row,
    url: supabase.storage.from(OFFERS_BUCKET).getPublicUrl(row.storage_key as string).data
      .publicUrl,
  }));

  return NextResponse.json(
    { offers, role: membership.role as string },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
