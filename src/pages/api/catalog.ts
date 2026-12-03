import type { NextApiRequest, NextApiResponse } from "next";
import { getCatalog } from "@/lib/catalog/catalog";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Método no permitido" });
  }

  try {
    const catalog = await getCatalog();
    res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).json(catalog);
  } catch (error) {
    console.error("Error cargando el catálogo de horarios:", error);
    return res.status(500).json({
      error: "No fue posible cargar el catálogo de horarios.",
      detail: error instanceof Error ? error.message : "Error desconocido",
    });
  }
}
