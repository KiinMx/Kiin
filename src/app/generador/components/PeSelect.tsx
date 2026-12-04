"use client";

import { Check, ChevronDown, Layers, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

interface PeSelectProps {
  options: string[];
  selected: string[];
  onChange: (pes: string[]) => void;
  compact?: boolean;
}

export function PeSelect({ options, selected, onChange, compact = false }: PeSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) => option.toLowerCase().includes(needle));
  }, [options, query]);

  const toggle = (pe: string) => {
    const active = selected.includes(pe);
    const next = active ? selected.filter((value) => value !== pe) : [...selected, pe];

    onChange(next);

    // The first choice is usually the user's main plan. Close the dropdown so
    // they can continue with the next step, while still allowing them to reopen
    // it and add more plans later.
    if (!active && selected.length === 0) {
      setOpen(false);
      setQuery("");
    }
  };

  const label =
    selected.length === 0
      ? "Elige tu plan de estudios"
      : selected.length <= 2
        ? selected.join(" · ")
        : `${selected[0]} +${selected.length - 1} más`;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`flex w-full items-center justify-between gap-2 rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-3.5 text-left transition hover:border-[var(--kiin-primary-border)] hover:bg-[var(--kiin-surface-2)] ${
          compact ? "h-10 text-xs" : "h-11 text-sm"
        } ${selected.length === 0 ? "text-[var(--kiin-muted)]" : "text-[var(--kiin-text)]"}`}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Layers className="h-4 w-4 shrink-0 text-[var(--kiin-primary)]" />
          <span className="truncate font-medium">{label}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[var(--kiin-muted)] transition ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 overflow-hidden rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] shadow-2xl">
          <div className="border-b border-[var(--kiin-border)] p-2">
            <div className="flex items-center gap-2 rounded-xl bg-[var(--kiin-surface-2)] px-2.5">
              <Search className="h-3.5 w-3.5 shrink-0 text-[var(--kiin-muted)]" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar plan…"
                className="h-9 min-w-0 flex-1 bg-transparent text-xs text-[var(--kiin-text)] outline-none placeholder:text-[var(--kiin-subtle)]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="rounded-full p-1 text-[var(--kiin-muted)] hover:bg-[var(--kiin-surface)]"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto p-1.5" role="listbox" aria-multiselectable="true">
            {filtered.length === 0 && (
              <p className="px-3 py-6 text-center text-xs text-[var(--kiin-muted)]">
                No encontramos ese plan.
              </p>
            )}
            {filtered.map((option) => {
              const active = selected.includes(option);
              return (
                <button
                  key={option}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => toggle(option)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition ${
                    active
                      ? "bg-[var(--kiin-primary-soft)] text-[var(--kiin-primary-strong)]"
                      : "text-[var(--kiin-text)] hover:bg-[var(--kiin-surface-2)]"
                  }`}
                >
                  <span className="truncate font-medium">{option}</span>
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-md border transition ${
                      active
                        ? "border-[var(--kiin-primary)] bg-[var(--kiin-primary)] text-white"
                        : "border-[var(--kiin-border)] bg-[var(--kiin-surface)]"
                    }`}
                  >
                    {active && <Check className="h-3 w-3" />}
                  </span>
                </button>
              );
            })}
          </div>

          {selected.length > 0 && (
            <div className="flex items-center justify-between border-t border-[var(--kiin-border)] px-3 py-2">
              <span className="text-[10px] font-medium text-[var(--kiin-muted)]">
                {selected.length} {selected.length === 1 ? "plan" : "planes"} seleccionados
              </span>
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[10px] font-semibold text-[var(--kiin-primary)] hover:underline"
              >
                Limpiar
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
