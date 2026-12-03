import type { Catalog } from "@/lib/catalog/types";

const CACHE_SCHEMA = "v2";
const MEMORY_TTL = 5 * 60 * 1000;

interface CachedCatalog {
  schema: string;
  version: string;
  timestamp: number;
  catalog: Catalog;
}

let memoryCache: { catalog: Catalog; timestamp: number } | null = null;
let inFlight: Promise<Catalog> | null = null;

const readVersion = async (): Promise<string> => {
  try {
    const response = await fetch("/api/version", { cache: "no-store" });
    if (!response.ok) return "desconocida";
    const value = await response.json();
    return typeof value === "string" ? value : String(value ?? "desconocida");
  } catch {
    return "desconocida";
  }
};

const storageKey = (version: string) => `kiin-catalog-${CACHE_SCHEMA}-${version}`;

const readCachedCatalog = (version: string): Catalog | null => {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(storageKey(version));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedCatalog;
    if (parsed.schema !== CACHE_SCHEMA || !parsed.catalog?.subjects?.length) return null;
    return parsed.catalog;
  } catch {
    return null;
  }
};

const writeCachedCatalog = (catalog: Catalog): void => {
  if (typeof window === "undefined") return;
  try {
    const payload: CachedCatalog = {
      schema: CACHE_SCHEMA,
      version: catalog.version,
      timestamp: Date.now(),
      catalog,
    };
    localStorage.setItem(storageKey(catalog.version), JSON.stringify(payload));
    // Remove old catalog payloads so the browser storage does not grow forever.
    Object.keys(localStorage)
      .filter((key) => key.startsWith("kiin-catalog-") && key !== storageKey(catalog.version))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Storage can be full or unavailable (private mode). The in-memory cache still works.
  }
};

export async function loadCatalog(forceRefresh = false): Promise<Catalog> {
  if (!forceRefresh && memoryCache && Date.now() - memoryCache.timestamp < MEMORY_TTL) {
    return memoryCache.catalog;
  }
  if (!forceRefresh && inFlight) return inFlight;

  const request = (async () => {
    const version = await readVersion();
    if (!forceRefresh) {
      const cached = readCachedCatalog(version);
      if (cached) {
        memoryCache = { catalog: cached, timestamp: Date.now() };
        return cached;
      }
    }

    const response = await fetch("/api/catalog", {
      cache: forceRefresh ? "no-store" : "default",
    });
    if (!response.ok) {
      throw new Error("No fue posible cargar el catálogo de horarios.");
    }

    const catalog = (await response.json()) as Catalog;
    if (!catalog || !Array.isArray(catalog.subjects)) {
      throw new Error("El catálogo recibido no tiene el formato esperado.");
    }

    memoryCache = { catalog, timestamp: Date.now() };
    writeCachedCatalog(catalog);
    return catalog;
  })();

  inFlight = request;
  try {
    return await request;
  } finally {
    inFlight = null;
  }
}
