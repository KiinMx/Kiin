"use client";

import { RefreshCw, X } from "lucide-react";

interface OfferUpdateBannerProps {
  currentVersionId: string;
  previousVersionId: string | null;
  onDismiss: () => void;
}

export function OfferUpdateBanner({
  currentVersionId,
  previousVersionId,
  onDismiss,
}: OfferUpdateBannerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--kiin-primary-border)] bg-[var(--kiin-primary-soft)] px-4 py-3 text-xs shadow-sm"
    >
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--kiin-primary)] text-white">
          <RefreshCw className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-[var(--kiin-primary-strong)]">
            ¡La oferta de horarios para esta facultad se ha actualizado!
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--kiin-muted)]">
            {previousVersionId ? (
              <>
                Pasó de <span className="font-mono font-semibold text-[var(--kiin-text)]">{previousVersionId}</span> a{" "}
                <span className="font-mono font-semibold text-[var(--kiin-text)]">{currentVersionId}</span>.
              </>
            ) : (
              <>
                Versión actual:{" "}
                <span className="font-mono font-semibold text-[var(--kiin-text)]">{currentVersionId}</span>.
              </>
            )}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        className="inline-flex items-center gap-1 rounded-full border border-[var(--kiin-primary-border)] bg-[var(--kiin-surface)] px-3 py-1.5 text-[11px] font-semibold text-[var(--kiin-primary-strong)] transition hover:bg-[var(--kiin-surface-2)]"
        aria-label="Cerrar notificación de oferta actualizada"
      >
        Entendido
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
