import type { SupabaseClient } from "@supabase/supabase-js";
import { formatOfferVersionId } from "./ids";
import { computeOfferDiff } from "./offerDiff";
import type { CommonOffer, OfferManifest, OfferManifestStatus, OfferStatus } from "./types";

export const OFFERS_BUCKET = "offers";
export const IMMUTABLE_CACHE_CONTROL = "31536000";

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.subtle) {
    const copy = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength
    ) as ArrayBuffer;
    const digest = await globalThis.crypto.subtle.digest("SHA-256", copy);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }

  const nodeCrypto = await import("crypto");
  return nodeCrypto.createHash("sha256").update(bytes).digest("hex");
}

export interface OfferRowRecord {
  id: string;
  faculty_id: string;
  period_code: string;
  seq: number;
  version_id: string;
  offer_date: string;
  status: OfferStatus;
  is_current: boolean;
  schema_version: string;
  checksum: string;
  provenance: CommonOffer["provenance"];
  parent_offer_id: string | null;
  storage_key: string;
  course_count: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ImportOfferInput {
  offer: CommonOffer;
  actorId: string;
  parentOfferId?: string | null;
  parentOfferSnapshot?: Pick<CommonOffer, "courses"> | null;
  notes?: string | null;
  now?: Date;
}

export interface ImportOfferResult {
  record: OfferRowRecord;
  storageKey: string;
  checksum: string;
  versionId: string;
  url: string;
}

export async function importOffer(
  supabase: SupabaseClient,
  input: ImportOfferInput
): Promise<ImportOfferResult> {
  const now = input.now ?? new Date();
  const facultyId = input.offer.faculty;
  const periodCode = input.offer.period.code;

  // 1. Reservar número de secuencia atómico por (faculty, period).
  const { data: seqData, error: seqError } = await supabase.rpc("reserve_offer_seq", {
    p_faculty_id: facultyId,
    p_period_code: periodCode,
  });

  if (seqError || typeof seqData !== "number") {
    throw new Error(
      `No se pudo reservar versión para ${facultyId}/${periodCode}: ${
        seqError?.message ?? "respuesta inválida"
      }`
    );
  }

  const seq = seqData;
  const versionId = formatOfferVersionId(seq, now);
  const datePart = versionId.slice(versionId.indexOf("_") + 1);
  const offerDateIso = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}-${String(now.getUTCDate()).padStart(2, "0")}`;

  const sealedOffer: CommonOffer = {
    ...input.offer,
    offerVersion: { seq, date: datePart },
  };

  // 2. Serializar a bytes UTF-8 y calcular SHA-256 sobre esos bytes exactos.
  const jsonText = JSON.stringify(sealedOffer);
  const bytes = new TextEncoder().encode(jsonText);
  const checksum = await computeSha256Hex(bytes);

  const storageKey = `${facultyId}/${periodCode}/${versionId}/offer.json`;

  // 3. Subir a Storage primero (con Cache-Control immutable de 1 año).
  const { error: uploadError } = await supabase.storage
    .from(OFFERS_BUCKET)
    .upload(storageKey, bytes, {
      contentType: "application/json; charset=utf-8",
      cacheControl: IMMUTABLE_CACHE_CONTROL,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Error al subir offer.json a Storage: ${uploadError.message}`);
  }

  // 4. Registrar metadatos en Postgres; si falla, limpiar Storage compensatoriamente.
  const { data: inserted, error: insertError } = await supabase
    .from("offers")
    .insert({
      faculty_id: facultyId,
      period_code: periodCode,
      seq,
      version_id: versionId,
      offer_date: offerDateIso,
      status: "imported",
      is_current: false,
      schema_version: sealedOffer.schemaVersion,
      checksum,
      provenance: sealedOffer.provenance,
      parent_offer_id: input.parentOfferId ?? null,
      storage_key: storageKey,
      course_count: sealedOffer.courses.length,
      notes: input.notes ?? null,
      created_by: input.actorId,
    })
    .select("*")
    .single();

  if (insertError || !inserted) {
    await supabase.storage.from(OFFERS_BUCKET).remove([storageKey]);
    throw new Error(
      `Error al registrar la oferta en Postgres (objeto eliminado de Storage): ${
        insertError?.message ?? "sin datos"
      }`
    );
  }

  const record = inserted as OfferRowRecord;

  const diff = input.parentOfferSnapshot
    ? computeOfferDiff(input.parentOfferSnapshot, sealedOffer)
    : null;

  await supabase.from("audit_events").insert({
    offer_id: record.id,
    actor_id: input.actorId,
    action: input.parentOfferId ? "derive_import" : "import",
    details: {
      version_id: versionId,
      checksum,
      course_count: sealedOffer.courses.length,
      warning_count: sealedOffer.provenance.warnings.length,
      ...(diff ? { diff: { added: diff.added, removed: diff.removed, modified: diff.modified } } : {}),
    },
  });

  const { data: publicUrlData } = supabase.storage
    .from(OFFERS_BUCKET)
    .getPublicUrl(storageKey);

  return {
    record,
    storageKey,
    checksum,
    versionId,
    url: publicUrlData.publicUrl,
  };
}

export async function getOfferManifest(
  supabase: SupabaseClient,
  facultyId: string,
  periodCode: string
): Promise<OfferManifest> {
  const { data, error } = await supabase
    .from("offers")
    .select("version_id, status, is_current, checksum, storage_key, updated_at, seq")
    .eq("faculty_id", facultyId)
    .eq("period_code", periodCode)
    .in("status", ["published", "current", "superseded"])
    .order("seq", { ascending: false });

  if (error) {
    throw new Error(`No se pudo cargar el manifiesto: ${error.message}`);
  }

  const rows = (data ?? []) as Array<{
    version_id: string;
    status: OfferManifestStatus;
    is_current: boolean;
    checksum: string;
    storage_key: string;
    updated_at: string;
  }>;

  const currentRow = rows.find((row) => row.is_current || row.status === "current") ?? null;
  const latestUpdatedAt =
    rows.reduce<string>(
      (latest, row) => (row.updated_at > latest ? row.updated_at : latest),
      ""
    ) || new Date(0).toISOString();

  return {
    faculty: facultyId,
    period: periodCode,
    schemaVersion: "1",
    current: currentRow ? currentRow.version_id : null,
    updatedAt: latestUpdatedAt,
    versions: rows.map((row) => ({
      id: row.version_id,
      status: row.status,
      checksum: row.checksum,
      url: supabase.storage.from(OFFERS_BUCKET).getPublicUrl(row.storage_key).data.publicUrl,
      updatedAt: row.updated_at,
    })),
  };
}

export async function publishOffer(
  supabase: SupabaseClient,
  offerId: string
): Promise<OfferRowRecord> {
  const { data, error } = await supabase.rpc("publish_offer", {
    p_offer_id: offerId,
  });
  if (error || !data) {
    throw new Error(`No se pudo publicar la oferta: ${error?.message ?? "sin datos"}`);
  }
  return data as OfferRowRecord;
}

export async function setCurrentOffer(
  supabase: SupabaseClient,
  offerId: string
): Promise<OfferRowRecord> {
  const { data, error } = await supabase.rpc("set_current_offer", {
    p_offer_id: offerId,
  });
  if (error || !data) {
    throw new Error(`No se pudo marcar como actual: ${error?.message ?? "sin datos"}`);
  }
  return data as OfferRowRecord;
}

export async function archiveOffer(
  supabase: SupabaseClient,
  offerId: string
): Promise<OfferRowRecord> {
  const { data, error } = await supabase.rpc("archive_offer", {
    p_offer_id: offerId,
  });
  if (error || !data) {
    throw new Error(`No se pudo archivar la oferta: ${error?.message ?? "sin datos"}`);
  }
  return data as OfferRowRecord;
}
