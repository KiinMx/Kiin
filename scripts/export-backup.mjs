#!/usr/bin/env node
/**
 * Script de respaldo manual para Kiin (Supabase Free no incluye backups automáticos).
 * Uso:
 *   KIIN_BASE_URL=https://tu-app.vercel.app node scripts/export-backup.mjs
 */
import fs from "fs";
import path from "path";

const baseUrl = (process.env.KIIN_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const dateStamp = new Date().toISOString().slice(0, 10);
const outDir = path.join(process.cwd(), "backups");
fs.mkdirSync(outDir, { recursive: true });

async function fetchJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const { faculties } = await fetchJson(`${baseUrl}/api/faculties`);
  const { periods } = await fetchJson(`${baseUrl}/api/periods`);

  const manifests = [];
  for (const faculty of faculties) {
    for (const period of periods) {
      try {
        const manifest = await fetchJson(
          `${baseUrl}/api/manifest?faculty=${encodeURIComponent(faculty.id)}&period=${encodeURIComponent(period.code)}`
        );
        manifests.push(manifest);
      } catch (err) {
        console.warn(`Saltando ${faculty.id}/${period.code}: ${err.message}`);
      }
    }
  }

  const backup = {
    exportedAt: new Date().toISOString(),
    baseUrl,
    faculties,
    periods,
    manifests,
  };

  const outFile = path.join(outDir, `kiin-backup-${dateStamp}.json`);
  fs.writeFileSync(outFile, JSON.stringify(backup, null, 2), "utf8");
  console.log(`Respaldo guardado en ${outFile} (${manifests.length} manifiestos).`);
}

main().catch((err) => {
  console.error("Error generando respaldo:", err);
  process.exit(1);
});
