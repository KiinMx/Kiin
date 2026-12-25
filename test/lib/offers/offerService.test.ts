import type { SupabaseClient } from "@supabase/supabase-js";
import { computeOfferDiff } from "@/lib/offers/offerDiff";
import { computeSha256Hex, IMMUTABLE_CACHE_CONTROL, importOffer } from "@/lib/offers/offerService";
import type { CommonOffer } from "@/lib/offers/types";

const sampleOffer: CommonOffer = {
  schemaVersion: "1",
  faculty: "arqui",
  period: { code: "2027-1", label: "Enero – Mayo 2027" },
  offerVersion: { seq: 1, date: "2026.12.24" },
  provenance: {
    kind: "csv-import",
    sourceName: "cahad.csv",
    warnings: [],
    importedBy: "user-1",
    importedAt: "2026-12-24T18:00:00.000Z",
  },
  pes: ["ARQ"],
  courses: [
    {
      subject: "Composición arquitectonica",
      group: "A-MEFI",
      professor: "Gerardo Carrera Ordaz",
      type: "Obligatoria",
      programs: ["ARQ"],
      semesters: [9],
      credits: 8,
      modality: "Regular",
      weeklyHours: 4,
      location: "Aula",
      sessions: [{ day: "Miércoles", start: "09:00", end: "11:00", room: "AULA AZUL" }],
    },
  ],
};

function createMockSupabase(options: {
  uploadError?: { message: string } | null;
  insertError?: { message: string } | null;
}) {
  const removeSpy = jest.fn().mockResolvedValue({ error: null });
  const uploadSpy = jest.fn().mockResolvedValue({ error: options.uploadError ?? null });
  const auditInsertSpy = jest.fn().mockResolvedValue({ error: null });
  const offersInsertSpy = jest.fn().mockReturnValue({
    select: () => ({
      single: async () =>
        options.insertError
          ? { data: null, error: options.insertError }
          : {
              data: {
                id: "offer-uuid-1",
                faculty_id: "arqui",
                period_code: "2027-1",
                seq: 3,
                version_id: "3_2026.12.24",
                status: "imported",
                is_current: false,
                schema_version: "1",
                checksum: "abc",
                storage_key: "arqui/2027-1/3_2026.12.24/offer.json",
              },
              error: null,
            },
    }),
  });

  const supabase = {
    rpc: jest.fn().mockResolvedValue({ data: 3, error: null }),
    storage: {
      from: () => ({
        upload: uploadSpy,
        remove: removeSpy,
        getPublicUrl: (key: string) => ({
          data: { publicUrl: `https://example.supabase.co/storage/v1/object/public/offers/${key}` },
        }),
      }),
    },
    from: (table: string) => {
      if (table === "offers") return { insert: offersInsertSpy };
      if (table === "audit_events") return { insert: auditInsertSpy };
      throw new Error(`Unexpected table ${table}`);
    },
  } as unknown as SupabaseClient;

  return { supabase, uploadSpy, removeSpy, offersInsertSpy, auditInsertSpy };
}

describe("offers/offerService & offerDiff", () => {
  it("uploads immutable offer.json first, computes SHA-256 on raw bytes, then inserts into Postgres", async () => {
    const { supabase, uploadSpy, removeSpy, auditInsertSpy } = createMockSupabase({});
    const result = await importOffer(supabase, {
      offer: sampleOffer,
      actorId: "user-1",
      now: new Date(Date.UTC(2026, 11, 24)),
    });

    expect(result.versionId).toBe("3_2026.12.24");
    expect(result.storageKey).toBe("arqui/2027-1/3_2026.12.24/offer.json");
    expect(uploadSpy).toHaveBeenCalledTimes(1);
    const [key, bytes, opts] = uploadSpy.mock.calls[0];
    expect(key).toBe("arqui/2027-1/3_2026.12.24/offer.json");
    expect(opts.cacheControl).toBe(IMMUTABLE_CACHE_CONTROL);
    expect(result.checksum).toBe(await computeSha256Hex(bytes));
    expect(removeSpy).not.toHaveBeenCalled();
    expect(auditInsertSpy).toHaveBeenCalledTimes(1);
  });

  it("does not insert into Postgres when Storage upload fails", async () => {
    const { supabase, offersInsertSpy } = createMockSupabase({
      uploadError: { message: "bucket full" },
    });

    await expect(
      importOffer(supabase, {
        offer: sampleOffer,
        actorId: "user-1",
        now: new Date(Date.UTC(2026, 11, 24)),
      })
    ).rejects.toThrow("Storage");

    expect(offersInsertSpy).not.toHaveBeenCalled();
  });

  it("executes compensatory Storage delete when Postgres insert fails", async () => {
    const { supabase, removeSpy } = createMockSupabase({
      insertError: { message: "constraint violation" },
    });

    await expect(
      importOffer(supabase, {
        offer: sampleOffer,
        actorId: "user-1",
        now: new Date(Date.UTC(2026, 11, 24)),
      })
    ).rejects.toThrow("Postgres");

    expect(removeSpy).toHaveBeenCalledWith(["arqui/2027-1/3_2026.12.24/offer.json"]);
  });

  it("computes added, removed and modified courses in offerDiff", () => {
    const modifiedOffer: CommonOffer = {
      ...sampleOffer,
      courses: [
        {
          ...sampleOffer.courses[0],
          sessions: [{ day: "Miércoles", start: "10:00", end: "12:00", room: "AULA VERDE" }],
        },
        {
          ...sampleOffer.courses[0],
          subject: "Nueva materia",
          group: "B",
        },
      ],
    };

    const diff = computeOfferDiff(sampleOffer, modifiedOffer);
    expect(diff.added).toBe(1);
    expect(diff.removed).toBe(0);
    expect(diff.modified).toBe(1);
  });
});
