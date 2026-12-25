"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import { computeOfferDiff } from "@/lib/offers/offerDiff";
import type { CommonOffer } from "@/lib/offers/types";

interface OfferDiffModalProps {
  baseLabel: string;
  targetLabel: string;
  baseOffer: CommonOffer;
  targetOffer: CommonOffer;
  onClose: () => void;
}

export function OfferDiffModal({
  baseLabel,
  targetLabel,
  baseOffer,
  targetOffer,
  onClose,
}: OfferDiffModalProps) {
  const diff = useMemo(
    () => computeOfferDiff(baseOffer, targetOffer),
    [baseOffer, targetOffer]
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-3xl rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--kiin-border)] pb-3">
          <div>
            <h2 className="text-base font-bold text-[var(--kiin-text)]">
              Diff: {baseLabel} → {targetLabel}
            </h2>
            <p className="text-xs text-[var(--kiin-muted)]">
              +{diff.added} altas · -{diff.removed} bajas · ~{diff.modified} modificadas
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--kiin-muted)] hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 max-h-96 overflow-auto rounded-xl border border-[var(--kiin-border)]">
          {diff.changes.length === 0 ? (
            <p className="p-4 text-xs text-[var(--kiin-muted)]">
              No hay diferencias entre estas dos versiones.
            </p>
          ) : (
            <table className="w-full border-collapse text-left text-[11px]">
              <thead className="sticky top-0 bg-[var(--kiin-surface)] text-[var(--kiin-muted)]">
                <tr className="border-b border-[var(--kiin-border)]">
                  <th className="p-2">Materia (Grupo)</th>
                  <th className="p-2">Campo</th>
                  <th className="p-2">Antes</th>
                  <th className="p-2">Después</th>
                </tr>
              </thead>
              <tbody>
                {diff.changes.slice(0, 200).map((change, idx) => (
                  <tr key={idx} className="border-b border-[var(--kiin-border)]/50">
                    <td className="p-2 font-medium">
                      {change.subject} ({change.group})
                    </td>
                    <td className="p-2 font-mono">{change.field}</td>
                    <td className="p-2 text-red-400/90">{change.oldValue || "—"}</td>
                    <td className="p-2 text-emerald-400/90">{change.newValue || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
