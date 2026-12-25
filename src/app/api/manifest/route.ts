import { NextResponse } from "next/server";
import { getOfferManifest } from "@/lib/offers/offerService";
import type { OfferManifest } from "@/lib/offers/types";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

const MANIFEST_CACHE_CONTROL =
  "public, s-maxage=30, stale-while-revalidate=60";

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
    const devFixtures: Record<string, string> = {
      fmat: "/fixtures/fmat-dev-offer.json",
      arqui: "/fixtures/arqui-dev-offer.json",
    };
    const fixtureUrl = devFixtures[faculty];
    const devManifest: OfferManifest = {
      faculty,
      period,
      schemaVersion: "1",
      current: fixtureUrl ? "dev_2026.12.24" : null,
      updatedAt: new Date(0).toISOString(),
      versions: fixtureUrl
        ? [
            {
              id: "dev_2026.12.24",
              status: "current",
              checksum: "dev",
              url: fixtureUrl,
              updatedAt: new Date(0).toISOString(),
            },
          ]
        : [],
    };
    return NextResponse.json(devManifest, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  }

  try {
    const supabase = await createSupabaseServerClient();
    const manifest = await getOfferManifest(supabase, faculty, period);
    return NextResponse.json(manifest, {
      status: 200,
      headers: { "Cache-Control": MANIFEST_CACHE_CONTROL },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo obtener el manifiesto de ofertas.",
      },
      { status: 500 }
    );
  }
}
