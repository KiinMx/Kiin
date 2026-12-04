"use client";

import type { CatalogGroup, CatalogSubject } from "@/lib/catalog/types";
import type { SubjectColor } from "../lib/colors";
import { summarizeGroups } from "../lib/subjects";
import { Clock, MapPin, User, Users, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SubjectBadges } from "./Badges";

type PreviewMode = "none" | "hover" | "touch";

interface Position {
  top: number;
  left: number;
}

export function useSubjectPreview() {
  const [mode, setMode] = useState<PreviewMode>("none");
  const [position, setPosition] = useState<Position>({ top: 0, left: 0 });
  const cardRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (openTimer.current) clearTimeout(openTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const computePosition = useCallback(() => {
    const width = 360;
    const height = 430;
    const cardRect = cardRef.current?.getBoundingClientRect();
    const sidebar = document.getElementById("kiin-subjects-panel");
    const sidebarRect = sidebar?.getBoundingClientRect();

    // Keep the preview attached to the whole subject panel instead of
    // following the cursor. This makes the hover feel stable and leaves the
    // subject cards unobstructed.
    let left = sidebarRect ? sidebarRect.right + 12 : cardRect ? cardRect.right + 12 : 24;
    let top = cardRect ? cardRect.top - 8 : 96;

    if (left + width > window.innerWidth - 12) {
      left = Math.max(12, window.innerWidth - width - 12);
    }
    left = Math.max(12, left);
    top = Math.max(12, Math.min(top, window.innerHeight - height - 12));
    return { top, left };
  }, []);

  const scheduleClose = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => {
      setMode((previous) => (previous === "hover" ? "none" : previous));
    }, 180);
  }, []);

  const bindHandlers = {
    onMouseEnter: () => {
      if (mode === "touch" || !window.matchMedia("(hover: hover)").matches) return;
      if (closeTimer.current) clearTimeout(closeTimer.current);
      if (mode === "hover") return;
      if (openTimer.current) clearTimeout(openTimer.current);
      openTimer.current = setTimeout(() => {
        setPosition(computePosition());
        setMode("hover");
      }, 180);
    },
    onMouseLeave: () => {
      if (openTimer.current) clearTimeout(openTimer.current);
      if (mode === "hover") scheduleClose();
    },
  };

  return {
    cardRef,
    mode,
    position,
    bindHandlers,
    openTouchPreview: () => {
      clearTimers();
      setMode("touch");
    },
    closePreview: () => {
      clearTimers();
      setMode("none");
    },
    popoverHandlers: {
      onMouseEnter: () => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
      },
      onMouseLeave: () => {
        if (mode === "hover") scheduleClose();
      },
    },
  };
}

interface SubjectPreviewProps {
  subject: CatalogSubject;
  groups: CatalogGroup[];
  color: SubjectColor;
  mode: PreviewMode;
  position: Position;
  onClose: () => void;
  popoverHandlers?: {
    onMouseEnter: () => void;
    onMouseLeave: () => void;
  };
}

function PreviewContent({
  subject,
  groups,
  color,
  onClose,
  showClose,
  maxHeight,
}: {
  subject: CatalogSubject;
  groups: CatalogGroup[];
  color: SubjectColor;
  onClose: () => void;
  showClose: boolean;
  maxHeight?: string;
}) {
  const professors = Array.from(new Set(groups.map((group) => group.professor)));
  const summary = summarizeGroups(groups);

  return (
    <div
      className="flex max-h-[70dvh] w-full flex-col overflow-hidden rounded-3xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] text-[var(--kiin-text)] shadow-2xl"
      style={{ maxHeight }}
    >
      <div
        className="flex items-start justify-between gap-3 border-b border-[var(--kiin-border)] px-4 py-3"
        style={{
          background: `linear-gradient(135deg, ${color.strong}2e, transparent 82%)`,
        }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: color.strong }}
            />
            <h3 className="truncate text-sm font-semibold tracking-tight">{subject.name}</h3>
          </div>
          <div className="mt-2">
            <SubjectBadges
              subject={subject}
              modality={summary.modality}
              credits={summary.credits}
            />
          </div>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--kiin-muted)]">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3 w-3" /> {groups.length} {groups.length === 1 ? "grupo" : "grupos"}
            </span>
            <span className="inline-flex items-center gap-1">
              <User className="h-3 w-3" /> {professors.length}{" "}
              {professors.length === 1 ? "profesor" : "profesores"}
            </span>
            {summary.credits > 0 && <span>{summary.credits} créditos</span>}
          </p>
        </div>
        {showClose && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onClose();
            }}
            className="rounded-full p-2 text-[var(--kiin-muted)] transition hover:bg-white/70 hover:text-[var(--kiin-text)] dark:hover:bg-white/10"
            aria-label="Cerrar detalles"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {groups.length === 0 && (
          <p className="rounded-2xl bg-[var(--kiin-surface-2)] px-3 py-6 text-center text-xs text-[var(--kiin-muted)]">
            No hay grupos disponibles para los planes seleccionados.
          </p>
        )}
        {groups.map((group) => (
          <div
            key={group.id}
            className="rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface-2)]/60 p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-[var(--kiin-text)]">
                  {group.professor}
                </p>
                <p className="mt-0.5 text-[10px] text-[var(--kiin-muted)]">
                  {group.modality || "Modalidad no especificada"}
                  {group.location ? ` · ${group.location}` : ""}
                </p>
              </div>
              <span
                className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                style={{ backgroundColor: color.strong }}
              >
                {group.group}
              </span>
            </div>

            {group.slots.length === 0 ? (
              <p className="mt-2 flex items-center gap-1.5 text-[10px] text-[var(--kiin-muted)]">
                <Clock className="h-3 w-3" /> Sin horario presencial / virtual
              </p>
            ) : (
              <div className="mt-2 grid gap-1">
                {group.slots.map((slot, index) => (
                  <div
                    key={`${slot.day}-${slot.start}-${index}`}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--kiin-surface)] px-2.5 py-1.5 text-[10px] ring-1 ring-[var(--kiin-border)]"
                  >
                    <span className="font-semibold text-[var(--kiin-text)]">{slot.day}</span>
                    <span className="inline-flex items-center gap-1 text-[var(--kiin-muted)]">
                      <Clock className="h-2.5 w-2.5" />
                      {slot.start}–{slot.end}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-[var(--kiin-primary-strong)]">
                      <MapPin className="h-2.5 w-2.5" />
                      {slot.room || "S/A"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SubjectPreview({
  subject,
  groups,
  color,
  mode,
  position,
  onClose,
  popoverHandlers,
}: SubjectPreviewProps) {
  if (mode === "none" || typeof document === "undefined") return null;

  if (mode === "touch") {
    return createPortal(
      <div
        className="fixed inset-0 z-[85] flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-6"
        onClick={onClose}
        role="presentation"
      >
        <div
          className="w-full max-w-md sm:max-w-lg"
          onClick={(event) => event.stopPropagation()}
        >
          <PreviewContent
            subject={subject}
            groups={groups}
            color={color}
            onClose={onClose}
            showClose
          />
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      className="fixed z-[85] w-[360px] max-w-[calc(100vw-24px)]"
      style={{ top: position.top, left: position.left }}
      onMouseEnter={popoverHandlers?.onMouseEnter}
      onMouseLeave={popoverHandlers?.onMouseLeave}
      onClick={(event) => event.stopPropagation()}
    >
      <PreviewContent
        subject={subject}
        groups={groups}
        color={color}
        onClose={onClose}
        showClose={false}
        maxHeight={`${Math.max(240, window.innerHeight - position.top - 12)}px`}
      />
    </div>,
    document.body
  );
}
