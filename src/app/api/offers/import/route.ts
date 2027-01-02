import { NextResponse } from "next/server";
import { getFacultyById, getPeriodByCode } from "@/lib/offers/facultyRegistry";
import { importOffer } from "@/lib/offers/offerService";
import { validateCanonicalCsv } from "@/lib/offers/validator";
import type { CommonOffer, OfferProvenance } from "@/lib/offers/types";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

const MAX_CSV_BYTES = 2 * 1024 * 1024; // 2 MB practical cap (Vercel Hobby body limit = 4.5 MB)

interface ImportRequestBody {
  faculty?: string;
  period?: string;
  csv?: string;
  provenance?: {
    kind?: "csv-import" | "parser";
    parserId?: string;
    parsingVersion?: number;
    sourceName?: string;
    sourceSha256?: string;
    warnings?: string[];
  };
  parentOfferId?: string;
  parentOfferVersion?: string;
  notes?: string;
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase no está configurado en este entorno." },
      { status: 503 }
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > MAX_CSV_BYTES + 256 * 1024) {
    return NextResponse.json(
      { error: "El cuerpo de la solicitud excede el límite permitido (2 MB de CSV)." },
      { status: 413 }
    );
  }

  let body: ImportRequestBody;
  try {
    body = (await request.json()) as ImportRequestBody;
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400 });
  }

  const facultyId = body.faculty?.trim();
  const periodCode = body.period?.trim();
  const csvText = body.csv;

  if (!facultyId || !periodCode || typeof csvText !== "string") {
    return NextResponse.json(
      { error: "Los campos 'faculty', 'period' y 'csv' son obligatorios." },
      { status: 400 }
    );
  }

  const csvByteLength = new TextEncoder().encode(csvText).byteLength;
  if (csvByteLength > MAX_CSV_BYTES) {
    return NextResponse.json(
      { error: "El CSV excede el límite máximo de 2 MB." },
      { status: 413 }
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

  const { data: membership, error: memberError } = await supabase
    .from("faculty_members")
    .select("role")
    .eq("faculty_id", facultyId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (memberError || !membership) {
    return NextResponse.json(
      { error: `No tienes permisos para importar ofertas en "${facultyId}".` },
      { status: 403 }
    );
  }

  const [faculty, period] = await Promise.all([
    getFacultyById(supabase, facultyId),
    getPeriodByCode(supabase, periodCode),
  ]);

  if (!faculty || !faculty.active) {
    return NextResponse.json(
      { error: `Facultad "${facultyId}" no encontrada o inactiva.` },
      { status: 404 }
    );
  }

  if (!period || !period.active) {
    return NextResponse.json(
      { error: `Periodo "${periodCode}" no encontrado o inactivo.` },
      { status: 404 }
    );
  }

  const clientProvenance = body.provenance;
  const sealedProvenance: OfferProvenance = {
    kind: clientProvenance?.kind === "parser" ? "parser" : "csv-import",
    parserId:
      typeof clientProvenance?.parserId === "string" ? clientProvenance.parserId : undefined,
    parsingVersion:
      typeof clientProvenance?.parsingVersion === "number"
        ? clientProvenance.parsingVersion
        : undefined,
    sourceName:
      typeof clientProvenance?.sourceName === "string"
        ? clientProvenance.sourceName
        : undefined,
    sourceSha256:
      typeof clientProvenance?.sourceSha256 === "string"
        ? clientProvenance.sourceSha256
        : undefined,
    warnings: Array.isArray(clientProvenance?.warnings)
      ? clientProvenance.warnings.filter((w): w is string => typeof w === "string")
      : [],
    importedBy: user.id,
    importedAt: new Date().toISOString(),
  };

  const validation = validateCanonicalCsv(csvText, {
    faculty: facultyId,
    period: { code: period.code, label: period.label },
    parentOffer: body.parentOfferVersion,
    provenance: sealedProvenance,
  });

  if (!validation.ok) {
    return NextResponse.json(
      {
        error: "El CSV contiene errores de validación.",
        errors: validation.errors,
        warnings: validation.warnings,
      },
      { status: 422 }
    );
  }

  let parentSnapshot: Pick<CommonOffer, "courses"> | null = null;
  if (body.parentOfferId) {
    const { data: parentRow } = await supabase
      .from("offers")
      .select("storage_key")
      .eq("id", body.parentOfferId)
      .eq("faculty_id", facultyId)
      .maybeSingle();

    if (parentRow?.storage_key) {
      const { data: parentBlob } = await supabase.storage
        .from("offers")
        .download(parentRow.storage_key as string);
      if (parentBlob) {
        try {
          parentSnapshot = JSON.parse(await parentBlob.text()) as CommonOffer;
        } catch {
          parentSnapshot = null;
        }
      }
    }
  }

  try {
    const result = await importOffer(supabase, {
      offer: validation.offer,
      actorId: user.id,
      parentOfferId: body.parentOfferId ?? null,
      parentOfferSnapshot: parentSnapshot,
      notes: body.notes ?? null,
    });

    return NextResponse.json(
      {
        id: result.record.id,
        faculty: result.record.faculty_id,
        period: result.record.period_code,
        versionId: result.versionId,
        status: result.record.status,
        checksum: result.checksum,
        url: result.url,
        courseCount: result.record.course_count,
        warnings: validation.warnings,
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "No se pudo completar la importación de la oferta.",
      },
      { status: 500 }
    );
  }
}
