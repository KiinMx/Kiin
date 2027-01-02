import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  createSharedWorkspaceCode,
  fetchSharedWorkspace,
  resolveWorkspaceFromCode,
} from "@/app/generador/lib/shortLinks";
import { encodeWorkspace, type WorkspaceConfig } from "@/app/generador/lib/urlState";

const mockRpc = jest.fn();

jest.mock("@/lib/supabase/client", () => ({
  createSupabaseBrowserClient: jest.fn(() => ({ rpc: mockRpc })),
}));

const rpc = mockRpc;
void createSupabaseBrowserClient;

const config: WorkspaceConfig = {
  version: 2,
  pes: ["IS(2016)"],
  subjects: ["álgebra superior"],
  pinned: [],
  pinnedProfessors: {},
  k: 1,
  conflicts: false,
  freeDays: [],
  sort: "recommended",
};

describe("short workspace links", () => {
  beforeEach(() => {
    rpc.mockReset();
  });

  it("creates a short code through the create RPC", async () => {
    rpc.mockResolvedValueOnce({ data: "abc1234", error: null });

    await expect(createSharedWorkspaceCode(config)).resolves.toBe("abc1234");
    expect(rpc).toHaveBeenCalledWith("create_shared_workspace", { payload: config });
  });

  it("rejects invalid codes returned by the database", async () => {
    rpc.mockResolvedValueOnce({ data: "ABC1234", error: null });

    await expect(createSharedWorkspaceCode(config)).rejects.toThrow(
      "identificador de enlace inválido"
    );
  });

  it("fetches and normalizes a shared config", async () => {
    rpc.mockResolvedValueOnce({ data: config, error: null });

    await expect(fetchSharedWorkspace("abc1234")).resolves.toEqual(config);
    expect(rpc).toHaveBeenCalledWith("get_shared_workspace", { share_id: "abc1234" });
  });

  it("returns null when the code does not exist", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: null });

    await expect(fetchSharedWorkspace("abc1234")).resolves.toBeNull();
  });

  it("keeps legacy base64 links working without hitting the database", async () => {
    await expect(resolveWorkspaceFromCode(encodeWorkspace(config))).resolves.toEqual(config);
    expect(rpc).not.toHaveBeenCalled();
  });
});
