/**
 * @jest-environment node
 */
import { GET as getManifest } from "@/app/api/manifest/route";
import { POST as postImport } from "@/app/api/offers/import/route";

const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MANIFEST_CACHE_CONTROL = "public, s-maxage=30, stale-while-revalidate=60";
import * as serverSupabase from "@/lib/supabase/server";
import * as offerService from "@/lib/offers/offerService";
import * as registry from "@/lib/offers/facultyRegistry";

jest.mock("@/lib/supabase/server");
jest.mock("@/lib/offers/offerService");
jest.mock("@/lib/offers/facultyRegistry");

const mockedIsConfigured = serverSupabase.isSupabaseConfigured as jest.MockedFunction<
  typeof serverSupabase.isSupabaseConfigured
>;
const mockedCreateClient = serverSupabase.createSupabaseServerClient as jest.MockedFunction<
  typeof serverSupabase.createSupabaseServerClient
>;
const mockedImportOffer = offerService.importOffer as jest.MockedFunction<
  typeof offerService.importOffer
>;
const mockedGetManifest = offerService.getOfferManifest as jest.MockedFunction<
  typeof offerService.getOfferManifest
>;
const mockedGetFaculty = registry.getFacultyById as jest.MockedFunction<
  typeof registry.getFacultyById
>;
const mockedGetPeriod = registry.getPeriodByCode as jest.MockedFunction<
  typeof registry.getPeriodByCode
>;

function makeSupabaseMock(opts: { user: { id: string } | null; membership: { role: string } | null }) {
  return {
    auth: {
      getUser: jest.fn().mockResolvedValue({
        data: { user: opts.user },
        error: opts.user ? null : { message: "no session" },
      }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: opts.membership, error: null }),
          }),
        }),
      }),
    }),
  } as never;
}

const VALID_CSV = [
  "Tipo,Asignatura,Grupo,Programa (PE),Semestre,Horas a la semana,Modalidad,Créditos,Lugar,Profesor,Lunes,Aula lunes",
  "Obligatoria,Cálculo,A,LIS,1,4,Presencial,8,Aula,Juan Pérez,09:00-11:00,H-1",
].join("\n");

describe("API routes: POST /api/offers/import & GET /api/manifest", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockedIsConfigured.mockReturnValue(true);
    mockedGetFaculty.mockResolvedValue({ id: "fmat", name: "FMAT", active: true });
    mockedGetPeriod.mockResolvedValue({
      code: "2027-1",
      label: "Enero – Mayo 2027",
      kind: "semester",
      starts_at: "2027-01-01",
      active: true,
    });
  });

  it("returns 401 when user is not authenticated", async () => {
    mockedCreateClient.mockResolvedValue(makeSupabaseMock({ user: null, membership: null }));
    const req = new Request("http://localhost/api/offers/import", {
      method: "POST",
      body: JSON.stringify({ faculty: "fmat", period: "2027-1", csv: VALID_CSV }),
    });
    const res = await postImport(req);
    expect(res.status).toBe(401);
  });

  it("returns 403 when user is not a member of the faculty", async () => {
    mockedCreateClient.mockResolvedValue(
      makeSupabaseMock({ user: { id: "u1" }, membership: null })
    );
    const req = new Request("http://localhost/api/offers/import", {
      method: "POST",
      body: JSON.stringify({ faculty: "fmat", period: "2027-1", csv: VALID_CSV }),
    });
    const res = await postImport(req);
    expect(res.status).toBe(403);
  });

  it("returns 413 when CSV exceeds 2 MB cap", async () => {
    const oversized = "a".repeat(MAX_CSV_BYTES + 10);
    const req = new Request("http://localhost/api/offers/import", {
      method: "POST",
      body: JSON.stringify({ faculty: "fmat", period: "2027-1", csv: oversized }),
    });
    const res = await postImport(req);
    expect(res.status).toBe(413);
  });

  it("returns 422 with structured validation errors when CSV is invalid", async () => {
    mockedCreateClient.mockResolvedValue(
      makeSupabaseMock({ user: { id: "u1" }, membership: { role: "admin" } })
    );
    const badCsv = "Tipo,Asignatura,Programa (PE),Profesor\nObligatoria,,LIS,Juan";
    const req = new Request("http://localhost/api/offers/import", {
      method: "POST",
      body: JSON.stringify({ faculty: "fmat", period: "2027-1", csv: badCsv }),
    });
    const res = await postImport(req);
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(Array.isArray(json.errors)).toBe(true);
    expect(json.errors.length).toBeGreaterThan(0);
    expect(mockedImportOffer).not.toHaveBeenCalled();
  });

  it("returns 201 when CSV is valid and user has permission", async () => {
    mockedCreateClient.mockResolvedValue(
      makeSupabaseMock({ user: { id: "u1" }, membership: { role: "admin" } })
    );
    mockedImportOffer.mockResolvedValue({
      record: {
        id: "offer-1",
        faculty_id: "fmat",
        period_code: "2027-1",
        seq: 1,
        version_id: "1_2026.12.24",
        offer_date: "2026-12-24",
        status: "imported",
        is_current: false,
        schema_version: "1",
        checksum: "sha256hex",
        provenance: {
          kind: "csv-import",
          warnings: [],
          importedBy: "u1",
          importedAt: "2026-12-24T18:00:00.000Z",
        },
        parent_offer_id: null,
        storage_key: "fmat/2027-1/1_2026.12.24/offer.json",
        course_count: 1,
        notes: null,
        created_by: "u1",
        created_at: "2026-12-24T18:00:00.000Z",
        updated_at: "2026-12-24T18:00:00.000Z",
      },
      storageKey: "fmat/2027-1/1_2026.12.24/offer.json",
      checksum: "sha256hex",
      versionId: "1_2026.12.24",
      url: "https://example.supabase.co/storage/v1/object/public/offers/fmat/2027-1/1_2026.12.24/offer.json",
    });

    const req = new Request("http://localhost/api/offers/import", {
      method: "POST",
      body: JSON.stringify({ faculty: "fmat", period: "2027-1", csv: VALID_CSV }),
    });
    const res = await postImport(req);
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.versionId).toBe("1_2026.12.24");
    expect(json.checksum).toBe("sha256hex");
  });

  it("returns manifest with s-maxage=30, stale-while-revalidate=60 Cache-Control", async () => {
    mockedCreateClient.mockResolvedValue(
      makeSupabaseMock({ user: null, membership: null })
    );
    mockedGetManifest.mockResolvedValue({
      faculty: "arqui",
      period: "2027-1",
      schemaVersion: "1",
      current: "1_2026.12.24",
      updatedAt: "2026-12-24T18:00:00.000Z",
      versions: [],
    });

    const req = new Request("http://localhost/api/manifest?faculty=arqui&period=2027-1");
    const res = await getManifest(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe(MANIFEST_CACHE_CONTROL);
  });
});
