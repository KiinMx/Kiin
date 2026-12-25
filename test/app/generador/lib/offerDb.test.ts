import { buildOfferKey } from "@/lib/offers/ids";
import { computeSha256Hex } from "@/lib/offers/offerService";
import type { CommonOffer } from "@/lib/offers/types";
import { verifyOfferBytesChecksum } from "@/app/generador/lib/offerClient";
import {
  cacheFillOffer,
  clearMemoryOfferCache,
  getCoursesBySubject,
  getOfferMeta,
  getSubjectsByOffer,
} from "@/app/generador/lib/offerDb";

const makeOffer = (faculty: string, period: string, versionSeq: number): CommonOffer => ({
  schemaVersion: "1",
  faculty,
  period: { code: period, label: period },
  offerVersion: { seq: versionSeq, date: "2026.12.24" },
  provenance: {
    kind: "csv-import",
    warnings: [],
    importedBy: "u1",
    importedAt: "2026-12-24T18:00:00.000Z",
  },
  pes: ["ARQ"],
  courses: [
    {
      subject: "Taller de Diseño",
      group: "A",
      professor: "Ana López",
      type: "Obligatoria",
      programs: ["ARQ"],
      semesters: [3],
      credits: 8,
      modality: "Regular",
      weeklyHours: 4,
      location: "Aula",
      sessions: [{ day: "Sábado", start: "09:00", end: "11:00", room: "Taller 1" }],
    },
  ],
});

describe("generador/lib/offerDb & checksum", () => {
  beforeEach(() => {
    clearMemoryOfferCache();
  });

  it("caches normalized rows, queries by offerKey/subjectId, and evicts old versions per (faculty, period)", async () => {
    const v1 = makeOffer("arqui", "2027-1", 1);
    const v2 = makeOffer("arqui", "2027-1", 2);
    const fmatV1 = makeOffer("fmat", "2027-1", 1);

    await cacheFillOffer(v1, { versionId: "1_2026.12.24", checksum: "c1", url: "/v1.json" });
    await cacheFillOffer(fmatV1, { versionId: "1_2026.12.24", checksum: "f1", url: "/f1.json" });
    await cacheFillOffer(v2, { versionId: "2_2026.12.24", checksum: "c2", url: "/v2.json" });

    // v1 de arqui debe haber sido evictada; fmat v1 permanece aislada.
    expect(await getOfferMeta("arqui", "2027-1", "1_2026.12.24")).toBeNull();
    expect(await getOfferMeta("arqui", "2027-1", "2_2026.12.24")).not.toBeNull();
    expect(await getOfferMeta("fmat", "2027-1", "1_2026.12.24")).not.toBeNull();

    const key = buildOfferKey("arqui", "2027-1", "2_2026.12.24");
    const subjects = await getSubjectsByOffer(key);
    expect(subjects).toHaveLength(1);
    expect(subjects[0].subjectId).toBe("taller de diseno");

    const courses = await getCoursesBySubject(key, "taller de diseno");
    expect(courses).toHaveLength(1);
    expect(courses[0].sessions[0].startMinutes).toBe(540);
    expect(courses[0].sessions[0].endMinutes).toBe(660);
  });

  it("verifies SHA-256 checksum on raw UTF-8 bytes and rejects corrupted payloads", async () => {
    const bytes = new TextEncoder().encode('{"hello":"kiin"}');
    const hash = await computeSha256Hex(bytes);
    expect(await verifyOfferBytesChecksum(bytes, hash)).toBe(true);
    expect(await verifyOfferBytesChecksum(bytes, "0000deadbeef")).toBe(false);
    expect(await verifyOfferBytesChecksum(bytes, "dev")).toBe(true);
  });
});
