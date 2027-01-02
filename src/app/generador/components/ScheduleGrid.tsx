"use client";

import type { CatalogGroup, CatalogSlot, ScheduleCombination } from "@/lib/catalog/types";
import type { SubjectColor } from "../lib/colors";
import { getSubjectColorFromId } from "../lib/colors";
import { AlertOctagon, Clock, MapPin, User, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface ScheduleGridProps {
  combination: ScheduleCombination | null;
  colorBySubject: Record<string, SubjectColor>;
}

interface PreviewState {
  group: CatalogGroup;
  slot: CatalogSlot;
  color: SubjectColor;
  x: number;
  y: number;
  touch: boolean;
}

const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes"] as const;
const ALL_DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;
const SLOT_MINUTES = 30;

const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

const usesTouchInput = (): boolean =>
  typeof window !== "undefined" &&
  window.matchMedia("(hover: none), (pointer: coarse)").matches;

function BlockPreviewCard({
  preview,
  onClose,
  touch,
}: {
  preview: PreviewState;
  onClose: () => void;
  touch: boolean;
}) {
  return (
    <div
      className={
        touch
          ? "w-full rounded-3xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-4 text-xs shadow-2xl"
          : "w-64 rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-3 text-[11px] shadow-2xl"
      }
    >
      <div className="flex items-start justify-between gap-2 border-b border-[var(--kiin-border)] pb-2">
        <span className="font-semibold text-[var(--kiin-text)]">{preview.group.subjectName}</span>
        <span className="flex shrink-0 items-center gap-1">
          <span
            className="rounded-full px-2 py-0.5 text-[9px] font-bold text-white"
            style={{ backgroundColor: preview.color.strong }}
          >
            {preview.group.group}
          </span>
          {touch && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar detalles del bloque"
              className="rounded-full p-1 text-[var(--kiin-muted)] transition hover:bg-white/10 hover:text-[var(--kiin-text)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </span>
      </div>
      <div
        className={`mt-2 space-y-1.5 text-[var(--kiin-muted)] ${
          touch ? "text-[11px]" : "text-[10px]"
        }`}
      >
        <p className="flex items-center gap-1.5">
          <User className="h-3 w-3 shrink-0 text-[var(--kiin-primary)]" />
          <span className="truncate">{preview.group.professor}</span>
        </p>
        <p className="flex items-center gap-1.5">
          <Clock className="h-3 w-3 shrink-0 text-[var(--kiin-primary)]" />
          <span>
            {preview.slot.day}: {preview.slot.start}–{preview.slot.end}
          </span>
        </p>
        <p className="flex items-center gap-1.5">
          <MapPin className="h-3 w-3 shrink-0 text-[var(--kiin-primary)]" />
          <span>{preview.slot.room || "Sin aula asignada"}</span>
        </p>
      </div>
    </div>
  );
}

export function ScheduleGrid({ combination, colorBySubject }: ScheduleGridProps) {
  const [preview, setPreview] = useState<PreviewState | null>(null);

  useEffect(() => {
    if (!preview) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreview(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [preview]);

  useEffect(() => {
    if (!preview?.touch) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [preview?.touch]);

  let minTime = Number.POSITIVE_INFINITY;
  let maxTime = Number.NEGATIVE_INFINITY;

  combination?.groups.forEach((group) => {
    group.slots.forEach((slot) => {
      minTime = Math.min(minTime, slot.startMinutes);
      maxTime = Math.max(maxTime, slot.endMinutes);
    });
  });

  if (!Number.isFinite(minTime) || !Number.isFinite(maxTime)) {
    minTime = 7 * 60;
    maxTime = 21 * 60;
  }

  const startMinutes = Math.floor(minTime / SLOT_MINUTES) * SLOT_MINUTES;
  const endMinutes = Math.ceil(maxTime / SLOT_MINUTES) * SLOT_MINUTES;
  const slotCount = Math.max(1, (endMinutes - startMinutes) / SLOT_MINUTES);
  const timeSlots = Array.from({ length: slotCount }, (_, index) => startMinutes + index * SLOT_MINUTES);

  const hasSaturday = Boolean(
    combination?.groups.some((group) => group.slots.some((slot) => slot.day === "Sábado"))
  );
  const activeDays = hasSaturday ? ALL_DAYS : WEEKDAYS;

  const blocksByDay = activeDays.reduce<Record<string, { group: CatalogGroup; slot: CatalogSlot; color: SubjectColor }[]>>(
    (acc, day) => {
      acc[day] = [];
      return acc;
    },
    {}
  );

  combination?.groups.forEach((group) => {
    const color = colorBySubject[group.subjectId] ?? getSubjectColorFromId(group.subjectId);
    group.slots.forEach((slot) => {
      if (blocksByDay[slot.day]) blocksByDay[slot.day].push({ group, slot, color });
    });
  });

  return (
    <div className="relative overflow-hidden rounded-3xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] shadow-sm">
      {combination?.hasConflict && (
        <div className="flex items-center gap-2 bg-rose-600 px-4 py-2 text-[11px] font-semibold text-white">
          <AlertOctagon className="h-4 w-4 shrink-0" />
          Este horario tiene choques de horario. Los bloques en conflicto están marcados en rojo.
        </div>
      )}

      <div className="overflow-x-auto">
        <div className="min-w-full">
          <div
          className={`grid border-b border-[var(--kiin-border)] bg-[var(--kiin-surface-2)]/70 ${
            hasSaturday
              ? "grid-cols-[42px_repeat(6,minmax(0,1fr))] md:grid-cols-[58px_repeat(6,minmax(0,1fr))]"
              : "grid-cols-[42px_repeat(5,minmax(0,1fr))] md:grid-cols-[58px_repeat(5,minmax(0,1fr))]"
          }`}
        >
            <div className="flex items-center justify-center border-r border-[var(--kiin-border)] py-2.5 text-[8px] font-bold uppercase tracking-wider text-[var(--kiin-subtle)] md:text-[9px]">
              Hora
            </div>
            {activeDays.map((day) => (
              <div
                key={day}
                className="border-r border-[var(--kiin-border)] py-2.5 text-center text-[10px] font-semibold text-[var(--kiin-text)] last:border-r-0 md:text-[11px]"
              >
                <span className="hidden sm:inline">{day}</span>
                <span className="sm:hidden">{day.slice(0, 3)}</span>
              </div>
            ))}
          </div>

          <div
          className={`grid ${
            hasSaturday
              ? "grid-cols-[42px_repeat(6,minmax(0,1fr))] md:grid-cols-[58px_repeat(6,minmax(0,1fr))]"
              : "grid-cols-[42px_repeat(5,minmax(0,1fr))] md:grid-cols-[58px_repeat(5,minmax(0,1fr))]"
          }`}
        >
            <div className="border-r border-[var(--kiin-border)] bg-[var(--kiin-surface-2)]/40">
              {timeSlots.map((minutes) => (
                <div
                  key={minutes}
                  className="flex h-11 items-start justify-center border-b border-[var(--kiin-border)] pt-1 text-[8px] font-medium tabular-nums text-[var(--kiin-subtle)] md:text-[9px]"
                >
                  {toTime(minutes)}
                </div>
              ))}
            </div>

            {activeDays.map((day) => (
              <div
                key={day}
                className="relative border-r border-[var(--kiin-border)] bg-[var(--kiin-surface)] last:border-r-0"
                style={{ height: slotCount * 44 }}
              >
                <div className="pointer-events-none absolute inset-0 flex flex-col">
                  {timeSlots.map((minutes) => (
                    <div key={minutes} className="h-11 shrink-0 border-b border-[var(--kiin-border)]" />
                  ))}
                </div>

                {blocksByDay[day].map(({ group, slot, color }, index) => {
                  const top = ((slot.startMinutes - startMinutes) / SLOT_MINUTES) * 44;
                  const height = ((slot.endMinutes - slot.startMinutes) / SLOT_MINUTES) * 44;
                  const conflicted = combination?.conflictingGroupIds.includes(group.id) ?? false;
                  const compact = height < 66;

                  return (
                    <button
                      type="button"
                      key={`${group.id}-${slot.day}-${slot.start}-${index}`}
                      onMouseEnter={(event) => {
                        if (usesTouchInput()) return;
                        setPreview({
                          group,
                          slot,
                          color,
                          x: event.clientX,
                          y: event.clientY,
                          touch: false,
                        });
                      }}
                      onMouseMove={(event) =>
                        setPreview((previous) =>
                          previous && !previous.touch
                            ? { ...previous, x: event.clientX, y: event.clientY }
                            : previous
                        )
                      }
                      onMouseLeave={() =>
                        setPreview((previous) => (previous?.touch ? previous : null))
                      }
                      onClick={(event) => {
                        const pointerType = (event.nativeEvent as PointerEvent).pointerType;
                        if (!usesTouchInput() && pointerType !== "touch") return;
                        event.preventDefault();
                        setPreview({ group, slot, color, x: 0, y: 0, touch: true });
                      }}
                      className={`absolute left-0.5 right-0.5 overflow-hidden rounded-lg px-1 py-1 text-left text-white shadow-sm transition-all duration-150 hover:z-40 hover:brightness-105 md:left-1 md:right-1 md:rounded-xl md:p-2 ${
                        conflicted ? "ring-2 ring-rose-500 ring-offset-1 ring-offset-[var(--kiin-surface)]" : ""
                      }`}
                      style={{
                        top,
                        height: Math.max(height - 2, 24),
                        zIndex: 10 + index,
                        background: `linear-gradient(135deg, ${color.strong}, ${color.strong}dd)`,
                      }}
                      title={`${group.subjectName} · Grupo ${group.group} · ${group.professor} · ${slot.start}–${slot.end} · ${slot.room || "S/A"}`}
                    >
                      <div className="flex min-w-0 items-start justify-between gap-0.5 md:gap-1">
                        <span
                          className={`min-w-0 break-words hyphens-auto text-left text-[9.5px] font-semibold leading-[1.15] tracking-[-0.03em] sm:text-[10.5px] md:line-clamp-2 ${
                            compact ? "line-clamp-3" : "line-clamp-5"
                          }`}
                        >
                          {group.subjectName}
                        </span>
                        <span className="hidden shrink-0 rounded-full bg-white/20 px-1.5 py-0.5 text-[8px] font-bold md:inline">
                          {group.group}
                        </span>
                      </div>
                      {!compact && (
                        <div className="hidden md:block">
                          <p className="mt-1 truncate text-[9px] text-white/85">{group.professor}</p>
                          <div className="mt-1 flex items-center justify-between gap-1 text-[8.5px] text-white/80">
                            <span className="truncate">{slot.room || "S/A"}</span>
                            <span className="shrink-0 tabular-nums">
                              {slot.start}–{slot.end}
                            </span>
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      {preview &&
        typeof document !== "undefined" &&
        (preview.touch
          ? createPortal(
              <div
                className="fixed inset-0 z-[85] flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-6"
                onClick={() => setPreview(null)}
                role="presentation"
              >
                <div
                  className="w-full max-w-md sm:max-w-lg"
                  onClick={(event) => event.stopPropagation()}
                >
                  <BlockPreviewCard
                    preview={preview}
                    onClose={() => setPreview(null)}
                    touch
                  />
                </div>
              </div>,
              document.body
            )
          : createPortal(
              <div
                className="pointer-events-none fixed z-[70]"
                style={{
                  top: Math.min(window.innerHeight - 190, preview.y + 14),
                  left: Math.min(window.innerWidth - 272, preview.x + 14),
                }}
              >
                <BlockPreviewCard
                  preview={preview}
                  onClose={() => setPreview(null)}
                  touch={false}
                />
              </div>,
              document.body
            ))}
    </div>
  );
}
