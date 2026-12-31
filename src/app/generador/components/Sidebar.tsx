"use client";

import type { CatalogSubject } from "@/lib/catalog/types";
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  Compass,
  HelpCircle,
  Layers,
  RotateCcw,
  Search,
  SwatchBook,
  X,
} from "lucide-react";
import type { useWorkspace } from "../hooks/useWorkspace";
import { SELECTION_TOUR_SEEN_KEY, useSelectionTour } from "../hooks/useSelectionTour";
import { getSubjectColor, getSubjectColorFromId } from "../lib/colors";
import { summarizeGroups } from "../lib/subjects";
import { PeSelect } from "./PeSelect";
import { SelectionCard } from "./SelectionCard";
import { SubjectCard } from "./SubjectCard";

type Workspace = ReturnType<typeof useWorkspace>;

interface SidebarProps {
  workspace: Workspace;
  onClose?: () => void;
}

const normalizeType = (type: string): string =>
  type
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const isOptativeSubject = (subject: CatalogSubject): boolean =>
  normalizeType(subject.type).includes("optativa");

const isFreeSubject = (subject: CatalogSubject): boolean => {
  const normalized = normalizeType(subject.type);
  return !normalized.includes("optativa") && normalized.includes("libre");
};

const isObligatorySubject = (subject: CatalogSubject): boolean =>
  !isOptativeSubject(subject) && !isFreeSubject(subject);

const uniqueValues = (values: string[]): string[] => Array.from(new Set(values));

const formatSemesterLabel = (semesters: number[]): string => {
  if (semesters.length === 0) return "Sin semestre";
  if (semesters.length === 1) return `Semestre ${semesters[0]}`;
  return `Semestres ${semesters.join(", ")}`;
};

export function Sidebar({ workspace, onClose }: SidebarProps) {
  const [tab, setTab] = useState<"explore" | "selection">("explore");
  const [openSemesters, setOpenSemesters] = useState<Record<string, boolean>>({});

  const {
    catalog,
    isLoading,
    selectedPes,
    setSelectedPes,
    selectedSubjects,
    selectedSubjectMap,
    toggleSubject,
    removeSubject,
    togglePinSubject,
    togglePinProfessor,
    clearSelection,
    search,
    setSearch,
    availableSubjects,
    selectedModalities,
    toggleModality,
    groupsForSubject,
    visibleGroupsForSubject,
  } = workspace;

  const { startSelectionTour } = useSelectionTour();

  const selectedPesKey = selectedPes.join("|");
  useEffect(() => {
    setOpenSemesters({});
  }, [selectedPesKey]);

  // First time the user opens Mi selección with subjects, teach the pins.
  useEffect(() => {
    if (tab !== "selection" || selectedSubjects.length === 0) return;

    try {
      if (localStorage.getItem(SELECTION_TOUR_SEEN_KEY)) return;
    } catch {
      // Storage can be unavailable; the button still opens the tour.
    }

    if (document.querySelector(".driver-popover")) return;

    const timer = setTimeout(() => {
      try {
        if (localStorage.getItem(SELECTION_TOUR_SEEN_KEY)) return;
      } catch {
        // Continue and show the tour.
      }
      startSelectionTour();
    }, 400);

    return () => clearTimeout(timer);
  }, [tab, selectedSubjects.length, startSelectionTour]);

  const selectedIds = useMemo(
    () => new Set(selectedSubjects.map((selection) => selection.subjectId)),
    [selectedSubjects]
  );

  const obligatorySubjects = useMemo(
    () => availableSubjects.filter((subject) => isObligatorySubject(subject)),
    [availableSubjects]
  );

  const optativeSubjects = useMemo(
    () => availableSubjects.filter((subject) => isOptativeSubject(subject)),
    [availableSubjects]
  );

  const freeSubjects = useMemo(
    () => availableSubjects.filter((subject) => isFreeSubject(subject)),
    [availableSubjects]
  );

  const obligatoryModalityOptions = useMemo(
    () =>
      uniqueValues(
        obligatorySubjects.flatMap((subject) =>
          groupsForSubject(subject)
            .map((group) => group.modality.trim())
            .filter(Boolean)
        )
      ).sort((a, b) => a.localeCompare(b, "es")),
    [groupsForSubject, obligatorySubjects]
  );

  const filteredObligatorySubjects = useMemo(
    () =>
      obligatorySubjects.filter(
        (subject) =>
          selectedModalities.length === 0 ||
          groupsForSubject(subject).some((group) =>
            selectedModalities.includes(group.modality)
          )
      ),
    [groupsForSubject, obligatorySubjects, selectedModalities]
  );

  const semesterBuckets = useMemo(() => {
    const buckets = new Map<number, CatalogSubject[]>();
    filteredObligatorySubjects.forEach((subject) => {
      const groups = visibleGroupsForSubject(subject);
      const semesters = Array.from(
        new Set(groups.flatMap((group) => group.semesters))
      ).sort((a, b) => a - b);
      // A subject can appear in two curriculums of the same plan. Listing it
      // once under its earliest semester keeps the browser predictable.
      const semester = semesters[0] ?? 0;
      const bucket = buckets.get(semester) ?? [];
      bucket.push(subject);
      buckets.set(semester, bucket);
    });

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a - b)
      .map(([semester, subjects]) => ({
        semester,
        subjects: subjects.sort((a, b) => a.name.localeCompare(b.name, "es")),
      }));
  }, [filteredObligatorySubjects, visibleGroupsForSubject]);

  const optativeEntries = useMemo(
    () =>
      optativeSubjects
        .map((subject) => {
          const groups = groupsForSubject(subject);
          const semesters = Array.from(
            new Set(groups.flatMap((group) => group.semesters))
          ).sort((a, b) => a - b);
          return { subject, semesters };
        })
        .sort((a, b) => {
          const firstSemester = (a.semesters[0] ?? 99) - (b.semesters[0] ?? 99);
          return firstSemester !== 0
            ? firstSemester
            : a.subject.name.localeCompare(b.subject.name, "es");
        }),
    [groupsForSubject, optativeSubjects]
  );

  const freeEntries = useMemo(
    () =>
      freeSubjects
        .map((subject) => {
          const groups = groupsForSubject(subject);
          const semesters = Array.from(
            new Set(groups.flatMap((group) => group.semesters))
          ).sort((a, b) => a - b);
          return { subject, semesters };
        })
        .sort((a, b) => {
          const firstSemester = (a.semesters[0] ?? 99) - (b.semesters[0] ?? 99);
          return firstSemester !== 0
            ? firstSemester
            : a.subject.name.localeCompare(b.subject.name, "es");
        }),
    [freeSubjects, groupsForSubject]
  );

  const selectedCredits = selectedSubjects.reduce((total, selection) => {
    const subject = selectedSubjectMap.get(selection.subjectId);
    if (!subject) return total;
    const groups = isObligatorySubject(subject)
      ? visibleGroupsForSubject(subject)
      : groupsForSubject(subject);
    return total + summarizeGroups(groups).credits;
  }, 0);

  const invalidSubjects = selectedSubjects
    .map((selection) => ({
      selection,
      subject: selectedSubjectMap.get(selection.subjectId),
    }))
    .filter(({ subject }) => {
      if (!subject) return true;
      const groups = isObligatorySubject(subject)
        ? visibleGroupsForSubject(subject)
        : groupsForSubject(subject);
      return groups.length === 0;
    });

  const selectedBySemester = useMemo(() => {
    const counts = new Map<number, number>();
    selectedSubjects.forEach((selection) => {
      const subject = selectedSubjectMap.get(selection.subjectId);
      if (!subject || !isObligatorySubject(subject)) return;
      const groups = visibleGroupsForSubject(subject);
      const semesters = Array.from(new Set(groups.flatMap((group) => group.semesters))).sort(
        (a, b) => a - b
      );
      const semester = semesters[0] ?? 0;
      counts.set(semester, (counts.get(semester) ?? 0) + 1);
    });
    return counts;
  }, [selectedSubjectMap, selectedSubjects, visibleGroupsForSubject]);

  const toggleSemester = (semester: number) => {
    setOpenSemesters((previous) => ({
      ...previous,
      [String(semester)]: !previous[String(semester)],
    }));
  };

  const firstSemester = semesterBuckets[0]?.semester;

  const selectedObligatoryCount = selectedSubjects.filter((selection) => {
    const subject = selectedSubjectMap.get(selection.subjectId);
    return subject !== undefined && isObligatorySubject(subject);
  }).length;

  const selectedOptativeCount = selectedSubjects.filter((selection) => {
    const subject = selectedSubjectMap.get(selection.subjectId);
    return subject !== undefined && isOptativeSubject(subject);
  }).length;

  const selectedFreeCount = selectedSubjects.filter((selection) => {
    const subject = selectedSubjectMap.get(selection.subjectId);
    return subject !== undefined && isFreeSubject(subject);
  }).length;

  const clearModalityFilters = () => {
    selectedModalities.slice().forEach((modality) => toggleModality(modality));
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--kiin-surface)]">
      <div className="border-b border-[var(--kiin-border)] px-4 pb-0 pt-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="mt-0.5 text-lg font-semibold tracking-tight text-[var(--kiin-text)]">
              Arma tu horario
            </h2>
            <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--kiin-muted)]">
              Elige tus materias y Kiin encuentra las combinaciones posibles.
            </p>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-[var(--kiin-muted)] transition hover:bg-[var(--kiin-surface-2)] hover:text-[var(--kiin-text)] lg:hidden"
              aria-label="Cerrar panel de materias"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 rounded-2xl bg-[var(--kiin-surface-2)] p-1">
          <button
            type="button"
            onClick={() => setTab("explore")}
            data-tour="explore-tab"
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              tab === "explore"
                ? "bg-[var(--kiin-surface)] text-[var(--kiin-primary-strong)] shadow-sm"
                : "text-[var(--kiin-muted)] hover:text-[var(--kiin-text)]"
            }`}
          >
            <SwatchBook className="h-3.5 w-3.5" /> Oferta
          </button>
          <button
            type="button"
            onClick={() => setTab("selection")}
            data-tour="selection-tab"
            className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              tab === "selection"
                ? "bg-[var(--kiin-surface)] text-[var(--kiin-primary-strong)] shadow-sm"
                : "text-[var(--kiin-muted)] hover:text-[var(--kiin-text)]"
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> Mi selección
            {selectedSubjects.length > 0 && (
              <span className="rounded-full bg-[var(--kiin-primary)] px-1.5 py-0.5 text-[9px] font-bold text-white">
                {selectedSubjects.length}
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {tab === "explore" ? (
          <div className="space-y-4">
            <div className="space-y-2" data-tour="plan">
              <label className="text-[11px] font-semibold text-[var(--kiin-muted)]">
                Plan de estudios
              </label>
              <PeSelect
                options={catalog?.pes ?? []}
                selected={selectedPes}
                onChange={setSelectedPes}
              />
            </div>

            {isLoading && (
              <div className="space-y-2" aria-label="Cargando materias">
                {[0, 1, 2, 3].map((index) => (
                  <div
                    key={index}
                    className="h-16 animate-pulse rounded-2xl bg-[var(--kiin-surface-2)]"
                  />
                ))}
              </div>
            )}

            {!isLoading && selectedPes.length === 0 && (
              <div className="rounded-3xl border border-dashed border-[var(--kiin-primary-border)] bg-[var(--kiin-primary-soft)]/40 p-5 text-center">
                <Layers className="mx-auto h-7 w-7 text-[var(--kiin-primary)]" />
                <p className="mt-2 text-xs font-semibold text-[var(--kiin-text)]">
                  Primero elige tu plan
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--kiin-muted)]">
                  Así mostramos solo las materias que sí pertenecen a tu carrera.
                </p>
              </div>
            )}

            {!isLoading && selectedPes.length > 0 && (
              <>
                <div
                  data-tour="search"
                  className="flex h-10 min-w-0 items-center gap-2 rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface-2)] px-3"
                >
                  <Search className="h-3.5 w-3.5 shrink-0 text-[var(--kiin-muted)]" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Buscar materia…"
                    className="h-full min-w-0 flex-1 bg-transparent text-xs text-[var(--kiin-text)] outline-none placeholder:text-[var(--kiin-subtle)]"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="rounded-full p-1 text-[var(--kiin-muted)] hover:text-[var(--kiin-text)]"
                      aria-label="Limpiar búsqueda"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between text-[10px] font-medium text-[var(--kiin-muted)]">
                  <span>
                    {availableSubjects.length} materias · {selectedSubjects.length} seleccionadas
                  </span>
                  {selectedSubjects.length > 0 && (
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="text-[var(--kiin-primary)] hover:underline"
                    >
                      Limpiar
                    </button>
                  )}
                </div>

                {filteredObligatorySubjects.length === 0 &&
                optativeEntries.length === 0 &&
                freeEntries.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface-2)] p-5 text-center text-xs text-[var(--kiin-muted)]">
                    No encontramos materias con esos filtros.
                  </div>
                ) : (
                  <div className="space-y-5">
                    <section data-tour="obligatory">
                      <div className="sticky -top-4 z-20 -mx-4 mb-2 border-b border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-4 pb-2 pt-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--kiin-text)]">
                              Obligatorias
                            </h3>
                            <span className="rounded-full bg-[var(--kiin-surface-2)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--kiin-muted)] ring-1 ring-[var(--kiin-border)]">
                              {filteredObligatorySubjects.length}
                            </span>
                          </div>
                          {selectedObligatoryCount > 0 && (
                            <span className="rounded-full bg-[var(--kiin-primary)] px-2 py-0.5 text-[9px] font-bold text-white">
                              {selectedObligatoryCount} sel.
                            </span>
                          )}
                        </div>

                        {obligatoryModalityOptions.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1">
                            {obligatoryModalityOptions.map((modality) => {
                              const active = selectedModalities.includes(modality);
                              return (
                                <button
                                  key={modality}
                                  type="button"
                                  onClick={() => toggleModality(modality)}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-semibold transition ${
                                    active
                                      ? "border-[var(--kiin-primary)] bg-[var(--kiin-primary)] text-white"
                                      : "border-[var(--kiin-border)] bg-[var(--kiin-surface-2)] text-[var(--kiin-muted)] hover:border-[var(--kiin-primary-border)]"
                                  }`}
                                  aria-pressed={active}
                                >
                                  {active && <Check className="h-2.5 w-2.5" />}
                                  {modality}
                                </button>
                              );
                            })}
                            {selectedModalities.length > 0 && (
                              <button
                                type="button"
                                onClick={clearModalityFilters}
                                className="inline-flex items-center gap-1 px-1 text-[9px] font-semibold text-[var(--kiin-primary)] hover:underline"
                              >
                                <RotateCcw className="h-2.5 w-2.5" /> Limpiar
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {semesterBuckets.length === 0 ? (
                        <div className="rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface-2)] p-4 text-center text-[11px] text-[var(--kiin-muted)]">
                          No hay obligatorias con esta modalidad.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {semesterBuckets.map(({ semester, subjects }) => {
                            const key = String(semester);
                            const open = openSemesters[key] ?? semester === firstSemester;
                            const selectedCount = selectedBySemester.get(semester) ?? 0;

                            return (
                              <div
                                key={key}
                                className="overflow-hidden rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)]"
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleSemester(semester)}
                                  className="flex w-full items-center justify-between gap-2 bg-[var(--kiin-surface-2)]/70 px-3 py-2.5 text-left transition hover:bg-[var(--kiin-surface-2)]"
                                  aria-expanded={open}
                                >
                                  <span className="flex min-w-0 items-center gap-2">
                                    <ChevronDown
                                      className={`h-4 w-4 shrink-0 text-[var(--kiin-muted)] transition ${
                                        open ? "" : "-rotate-90"
                                      }`}
                                    />
                                    <span className="truncate text-xs font-semibold text-[var(--kiin-text)]">
                                      {semester === 0 ? "Sin semestre" : `Semestre ${semester}`}
                                    </span>
                                    <span className="rounded-full bg-[var(--kiin-surface)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--kiin-muted)] ring-1 ring-[var(--kiin-border)]">
                                      {subjects.length}
                                    </span>
                                  </span>
                                  {selectedCount > 0 && (
                                    <span className="rounded-full bg-[var(--kiin-primary)] px-1.5 py-0.5 text-[9px] font-bold text-white">
                                      {selectedCount} sel.
                                    </span>
                                  )}
                                </button>

                                {open && (
                                  <div className="space-y-2 p-2.5">
                                    {subjects.map((subject) => {
                                      const selectedIndex = selectedSubjects.findIndex(
                                        (selection) => selection.subjectId === subject.id
                                      );
                                      return (
                                        <SubjectCard
                                          key={subject.id}
                                          subject={subject}
                                          groups={visibleGroupsForSubject(subject)}
                                          selected={selectedIds.has(subject.id)}
                                          color={
                                            selectedIndex >= 0
                                              ? getSubjectColor(selectedIndex)
                                              : getSubjectColorFromId(subject.id)
                                          }
                                          onToggle={toggleSubject}
                                        />
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {optativeEntries.length > 0 && (
                      <section data-tour="optatives">
                        <div className="sticky -top-4 z-20 -mx-4 mb-2 flex items-center justify-between gap-2 border-b border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-4 pb-2 pt-1">
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--kiin-text)]">
                              Optativas
                            </h3>
                            <span className="rounded-full bg-[var(--kiin-surface-2)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--kiin-muted)] ring-1 ring-[var(--kiin-border)]">
                              {optativeEntries.length}
                            </span>
                          </div>
                          {selectedOptativeCount > 0 && (
                            <span className="rounded-full bg-[var(--kiin-primary)] px-2 py-0.5 text-[9px] font-bold text-white">
                              {selectedOptativeCount} sel.
                            </span>
                          )}
                        </div>

                        <div className="space-y-2">
                          {optativeEntries.map(({ subject, semesters }) => {
                            const selectedIndex = selectedSubjects.findIndex(
                              (selection) => selection.subjectId === subject.id
                            );

                            return (
                              <SubjectCard
                                key={subject.id}
                                subject={subject}
                                groups={groupsForSubject(subject)}
                                selected={selectedIds.has(subject.id)}
                                color={
                                  selectedIndex >= 0
                                    ? getSubjectColor(selectedIndex)
                                    : getSubjectColorFromId(subject.id)
                                }
                                onToggle={toggleSubject}
                                offeringLabel={formatSemesterLabel(semesters)}
                              />
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {freeEntries.length > 0 && (
                      <section data-tour="free-subjects">
                        <div className="sticky -top-4 z-20 -mx-4 mb-2 flex items-center justify-between gap-2 border-b border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-4 pb-2 pt-1">
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--kiin-text)]">
                              Libres
                            </h3>
                            <span className="rounded-full bg-[var(--kiin-surface-2)] px-1.5 py-0.5 text-[9px] font-semibold text-[var(--kiin-muted)] ring-1 ring-[var(--kiin-border)]">
                              {freeEntries.length}
                            </span>
                          </div>
                          {selectedFreeCount > 0 && (
                            <span className="rounded-full bg-[var(--kiin-primary)] px-2 py-0.5 text-[9px] font-bold text-white">
                              {selectedFreeCount} sel.
                            </span>
                          )}
                        </div>

                        <div className="space-y-2">
                          {freeEntries.map(({ subject, semesters }) => {
                            const selectedIndex = selectedSubjects.findIndex(
                              (selection) => selection.subjectId === subject.id
                            );

                            return (
                              <SubjectCard
                                key={subject.id}
                                subject={subject}
                                groups={groupsForSubject(subject)}
                                selected={selectedIds.has(subject.id)}
                                color={
                                  selectedIndex >= 0
                                    ? getSubjectColor(selectedIndex)
                                    : getSubjectColorFromId(subject.id)
                                }
                                onToggle={toggleSubject}
                                offeringLabel={formatSemesterLabel(semesters)}
                              />
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--kiin-subtle)]">
                Tu selección
              </p>
              <button
                type="button"
                onClick={startSelectionTour}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-2.5 py-1 text-[10px] font-semibold text-[var(--kiin-text)] transition hover:border-[var(--kiin-primary-border)] hover:bg-[var(--kiin-primary-soft)] hover:text-[var(--kiin-primary-strong)]"
              >
                <HelpCircle className="h-3 w-3" /> Cómo fijar
              </button>
            </div>

            <div data-tour="selection-summary" className="grid grid-cols-2 gap-2">
              <div className="rounded-2xl bg-[var(--kiin-surface-2)] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--kiin-subtle)]">
                  Materias
                </p>
                <p className="mt-1 text-xl font-bold text-[var(--kiin-text)]">
                  {selectedSubjects.length}
                </p>
              </div>
              <div className="rounded-2xl bg-[var(--kiin-primary-soft)] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--kiin-primary-strong)]">
                  Créditos
                </p>
                <p className="mt-1 text-xl font-bold text-[var(--kiin-primary-strong)]">
                  {selectedCredits}
                </p>
              </div>
            </div>

            {invalidSubjects.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <p className="font-semibold">
                  {invalidSubjects.length}{" "}
                  {invalidSubjects.length === 1
                    ? "materia no tiene grupos"
                    : "materias no tienen grupos"}{" "}
                  para los planes o filtros seleccionados.
                </p>
                <div className="mt-1.5 space-y-1">
                  {invalidSubjects.map(({ selection, subject }) => (
                    <div key={selection.subjectId} className="flex items-center justify-between gap-2">
                      <span className="truncate">{subject?.name ?? selection.subjectId}</span>
                      <button
                        type="button"
                        onClick={() => removeSubject(selection.subjectId)}
                        className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-bold text-amber-800 hover:bg-amber-200 dark:bg-amber-500/20 dark:text-amber-100"
                      >
                        Quitar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedSubjects.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[var(--kiin-border)] p-6 text-center">
                <BookOpen className="mx-auto h-7 w-7 text-[var(--kiin-subtle)]" />
                <p className="mt-2 text-xs font-semibold text-[var(--kiin-text)]">
                  Tu selección está vacía
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--kiin-muted)]">
                  Ve a <strong>Explorar</strong>, elige un plan y toca las materias que quieras
                  cursar.
                </p>
                <button
                  type="button"
                  onClick={() => setTab("explore")}
                  className="mt-3 rounded-full bg-[var(--kiin-primary)] px-4 py-2 text-[11px] font-semibold text-white transition hover:brightness-110"
                >
                  Explorar materias
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {selectedSubjects.map((selection, index) => {
                  const subject = selectedSubjectMap.get(selection.subjectId);
                  if (!subject) return null;
                  const groups = isObligatorySubject(subject)
                    ? visibleGroupsForSubject(subject)
                    : groupsForSubject(subject);
                  return (
                    <SelectionCard
                      key={selection.subjectId}
                      subject={subject}
                      groups={groups}
                      state={selection}
                      color={getSubjectColor(index)}
                      onTogglePin={togglePinSubject}
                      onRemove={removeSubject}
                      onToggleProfessor={togglePinProfessor}
                    />
                  );
                })}
                <button
                  type="button"
                  onClick={clearSelection}
                  className="w-full rounded-2xl border border-[var(--kiin-border)] py-2 text-[11px] font-semibold text-[var(--kiin-muted)] transition hover:border-rose-300 hover:text-rose-600 dark:hover:border-rose-500/30 dark:hover:text-rose-300"
                >
                  Quitar todas las materias
                </button>
              </div>
            )}

            <p className="rounded-2xl bg-[var(--kiin-surface-2)] p-3 text-[10px] leading-relaxed text-[var(--kiin-muted)]">
              <strong className="text-[var(--kiin-text)]">Tip:</strong> fija una materia con el pin
              para que aparezca en todas las combinaciones. También puedes fijar un profesor para
              comparar solo sus grupos.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}


