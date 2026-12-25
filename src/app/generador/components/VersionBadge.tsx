"use client";

import { History, ArrowUpRight } from "lucide-react";

interface VersionBadgeProps {
  activeVersionId: string;
  currentVersionId: string | null;
  onMigrateToCurrent: () => void;
}

export function VersionBadge({
  activeVersionId,
  currentVersionId,
  onMigrateToCurrent,
}: VersionBadgeProps) {
  if (!currentVersionId || activeVersionId === currentVersionId) {
    return null;
  }

  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs">
      <p className="flex items-center gap-2 text-amber-200">
        <History className="h-4 w-4 shrink-0 text-amber-400" />
        <span>
          Viendo versión histórica{" "}
          <span className="font-mono font-semibold">{activeVersionId}</span>{" "}
          (la oferta actual es{" "}
          <span className="font-mono font-semibold">{currentVersionId}</span>).
        </span>
      </p>
      <button
        type="button"
        onClick={onMigrateToCurrent}
        className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1 text-[11px] font-semibold text-zinc-950 transition hover:opacity-90"
      >
        Migrar a versión actual
        <ArrowUpRight className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
