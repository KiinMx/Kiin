"use client";

import { GitMerge, RotateCcw, Save, Share2 } from "lucide-react";

interface SharedPreviewBannerProps {
  onSave: () => void;
  onRestore: () => void;
  onMerge: () => void;
  hasLocal: boolean;
}

export function SharedPreviewBanner({ onSave, onRestore, onMerge, hasLocal }: SharedPreviewBannerProps) {
  return (
    <div className="border-b border-[var(--kiin-primary-border)] bg-[var(--kiin-primary-soft)] px-4 py-3">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--kiin-primary)] text-white">
            <Share2 className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--kiin-primary-strong)]">
              Estás viendo un horario compartido
            </p>
            <p className="text-[11px] text-[var(--kiin-muted)]">
              No modificaremos tu horario guardado hasta que tú lo decidas.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSave}
            className="inline-flex items-center gap-1.5 rounded-full bg-[var(--kiin-primary)] px-3 py-1.5 text-[10px] font-semibold text-white transition hover:brightness-110"
          >
            <Save className="h-3 w-3" /> Guardar como mío
          </button>
          {hasLocal && (
            <>
              <button
                type="button"
                onClick={onRestore}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kiin-primary-border)] bg-[var(--kiin-surface)] px-3 py-1.5 text-[10px] font-semibold text-[var(--kiin-primary-strong)] transition hover:bg-[var(--kiin-surface-2)]"
              >
                <RotateCcw className="h-3 w-3" /> Recuperar el mío
              </button>
              <button
                type="button"
                onClick={onMerge}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kiin-primary-border)] bg-[var(--kiin-surface)] px-3 py-1.5 text-[10px] font-semibold text-[var(--kiin-primary-strong)] transition hover:bg-[var(--kiin-surface-2)]"
              >
                <GitMerge className="h-3 w-3" /> Combinar materias
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
