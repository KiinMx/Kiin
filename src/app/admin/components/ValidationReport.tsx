"use client";

import type { ValidationIssue } from "@/lib/offers/types";
import { AlertCircle, AlertTriangle } from "lucide-react";

interface ValidationReportProps {
  errors: ValidationIssue[];
  warnings?: string[];
}

export function ValidationReport({ errors, warnings = [] }: ValidationReportProps) {
  if (errors.length === 0 && warnings.length === 0) return null;

  return (
    <div className="space-y-3">
      {errors.length > 0 && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs">
          <p className="flex items-center gap-1.5 font-semibold text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errors.length} error(es) bloqueante(s) — no se almacenó nada
          </p>
          <div className="mt-2 max-h-52 overflow-auto">
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-red-500/20 text-red-300">
                  <th className="py-1 pr-2">Fila</th>
                  <th className="py-1 pr-2">Columna</th>
                  <th className="py-1">Motivo</th>
                </tr>
              </thead>
              <tbody>
                {errors.map((issue, idx) => (
                  <tr key={`${issue.row}-${issue.column}-${idx}`} className="border-b border-red-500/10">
                    <td className="py-1 pr-2 font-mono">{issue.row}</td>
                    <td className="py-1 pr-2 font-medium">{issue.column}</td>
                    <td className="py-1 text-[var(--kiin-muted)]">{issue.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
          <p className="flex items-center gap-1.5 font-semibold text-amber-400">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {warnings.length} aviso(s)
          </p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[11px] text-[var(--kiin-muted)]">
            {warnings.slice(0, 20).map((warning, idx) => (
              <li key={idx}>{warning}</li>
            ))}
            {warnings.length > 20 && (
              <li>...y {warnings.length - 20} aviso(s) adicional(es).</li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
