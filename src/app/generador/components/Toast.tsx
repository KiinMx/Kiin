"use client";

import type { ToastMessage } from "../hooks/useWorkspace";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";

interface ToastProps {
  toast: ToastMessage | null;
}

export function Toast({ toast }: ToastProps) {
  if (!toast) return null;

  const styles = {
    success: "border-emerald-200 bg-emerald-600 text-white",
    info: "border-[var(--kiin-primary-border)] bg-[var(--kiin-primary)] text-white",
    warning: "border-amber-200 bg-amber-600 text-white",
  }[toast.tone];

  const Icon = {
    success: CheckCircle2,
    info: Info,
    warning: AlertTriangle,
  }[toast.tone];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[100] flex justify-center px-4 sm:bottom-6">
      <div
        className={`kiin-toast pointer-events-auto flex max-w-lg items-start gap-2.5 rounded-2xl border px-4 py-2.5 text-[11px] font-semibold shadow-2xl ${styles}`}
        role="status"
        aria-live="polite"
      >
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
