import { NextResponse } from "next/server";
import { setCurrentOffer } from "@/lib/offers/offerService";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase no está configurado en este entorno." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Identificador de oferta inválido." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  try {
    const record = await setCurrentOffer(supabase, id);
    return NextResponse.json({ offer: record }, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Error al marcar la oferta como actual.";
    const status = message.includes("forbidden")
      ? 403
      : message.includes("not found")
      ? 404
      : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
