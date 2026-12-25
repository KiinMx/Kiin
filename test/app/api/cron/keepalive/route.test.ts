/**
 * @jest-environment node
 */
import { GET } from "@/app/api/cron/keepalive/route";
import * as serverSupabase from "@/lib/supabase/server";

jest.mock("@/lib/supabase/server");

const mockedIsConfigured = serverSupabase.isSupabaseConfigured as jest.MockedFunction<
  typeof serverSupabase.isSupabaseConfigured
>;
const mockedCreateClient = serverSupabase.createSupabaseServerClient as jest.MockedFunction<
  typeof serverSupabase.createSupabaseServerClient
>;

describe("GET /api/cron/keepalive", () => {
  const originalSecret = process.env.CRON_SECRET;

  beforeEach(() => {
    jest.resetAllMocks();
    process.env.CRON_SECRET = "test-secret";
    mockedIsConfigured.mockReturnValue(true);
  });

  afterAll(() => {
    process.env.CRON_SECRET = originalSecret;
  });

  it("returns 401 when authorization header is missing or invalid", async () => {
    const resMissing = await GET(new Request("http://localhost/api/cron/keepalive"));
    expect(resMissing.status).toBe(401);

    const resWrong = await GET(
      new Request("http://localhost/api/cron/keepalive", {
        headers: { Authorization: "Bearer wrong" },
      })
    );
    expect(resWrong.status).toBe(401);
  });

  it("returns 200 with no-store when CRON_SECRET matches", async () => {
    mockedCreateClient.mockResolvedValue({
      from: () => ({
        select: () => ({
          limit: async () => ({ data: [{ code: "2027-1" }], error: null }),
        }),
      }),
    } as never);

    const res = await GET(
      new Request("http://localhost/api/cron/keepalive", {
        headers: { Authorization: "Bearer test-secret" },
      })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const json = await res.json();
    expect(json.ok).toBe(true);
  });
});
