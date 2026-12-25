"use client";

import { useState } from "react";
import { Upload, X, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import type { ValidationIssue } from "@/lib/offers/types";
import { hasStaticParser, loadStaticParser } from "@/lib/parsers/registry";
import { ValidationReport } from "./ValidationReport";

const MAX_CSV_BYTES = 2 * 1024 * 1024;
const MAX_XLSX_BYTES = 15 * 1024 * 1024;

interface ImportModalProps {
  facultyId: string;
  periodCode: string;
  onClose: () => void;
  onImported: () => void;
}

export function ImportModal({
  facultyId,
  periodCode,
  onClose,
  onImported,
}: ImportModalProps) {
  const supportsExcel = hasStaticParser(facultyId);

  const [csvText, setCsvText] = useState<string | null>(null);
  const [sourceName, setSourceName] = useState<string>("");
  const [provenanceMeta, setProvenanceMeta] = useState<{
    kind: "csv-import" | "parser";
    parserId?: string;
    parsingVersion?: number;
    warnings: string[];
  }>({ kind: "csv-import", warnings: [] });

  const [errors, setErrors] = useState<ValidationIssue[]>([]);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFile = async (file: File) => {
    setErrors([]);
    setGeneralError(null);
    setCsvText(null);

    const lowerName = file.name.toLowerCase();
    setSourceName(file.name);

    if (lowerName.endsWith(".csv")) {
      if (file.size > MAX_CSV_BYTES) {
        setGeneralError("El archivo CSV excede el límite máximo de 2 MB.");
        return;
      }
      const text = await file.text();
      setCsvText(text);
      setProvenanceMeta({ kind: "csv-import", warnings: [] });
      return;
    }

    if ((lowerName.endsWith(".xlsx") || lowerName.endsWith(".xls")) && supportsExcel) {
      if (file.size > MAX_XLSX_BYTES) {
        setGeneralError("El archivo Excel excede el límite máximo de 15 MB.");
        return;
      }
      setIsParsing(true);
      try {
        const parser = await loadStaticParser(facultyId);
        if (!parser) {
          setGeneralError(`No hay parser estático disponible para "${facultyId}".`);
          return;
        }
        const buffer = await file.arrayBuffer();
        const result = await parser.parse(buffer);
        setCsvText(result.csv);
        setProvenanceMeta({
          kind: "parser",
          parserId: parser.parserId,
          parsingVersion: parser.parsingVersion,
          warnings: result.warnings,
        });
      } catch (err) {
        setGeneralError(
          err instanceof Error ? err.message : "No se pudo leer el archivo Excel."
        );
      } finally {
        setIsParsing(false);
      }
      return;
    }

    setGeneralError(
      supportsExcel
        ? "Formato no soportado. Sube un .csv canónico o un .xlsx."
        : "Esta facultad solo acepta CSV canónico (.csv)."
    );
  };

  const handleSubmit = async () => {
    if (!csvText) return;
    setIsSubmitting(true);
    setErrors([]);
    setGeneralError(null);

    try {
      const response = await fetch("/api/offers/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faculty: facultyId,
          period: periodCode,
          csv: csvText,
          provenance: {
            ...provenanceMeta,
            sourceName,
          },
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        errors?: ValidationIssue[];
        warnings?: string[];
      };

      if (!response.ok) {
        if (response.status === 422 && Array.isArray(payload.errors)) {
          setErrors(payload.errors);
          if (Array.isArray(payload.warnings)) {
            setProvenanceMeta((prev) => ({ ...prev, warnings: payload.warnings ?? [] }));
          }
          return;
        }
        setGeneralError(payload.error ?? "No se pudo importar la oferta.");
        return;
      }

      onImported();
      onClose();
    } catch {
      setGeneralError("Error de red al enviar la oferta.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const lineCount = csvText ? csvText.split("\n").length - 1 : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--kiin-border)] pb-3">
          <div>
            <h2 className="text-base font-bold text-[var(--kiin-text)]">
              Importar oferta ({facultyId.toUpperCase()} · {periodCode})
            </h2>
            <p className="text-xs text-[var(--kiin-muted)]">
              {supportsExcel
                ? "Acepta CSV canónico (máx. 2 MB) o Excel oficial (parseado en cliente, máx. 15 MB)."
                : "Acepta CSV canónico con columna única 'Profesor' (máx. 2 MB)."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--kiin-muted)] hover:bg-white/10"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--kiin-border)] bg-[var(--kiin-bg)]/40 p-6 text-center transition hover:border-[var(--kiin-primary)]">
            <Upload className="h-6 w-6 text-[var(--kiin-primary)]" />
            <span className="text-xs font-medium text-[var(--kiin-text)]">
              Arrastra tu archivo o haz clic para seleccionarlo
            </span>
            <span className="text-[11px] text-[var(--kiin-muted)]">
              {supportsExcel ? ".csv o .xlsx / .xls" : ".csv"}
            </span>
            <input
              type="file"
              accept={supportsExcel ? ".csv,.xlsx,.xls" : ".csv"}
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleFile(file);
              }}
            />
          </label>

          {isParsing && (
            <div className="flex items-center gap-2 text-xs text-[var(--kiin-muted)]">
              <Loader2 className="h-4 w-4 animate-spin" />
              Parseando archivo Excel en el navegador...
            </div>
          )}

          {csvText && (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
              <div className="flex items-center gap-2">
                {provenanceMeta.kind === "parser" ? (
                  <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
                ) : (
                  <FileText className="h-4 w-4 text-emerald-400" />
                )}
                <div>
                  <p className="font-semibold text-[var(--kiin-text)]">{sourceName}</p>
                  <p className="text-[11px] text-[var(--kiin-muted)]">
                    Listo para validar en servidor (~{lineCount} filas,{" "}
                    {provenanceMeta.kind === "parser"
                      ? `parser ${provenanceMeta.parserId} v${provenanceMeta.parsingVersion}`
                      : "csv-import"}
                    )
                  </p>
                </div>
              </div>
            </div>
          )}

          {generalError && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-400">
              {generalError}
            </div>
          )}

          <ValidationReport errors={errors} warnings={provenanceMeta.warnings} />
        </div>

        <div className="mt-5 flex items-center justify-end gap-2 border-t border-[var(--kiin-border)] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--kiin-border)] px-3 py-1.5 text-xs font-medium text-[var(--kiin-text)] hover:bg-white/5"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!csvText || isSubmitting || isParsing}
            onClick={() => void handleSubmit()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--kiin-primary)] px-4 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-40"
          >
            {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Validar e importar
          </button>
        </div>
      </div>
    </div>
  );
}
