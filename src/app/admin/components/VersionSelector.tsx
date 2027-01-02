"use client";

import type { OfferStatus } from "@/lib/offers/types";

export interface AdminOfferItem {
  id: string;
  version_id: string;
  status: OfferStatus;
  is_current: boolean;
  course_count: number;
  checksum: string;
  created_at: string;
  url: string;
  parent_offer_id: string | null;
  provenance: {
    kind?: string;
    parserId?: string;
    parsingVersion?: number;
    sourceName?: string;
    warnings?: string[];
  };
}

const STATUS_STYLE: Record<OfferStatus, string> = {
  imported: "bg-slate-500/20 text-slate-300 border-slate-500/30",
  published: "bg-sky-500/20 text-sky-300 border-sky-500/30",
  current: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  superseded: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  archived: "bg-zinc-500/20 text-zinc-400 border-zinc-500/30",
};

interface VersionSelectorProps {
  offers: AdminOfferItem[];
  selectedOfferId: string | null;
  onSelect: (offerId: string) => void;
}

export function VersionSelector({
  offers,
  selectedOfferId,
  onSelect,
}: VersionSelectorProps) {
  if (offers.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--kiin-border)] p-4 text-xs text-[var(--kiin-muted)]">
        Aún no hay versiones importadas para esta facultad y periodo.
      </p>
    );
  }

  return (
    <div className="space-y-1.5">
      {offers.map((offer) => {
        const active = offer.id === selectedOfferId;
        return (
          <button
            key={offer.id}
            type="button"
            onClick={() => onSelect(offer.id)}
            className={`w-full rounded-xl border p-2.5 text-left transition ${
              active
                ? "border-[var(--kiin-primary)] bg-[var(--kiin-primary)]/10"
                : "border-[var(--kiin-border)] bg-[var(--kiin-surface)] hover:border-[var(--kiin-primary)]/50"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-[var(--kiin-text)]">
                {offer.version_id}
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase ${STATUS_STYLE[offer.status]}`}
              >
                {offer.status}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--kiin-muted)]">
              <span>{offer.course_count} cursos</span>
              <span>
                {offer.provenance?.kind === "parser"
                  ? `parser v${offer.provenance.parsingVersion ?? "?"}`
                  : "csv-import"}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
