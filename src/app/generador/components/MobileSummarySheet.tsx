"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export type MobileSummaryMode = "minimized" | "peek" | "expanded";

interface MobileSummarySheetProps {
  mode: MobileSummaryMode;
  onModeChange: (mode: MobileSummaryMode) => void;
  hidden?: boolean;
  children: ReactNode;
}

const MINIMIZED_HEIGHT = 46;
const MOBILE_NAV_OFFSET = "calc(3.75rem + env(safe-area-inset-bottom))";

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

export function MobileSummarySheet({
  mode,
  onModeChange,
  hidden = false,
  children,
}: MobileSummarySheetProps) {
  const [viewportHeight, setViewportHeight] = useState(800);
  const [height, setHeight] = useState(211);
  const [mounted, setMounted] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragState = useRef<{ startY: number; startHeight: number } | null>(null);
  const heightRef = useRef(height);

  heightRef.current = height;

  const expandedHeight = Math.round(Math.min(viewportHeight * 0.82, viewportHeight - 84));
  const peekHeight = Math.round(
    Math.min(Math.max(viewportHeight * 0.25, 190), 260, expandedHeight - 140)
  );
  const targetHeight =
    mode === "minimized"
      ? MINIMIZED_HEIGHT
      : mode === "expanded"
        ? expandedHeight
        : peekHeight;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const updateViewport = () => setViewportHeight(window.innerHeight);
    updateViewport();
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useEffect(() => {
    if (!dragState.current) setHeight(targetHeight);
  }, [targetHeight]);

  const applyMode = useCallback(
    (nextMode: MobileSummaryMode) => {
      onModeChange(nextMode);
      setHeight(
        nextMode === "minimized"
          ? MINIMIZED_HEIGHT
          : nextMode === "expanded"
            ? expandedHeight
            : peekHeight
      );
    },
    [expandedHeight, onModeChange, peekHeight]
  );

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragState.current = { startY: event.clientY, startHeight: heightRef.current };
    setDragging(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragState.current) return;
    const delta = event.clientY - dragState.current.startY;
    const nextHeight = clamp(
      dragState.current.startHeight - delta,
      MINIMIZED_HEIGHT,
      expandedHeight + 24
    );
    heightRef.current = nextHeight;
    setHeight(nextHeight);
  };

  const finishDrag = () => {
    if (!dragState.current) return;
    const { startHeight } = dragState.current;
    dragState.current = null;
    setDragging(false);

    const currentHeight = heightRef.current;
    const delta = currentHeight - startHeight;

    // Tapping the handle toggles between peek and full detail.
    if (Math.abs(delta) <= 6) {
      applyMode(mode === "expanded" ? "peek" : mode === "peek" ? "expanded" : "peek");
      return;
    }

    if (mode === "expanded") {
      if (currentHeight < peekHeight - 70) applyMode("minimized");
      else if (delta < -70) applyMode("peek");
      else applyMode("expanded");
      return;
    }

    if (mode === "peek") {
      if (delta > 70) applyMode("expanded");
      else if (currentHeight < peekHeight - 70) applyMode("minimized");
      else applyMode("peek");
      return;
    }

    applyMode(delta > 40 ? "peek" : "minimized");
  };

  if (!mounted || hidden) return null;

  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[70] lg:hidden">
      <div
        className={`absolute inset-x-0 top-0 ${
          mode === "expanded" ? "pointer-events-auto" : "pointer-events-none"
        }`}
        style={{ bottom: MOBILE_NAV_OFFSET }}
        onClick={() => {
          if (mode === "expanded") applyMode("peek");
        }}
        aria-hidden="true"
      />

      <section
        role="dialog"
        aria-modal={mode === "expanded"}
        aria-label="Resumen del horario"
        data-tour="mobile-summary"
        className={`pointer-events-auto absolute inset-x-0 flex flex-col overflow-hidden rounded-t-3xl border-t border-[var(--kiin-border)] bg-[var(--kiin-surface)] shadow-2xl ${
          dragging
            ? ""
            : "transition-[height] duration-300 ease-out motion-reduce:transition-none"
        }`}
        style={{ bottom: MOBILE_NAV_OFFSET, height }}
      >
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className="flex shrink-0 touch-none cursor-grab select-none flex-col items-center gap-1 pb-1 pt-2.5 active:cursor-grabbing"
          aria-hidden="true"
        >
          <span className="h-1.5 w-10 rounded-full bg-[var(--kiin-border)]" />
          <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--kiin-subtle)]">
            {mode === "expanded" ? "Desliza para bajar" : "Desliza para ver todo"}
          </span>
        </div>
        <div className="min-h-0 flex-1">{children}</div>
      </section>
    </div>,
    document.body
  );
}
