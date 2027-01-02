import {
  decodeWorkspace,
  encodeWorkspace,
  isShortWorkspaceCode,
  normalizeWorkspaceConfig,
  type WorkspaceConfig,
} from "@/app/generador/lib/urlState";

describe("workspace URL state", () => {
  const config: WorkspaceConfig = {
    version: 2,
    pes: ["IS(2016)"],
    subjects: ["álgebra superior", "cálculo diferencial"],
    pinned: ["álgebra superior"],
    pinnedProfessors: { "álgebra superior": "Alejandro Waldemar Cobá Magaña" },
    k: 2,
    conflicts: true,
    freeDays: ["Viernes"],
    sort: "recommended",
  };

  it("round-trips UTF-8 configurations", () => {
    const encoded = encodeWorkspace(config);
    expect(encoded).not.toContain("+");
    expect(encoded).not.toContain("/");
    expect(decodeWorkspace(encoded)).toEqual(config);
  });

  it("rejects malformed payloads", () => {
    expect(decodeWorkspace("not-base64")).toBeNull();
  });

  it("validates short codes", () => {
    expect(isShortWorkspaceCode("abc1234")).toBe(true);
    expect(isShortWorkspaceCode("ABC1234")).toBe(false);
    expect(isShortWorkspaceCode("abc123")).toBe(false);
    expect(isShortWorkspaceCode("abc12345")).toBe(false);
    expect(isShortWorkspaceCode("abc-123")).toBe(false);
  });

  it("normalizes partially valid configurations", () => {
    const normalized = normalizeWorkspaceConfig({
      pes: ["IS(2016)", 42],
      subjects: ["álgebra superior"],
      pinned: ["álgebra superior", null],
      pinnedProfessors: { "álgebra superior": "Ada Lovelace", otra: 3 },
      k: 99.7,
      conflicts: 1,
      freeDays: ["Viernes", "Día inválido"],
      sort: "unknown-sort",
    });

    expect(normalized).toEqual({
      version: 2,
      pes: ["IS(2016)"],
      subjects: ["álgebra superior"],
      pinned: ["álgebra superior"],
      pinnedProfessors: { "álgebra superior": "Ada Lovelace" },
      k: 99,
      conflicts: true,
      freeDays: ["Viernes"],
      sort: "recommended",
    });
  });

  it("round-trips WorkspaceConfig v3 anchored to faculty, period and offerVersion", () => {
    const v3: WorkspaceConfig = {
      version: 3,
      faculty: "arqui",
      period: "2027-1",
      offerVersion: "2_2026.12.24",
      pes: ["ARQ"],
      subjects: ["composicion arquitectonica"],
      pinned: ["composicion arquitectonica"],
      pinnedProfessors: { "composicion arquitectonica": "gerardo carrera ordaz" },
      k: 1,
      conflicts: false,
      freeDays: ["Sábado"],
      sort: "recommended",
    };

    const encoded = encodeWorkspace(v3);
    expect(decodeWorkspace(encoded)).toEqual(v3);
  });

  it("falls back to v2 when v3 payload is missing anchor fields", () => {
    const normalized = normalizeWorkspaceConfig({
      version: 3,
      faculty: "arqui",
      period: "",
      offerVersion: "",
      pes: ["ARQ"],
      subjects: ["composicion arquitectonica"],
    });
    expect(normalized?.version).toBe(2);
  });
});
