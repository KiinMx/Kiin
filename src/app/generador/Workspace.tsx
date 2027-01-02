"use client";

import { HelpCircle, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import WelcomeModal from "@/app/components/WelcomeModal";
import { useWorkspace } from "./hooks/useWorkspace";
import { getCatalogDateLabel } from "./lib/catalogDate";
import { getSubjectColor } from "./lib/colors";
import { EmptySchedule } from "./components/EmptySchedule";
import { ExportMenu } from "./components/ExportMenu";
import { OfferUpdateBanner } from "./components/OfferUpdateBanner";
import { MobileNav } from "./components/MobileNav";
import { MobileSummarySheet, type MobileSummaryMode } from "./components/MobileSummarySheet";
import { Modal } from "./components/Modal";
import { ScheduleGrid } from "./components/ScheduleGrid";
import { SharedPreviewBanner } from "./components/SharedPreviewBanner";
import { Sidebar } from "./components/Sidebar";
import { SummaryPanel } from "./components/SummaryPanel";
import { Toast } from "./components/Toast";
import { Toolbar } from "./components/Toolbar";
import { VersionBadge } from "./components/VersionBadge";
import { TOUR_SEEN_KEY, useGuidedTour } from "./hooks/useGuidedTour";

export interface WorkspaceProps {
  facultyId?: string;
  periodCode?: string;
}

export default function Workspace({ facultyId, periodCode }: WorkspaceProps = {}) {
  const workspace = useWorkspace({ facultyId, periodCode });
  const { startTour } = useGuidedTour();
  const [leftOpen, setLeftOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [mobileSummaryMode, setMobileSummaryMode] = useState<MobileSummaryMode>("peek");
  const [resetOpen, setResetOpen] = useState(false);
  const [welcomeSeen, setWelcomeSeen] = useState(false);

  const {
    catalog,
    activeVersionId,
    currentVersionId,
    offerUpdateNotice,
    dismissOfferUpdateNotice,
    isHistoricalVersion,
    migrateToCurrent,
    isLoading,
    error,
    reload,
    selectedPes,
    selectedSubjects,
    selectedSubjectMap,
    combinations,
    activeCombination,
    currentIndex,
    next,
    previous,
    subjectCount,
    setSubjectCount,
    minSubjectCount,
    maxSubjectCount,
    includeConflicts,
    setIncludeConflicts,
    freeDays,
    toggleFreeDay,
    sortStrategy,
    setSortStrategy,
    share,
    showToast,
    toast,
    sharedPreview,
    saveSharedAsMine,
    restoreLocal,
    mergeShared,
    resetWorkspace,
  } = workspace;

  const periodLabel = catalog?.periodLabel ?? "";
  const catalogDateLabel = useMemo(() => getCatalogDateLabel(catalog), [catalog]);

  const colorBySubject = useMemo(() => {
    const map: Record<string, ReturnType<typeof getSubjectColor>> = {};
    selectedSubjects.forEach((selection, index) => {
      map[selection.subjectId] = getSubjectColor(index);
    });
    return map;
  }, [selectedSubjects]);

  useEffect(() => {
    document.body.style.overflow =
      leftOpen || summaryOpen || mobileSummaryMode === "expanded" ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [leftOpen, mobileSummaryMode, summaryOpen]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setWelcomeSeen(Boolean(localStorage.getItem("generador-welcome-seen")));
  }, []);

  // The tour is a first-run experience. It waits for the welcome disclaimer,
  // the catalog, and a stable layout before taking over the screen.
  useEffect(() => {
    if (!welcomeSeen || isLoading || error || !catalog) return;
    if (localStorage.getItem(TOUR_SEEN_KEY)) return;
    // Shared links should open straight into their saved schedule.
    if (new URLSearchParams(window.location.search).get("c")) return;
    const timer = setTimeout(() => startTour(), 450);
    return () => clearTimeout(timer);
  }, [welcomeSeen, isLoading, error, catalog, startTour]);

  const openSubjects = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileSummaryMode((current) => (current === "expanded" ? "peek" : current));
      setLeftOpen(true);
    } else {
      const panel = document.getElementById("kiin-subjects-panel");
      if (panel) {
        panel.classList.add("ring-2", "ring-[var(--kiin-primary)]", "ring-offset-2");
        setTimeout(() => {
          panel.classList.remove("ring-2", "ring-[var(--kiin-primary)]", "ring-offset-2");
        }, 1400);
      }
    }
  };

  const showSchedule = () => {
    setLeftOpen(false);
    setSummaryOpen(false);
    setMobileSummaryMode((current) => (current === "expanded" ? "peek" : current));
  };

  const virtualGroups = activeCombination?.groups.filter((group) => group.slots.length === 0) ?? [];

  const contentBottomPadding =
    mobileSummaryMode === "peek"
      ? "pb-[calc(18rem+env(safe-area-inset-bottom))]"
      : mobileSummaryMode === "expanded"
        ? "pb-8"
        : "pb-24";

  const renderContent = () => {
    if (isLoading) return <EmptySchedule variant="loading" onOpenSubjects={openSubjects} />;
    if (error) {
      return (
        <EmptySchedule
          variant="error"
          onOpenSubjects={openSubjects}
          error={error}
          onRetry={() => void reload()}
        />
      );
    }
    if (selectedPes.length === 0) {
      return <EmptySchedule variant="no-pes" onOpenSubjects={openSubjects} />;
    }
    if (selectedSubjects.length === 0) {
      return <EmptySchedule variant="no-subjects" onOpenSubjects={openSubjects} />;
    }
    if (combinations.length === 0) {
      return (
        <EmptySchedule
          variant="no-combinations"
          onOpenSubjects={openSubjects}
          onAllowConflicts={
            includeConflicts ? undefined : () => {
              setIncludeConflicts(true);
              showToast("Mostrando también las combinaciones con choques.", "info");
            }
          }
          onClearFreeDays={
            freeDays.length > 0
              ? () => {
                  freeDays.forEach((day) => toggleFreeDay(day));
                  showToast("Quitamos los días libres para ampliar las opciones.", "info");
                }
              : undefined
          }
        />
      );
    }

    return (
      <div className="space-y-3">
        <ScheduleGrid combination={activeCombination} colorBySubject={colorBySubject} />
        {virtualGroups.length > 0 && (
          <p className="rounded-2xl bg-[var(--kiin-surface-2)] px-3 py-2 text-[10px] text-[var(--kiin-muted)]">
            {virtualGroups.length}{" "}
            {virtualGroups.length === 1
              ? "materia no tiene horario presencial"
              : "materias no tienen horario presencial"}{" "}
            (virtuales o autogestivas). Aparecen en el resumen y en las exportaciones.
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-3 py-2 text-[10px] text-[var(--kiin-muted)]">
          <span>
            Combinación <strong className="text-[var(--kiin-text)]">{currentIndex + 1}</strong> de{" "}
            <strong className="text-[var(--kiin-text)]">{combinations.length}</strong> · orden{" "}
            <strong className="text-[var(--kiin-text)]">
              {sortStrategy === "recommended"
                ? "recomendado"
                : sortStrategy === "credits"
                  ? "más créditos"
                  : sortStrategy === "fewest-days"
                    ? "menos días"
                    : "termina antes"}
            </strong>
          </span>
          <span>Los cambios se guardan automáticamente en este navegador.</span>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden bg-[var(--kiin-bg)] text-[var(--kiin-text)]">
      <WelcomeModal onClose={() => setWelcomeSeen(true)} />
      <aside
        id="kiin-subjects-panel"
        data-tour="desktop-sidebar"
        className="hidden h-full w-[350px] shrink-0 border-r border-[var(--kiin-border)] transition-shadow lg:block"
      >
        <Sidebar workspace={workspace} />
      </aside>

      <main className="flex min-w-0 flex-1 flex-col">
        {sharedPreview && (
          <SharedPreviewBanner
            onSave={saveSharedAsMine}
            onRestore={restoreLocal}
            onMerge={mergeShared}
            hasLocal={Boolean(sharedPreview.local)}
          />
        )}

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div
            className={`mx-auto w-full max-w-5xl px-4 pt-4 sm:px-6 sm:pt-6 lg:pb-8 ${contentBottomPadding}`}
          >
            {offerUpdateNotice && (
              <OfferUpdateBanner
                currentVersionId={offerUpdateNotice.currentVersionId}
                previousVersionId={offerUpdateNotice.previousVersionId}
                onDismiss={dismissOfferUpdateNotice}
              />
            )}

            {isHistoricalVersion && activeVersionId && (
              <VersionBadge
                activeVersionId={activeVersionId}
                currentVersionId={currentVersionId}
                onMigrateToCurrent={() => void migrateToCurrent()}
              />
            )}

            <Toolbar
              periodLabel={periodLabel}
              catalogDateLabel={catalogDateLabel}
              selectedCount={selectedSubjects.length}
              subjectCount={subjectCount}
              minSubjectCount={minSubjectCount}
              maxSubjectCount={maxSubjectCount}
              onSubjectCountChange={setSubjectCount}
              includeConflicts={includeConflicts}
              onToggleConflicts={() => setIncludeConflicts(!includeConflicts)}
              freeDays={freeDays}
              onToggleFreeDay={toggleFreeDay}
              sort={sortStrategy}
              onSortChange={setSortStrategy}
              combinations={combinations.length}
              currentIndex={currentIndex}
              onPrevious={previous}
              onNext={next}
              combination={activeCombination}
              onShare={() => void share()}
              onOpenSubjects={openSubjects}
              onOpenSummary={() => setSummaryOpen(true)}
              actions={
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={startTour}
                    data-tour="tour-button"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-3 py-2 text-[11px] font-semibold text-[var(--kiin-text)] transition hover:border-[var(--kiin-primary-border)] hover:bg-[var(--kiin-primary-soft)] hover:text-[var(--kiin-primary-strong)]"
                    title="Cómo funciona Kiin"
                    aria-label="Ver tutorial de Kiin"
                  >
                    <HelpCircle className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Cómo funciona Kiin</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setResetOpen(true)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--kiin-border)] bg-[var(--kiin-surface)] text-[var(--kiin-muted)] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                    title="Reiniciar configuración"
                    aria-label="Reiniciar configuración"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                  <ExportMenu
                    groups={activeCombination?.groups ?? []}
                    periodLabel={periodLabel}
                    catalogDateLabel={catalogDateLabel}
                    colorBySubject={colorBySubject}
                    onNotify={showToast}
                  />
                </div>
              }
            />

            <div className="mt-4" data-tour="schedule">
              {renderContent()}
            </div>

            <p className="mt-5 text-center text-[10px] text-[var(--kiin-subtle)]">
              Kiin no es un sistema oficial de inscripción. Verifica siempre tu horario con la
              facultad. Hecho de estudiantes para estudiantes.
            </p>
          </div>
        </div>
      </main>

      <aside
        data-tour="summary"
        className="hidden h-full w-[340px] shrink-0 border-l border-[var(--kiin-border)] xl:block"
      >
        <SummaryPanel
          combination={activeCombination}
          selectedSubjectMap={selectedSubjectMap}
          colorBySubject={colorBySubject}
          periodLabel={periodLabel}
          catalogDateLabel={catalogDateLabel}
          onNotify={showToast}
        />
      </aside>

      {/* Mobile subject drawer */}
      <div
        className={`fixed inset-0 z-[55] bg-black/45 backdrop-blur-sm transition-opacity duration-300 lg:hidden ${
          leftOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={() => setLeftOpen(false)}
        aria-hidden="true"
      />
      <div
        aria-hidden={!leftOpen}
        data-tour="mobile-sidebar"
        data-open={leftOpen ? "true" : "false"}
        className={`fixed inset-y-0 left-0 z-[60] w-full max-w-sm transform border-r border-[var(--kiin-border)] bg-[var(--kiin-surface)] shadow-2xl transition-transform duration-300 ease-out lg:hidden ${
          leftOpen ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <Sidebar workspace={workspace} onClose={() => setLeftOpen(false)} />
      </div>

      {/* Tablet summary drawer */}
      <div
        className={`fixed inset-0 z-[55] hidden bg-black/45 backdrop-blur-sm transition-opacity duration-300 lg:block xl:hidden ${
          summaryOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={() => setSummaryOpen(false)}
        aria-hidden="true"
      />
      <div
        aria-hidden={!summaryOpen}
        className={`fixed inset-y-0 right-0 z-[60] hidden w-full max-w-sm transform border-l border-[var(--kiin-border)] bg-[var(--kiin-surface)] shadow-2xl transition-transform duration-300 ease-out lg:block xl:hidden ${
          summaryOpen ? "visible translate-x-0" : "invisible translate-x-full"
        }`}
      >
        <SummaryPanel
          combination={activeCombination}
          selectedSubjectMap={selectedSubjectMap}
          colorBySubject={colorBySubject}
          periodLabel={periodLabel}
          catalogDateLabel={catalogDateLabel}
          onNotify={showToast}
          onClose={() => setSummaryOpen(false)}
        />
      </div>

      <MobileSummarySheet
        mode={mobileSummaryMode}
        onModeChange={setMobileSummaryMode}
        hidden={leftOpen}
      >
        <SummaryPanel
          combination={activeCombination}
          selectedSubjectMap={selectedSubjectMap}
          colorBySubject={colorBySubject}
          periodLabel={periodLabel}
          catalogDateLabel={catalogDateLabel}
          onNotify={showToast}
          onClose={() => setMobileSummaryMode("minimized")}
        />
      </MobileSummarySheet>

      <MobileNav
        active={leftOpen ? "subjects" : "schedule"}
        onOpenSubjects={openSubjects}
        onShowSchedule={showSchedule}
        subjectCount={selectedSubjects.length}
      />

      <Toast toast={toast} />

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="¿Reiniciar tu configuración?"
        subtitle="Se borrarán las materias, los pines y la configuración guardada en este navegador."
        width="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setResetOpen(false)}
              className="rounded-full border border-[var(--kiin-border)] px-4 py-2 text-xs font-semibold text-[var(--kiin-text)] transition hover:bg-[var(--kiin-surface-2)]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                resetWorkspace();
                setResetOpen(false);
              }}
              className="rounded-full bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-700"
            >
              Sí, reiniciar
            </button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-[var(--kiin-muted)]">
          Esta acción te devuelve al inicio. No afecta a enlaces compartidos que ya hayas enviado.
        </p>
      </Modal>
    </div>
  );
}
