"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Download,
  GitCompare,
  Rocket,
  RotateCcw,
  Upload,
} from "lucide-react";
import { offerToCanonicalCsv } from "@/lib/offers/csvCodec";
import type { PeriodRecord } from "@/lib/offers/facultyRegistry";
import type { CommonOffer } from "@/lib/offers/types";
import { ImportModal } from "../../components/ImportModal";
import { OfferDiffModal } from "../../components/OfferDiffModal";
import { OfferSheet } from "../../components/OfferSheet";
import { VersionSelector, type AdminOfferItem } from "../../components/VersionSelector";

interface AdminFacultyClientProps {
  facultyId: string;
  facultyName: string;
  periods: PeriodRecord[];
}

export function AdminFacultyClient({
  facultyId,
  facultyName,
  periods,
}: AdminFacultyClientProps) {
  const [periodCode, setPeriodCode] = useState(periods[0]?.code ?? "2027-1");
  const [offers, setOffers] = useState<AdminOfferItem[]>([]);
  const [role, setRole] = useState<string | null>(null);
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [selectedPayload, setSelectedPayload] = useState<CommonOffer | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [diffPair, setDiffPair] = useState<{
    baseLabel: string;
    targetLabel: string;
    baseOffer: CommonOffer;
    targetOffer: CommonOffer;
  } | null>(null);

  const loadOffers = useCallback(async () => {
    setErrorMessage(null);
    try {
      const response = await fetch(
        `/api/offers?faculty=${encodeURIComponent(facultyId)}&period=${encodeURIComponent(periodCode)}`,
        { cache: "no-store" }
      );
      const data = (await response.json()) as {
        offers?: AdminOfferItem[];
        role?: string;
        error?: string;
      };
      if (!response.ok) {
        setErrorMessage(data.error ?? "No se pudieron cargar las ofertas.");
        setOffers([]);
        return;
      }
      const list = data.offers ?? [];
      setOffers(list);
      setRole(data.role ?? null);
      setSelectedOfferId((prev) =>
        prev && list.some((item) => item.id === prev) ? prev : list[0]?.id ?? null
      );
    } catch {
      setErrorMessage("Error de conexión al cargar ofertas.");
    }
  }, [facultyId, periodCode]);

  useEffect(() => {
    void loadOffers();
  }, [loadOffers]);

  const selectedOffer = offers.find((o) => o.id === selectedOfferId) ?? null;

  useEffect(() => {
    if (!selectedOffer?.url) {
      setSelectedPayload(null);
      return;
    }
    let cancelled = false;
    fetch(selectedOffer.url)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled) setSelectedPayload(json as CommonOffer | null);
      })
      .catch(() => {
        if (!cancelled) setSelectedPayload(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedOffer?.url]);

  const runAction = async (path: string, label: string) => {
    setIsActionLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch(path, { method: "POST" });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setErrorMessage(data.error ?? `No se pudo ejecutar: ${label}.`);
        return;
      }
      setStatusMessage(`${label} completado.`);
      await loadOffers();
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleSaveDerivedCsv = async (csv: string) => {
    if (!selectedOffer) return;
    setIsActionLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const response = await fetch("/api/offers/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          faculty: facultyId,
          period: periodCode,
          csv,
          parentOfferId: selectedOffer.id,
          parentOfferVersion: selectedOffer.version_id,
          provenance: {
            kind: "csv-import",
            sourceName: `derived_from_${selectedOffer.version_id}.csv`,
            warnings: [],
          },
        }),
      });
      const data = (await response.json()) as { error?: string; versionId?: string };
      if (!response.ok) {
        setErrorMessage(data.error ?? "Error al guardar versión derivada.");
        return;
      }
      setStatusMessage(`Nueva versión derivada creada: ${data.versionId}`);
      await loadOffers();
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (!selectedPayload || !selectedOffer) return;
    const csv = offerToCanonicalCsv(selectedPayload);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${facultyId}_${periodCode}_${selectedOffer.version_id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleOpenDiffWithCurrent = async () => {
    const currentItem = offers.find((o) => o.is_current || o.status === "current");
    if (!selectedOffer || !selectedPayload || !currentItem || currentItem.id === selectedOffer.id) {
      return;
    }
    const res = await fetch(currentItem.url);
    if (!res.ok) return;
    const currentPayload = (await res.json()) as CommonOffer;
    setDiffPair({
      baseLabel: currentItem.version_id,
      targetLabel: selectedOffer.version_id,
      baseOffer: currentPayload,
      targetOffer: selectedPayload,
    });
  };

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/admin"
            className="mb-1 inline-flex items-center gap-1 text-xs text-[var(--kiin-muted)] hover:text-[var(--kiin-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Facultades
          </Link>
          <h1 className="text-xl font-bold text-[var(--kiin-text)]">{facultyName}</h1>
          <p className="text-xs text-[var(--kiin-muted)]">
            ID: <span className="font-mono">{facultyId}</span>
            {role ? ` · Rol: ${role}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={periodCode}
            onChange={(e) => setPeriodCode(e.target.value)}
            className="rounded-lg border border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-3 py-1.5 text-xs text-[var(--kiin-text)]"
          >
            {periods.map((period) => (
              <option key={period.code} value={period.code}>
                {period.label} ({period.code})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowImport(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--kiin-primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            <Upload className="h-3.5 w-3.5" />
            Importar oferta
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-2 text-xs text-red-400">
          {errorMessage}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--kiin-muted)]">
            Versiones
          </h2>
          <VersionSelector
            offers={offers}
            selectedOfferId={selectedOfferId}
            onSelect={setSelectedOfferId}
          />
        </aside>

        <section className="space-y-4 rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-4">
          {!selectedOffer ? (
            <p className="text-xs text-[var(--kiin-muted)]">
              Selecciona o importa una versión para visualizar su contenido.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--kiin-border)] pb-3">
                <div>
                  <h2 className="font-mono text-sm font-bold text-[var(--kiin-text)]">
                    {selectedOffer.version_id}
                  </h2>
                  <p className="text-[11px] text-[var(--kiin-muted)]">
                    Estado: <strong className="uppercase">{selectedOffer.status}</strong> ·{" "}
                    {selectedOffer.course_count} cursos · SHA-256:{" "}
                    <span className="font-mono">{selectedOffer.checksum.slice(0, 12)}…</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedOffer.status === "imported" && (
                    <>
                      <button
                        type="button"
                        disabled={isActionLoading}
                        onClick={() =>
                          void runAction(`/api/offers/${selectedOffer.id}/publish`, "Publicar")
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
                      >
                        <Rocket className="h-3.5 w-3.5" />
                        Publicar
                      </button>
                      <button
                        type="button"
                        disabled={isActionLoading}
                        onClick={() =>
                          void runAction(`/api/offers/${selectedOffer.id}/archive`, "Archivar")
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--kiin-border)] px-2.5 py-1 text-xs text-[var(--kiin-muted)] hover:text-[var(--kiin-text)] disabled:opacity-40"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Archivar
                      </button>
                    </>
                  )}
                  {(selectedOffer.status === "published" ||
                    selectedOffer.status === "superseded") && (
                    <button
                      type="button"
                      disabled={isActionLoading}
                      onClick={() =>
                        void runAction(
                          `/api/offers/${selectedOffer.id}/set-current`,
                          selectedOffer.status === "superseded"
                            ? "Rollback a actual"
                            : "Marcar como actual"
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
                    >
                      {selectedOffer.status === "superseded" ? (
                        <RotateCcw className="h-3.5 w-3.5" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      {selectedOffer.status === "superseded"
                        ? "Rollback a actual"
                        : "Marcar actual"}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!selectedPayload}
                    onClick={() => void handleOpenDiffWithCurrent()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--kiin-border)] px-2.5 py-1 text-xs text-[var(--kiin-text)] hover:border-[var(--kiin-primary)] disabled:opacity-40"
                  >
                    <GitCompare className="h-3.5 w-3.5" />
                    Diff vs actual
                  </button>
                  <button
                    type="button"
                    disabled={!selectedPayload}
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--kiin-border)] px-2.5 py-1 text-xs text-[var(--kiin-text)] hover:border-[var(--kiin-primary)] disabled:opacity-40"
                  >
                    <Download className="h-3.5 w-3.5" />
                    CSV
                  </button>
                </div>
              </div>

              {selectedPayload ? (
                <OfferSheet
                  offer={selectedPayload}
                  canEdit={Boolean(role)}
                  isSaving={isActionLoading}
                  onSaveDerivedCsv={handleSaveDerivedCsv}
                />
              ) : (
                <p className="text-xs text-[var(--kiin-muted)]">Cargando oferta...</p>
              )}
            </>
          )}
        </section>
      </div>

      {showImport && (
        <ImportModal
          facultyId={facultyId}
          periodCode={periodCode}
          onClose={() => setShowImport(false)}
          onImported={() => {
            setStatusMessage("Oferta importada correctamente.");
            void loadOffers();
          }}
        />
      )}

      {diffPair && (
        <OfferDiffModal
          baseLabel={diffPair.baseLabel}
          targetLabel={diffPair.targetLabel}
          baseOffer={diffPair.baseOffer}
          targetOffer={diffPair.targetOffer}
          onClose={() => setDiffPair(null)}
        />
      )}
    </main>
  );
}
