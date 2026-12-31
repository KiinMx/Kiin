"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Catalog,
  CatalogGroup,
  CatalogSubject,
  Day,
  ScheduleCombination,
  SelectedSubjectState,
} from "@/lib/catalog/types";
import { DAYS } from "@/lib/catalog/types";
import { loadOfferVersion } from "../lib/offerClient";
import type { CourseRow, SubjectRow } from "@/lib/offers/types";
import { normalizeCatalogPes, normalizeProfessorKey } from "@/lib/offers/ids";
import {
  findMaxFeasibleSubjectCount,
  generateSchedules,
  sortCombinations,
  type SortStrategy,
} from "../lib/generator";
import {
  buildWorkspaceConfig,
  clearWorkspaceFromStorage,
  clearWorkspaceFromUrl,
  readWorkspaceCodeFromUrl,
  readWorkspaceFromStorage,
  saveWorkspaceToStorage,
  writeWorkspaceCodeToUrl,
  writeWorkspaceToUrl,
  type WorkspaceConfig,
} from "../lib/urlState";
import { createSharedWorkspaceCode, resolveWorkspaceFromCode } from "../lib/shortLinks";

const seenOfferVersionKey = (faculty: string, period: string): string =>
  `kiin-offer-seen-version::${faculty}::${period}`;

export interface OfferUpdateNotice {
  previousVersionId: string;
  currentVersionId: string;
}

export interface ToastMessage {
  id: number;
  message: string;
  tone: "success" | "info" | "warning";
}

interface SharedPreviewState {
  shared: WorkspaceConfig;
  local: WorkspaceConfig | null;
}

const sameConfig = (a: WorkspaceConfig, b: WorkspaceConfig): boolean =>
  JSON.stringify(a) === JSON.stringify(b);

const unique = <T,>(values: T[]): T[] => Array.from(new Set(values));

export interface UseWorkspaceOptions {
  facultyId?: string;
  periodCode?: string;
}

function buildCatalogFromIdbRows(input: {
  faculty: string;
  periodLabel: string;
  versionId: string;
  pes: string[];
  subjects: SubjectRow[];
  courses: CourseRow[];
}): Catalog {
  const coursesBySubject = new Map<string, CatalogGroup[]>();
  for (const row of input.courses) {
    const mapped: CatalogGroup = {
      id: row.courseId,
      subjectId: row.subjectId,
      subjectName: row.subjectName,
      group: row.group,
      professor: row.professor,
      professorKey: row.professorKey,
      credits: row.credits,
      type: row.type,
      modality: row.modality,
      location: row.location,
      weeklyHours: row.weeklyHours,
      semesters: row.semesters,
      pes: row.programs,
      slots: row.sessions,
    };
    const list = coursesBySubject.get(row.subjectId) ?? [];
    list.push(mapped);
    coursesBySubject.set(row.subjectId, list);
  }

  const subjects: CatalogSubject[] = input.subjects.map((sub) => ({
    id: sub.subjectId,
    name: sub.name,
    searchText: sub.searchText,
    type: sub.type,
    modality: sub.modality,
    credits: sub.credits,
    semesters: sub.semesters,
    pes: sub.programs,
    professors: sub.professors,
    groups: coursesBySubject.get(sub.subjectId) ?? [],
  }));

  const professors = new Set<string>();
  subjects.forEach((s) => s.professors.forEach((p) => professors.add(p)));
  const pes = normalizeCatalogPes([
    ...input.pes,
    ...input.courses.flatMap((course) => course.programs),
  ]);

  return {
    version: input.versionId,
    periodLabel: input.periodLabel,
    filename: `${input.faculty}-${input.versionId}`,
    generatedAt: new Date().toISOString(),
    pes,
    subjects,
    stats: {
      subjects: subjects.length,
      groups: input.courses.length,
      professors: professors.size,
    },
  };
}

export function useWorkspace(options: UseWorkspaceOptions = {}) {
  const facultyId = options.facultyId ?? "fmat";
  const periodCode = options.periodCode ?? "2027-1";

  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [activeVersionId, setActiveVersionId] = useState<string | null>(null);
  const [currentVersionId, setCurrentVersionId] = useState<string | null>(null);
  const [offerUpdateNotice, setOfferUpdateNotice] = useState<OfferUpdateNotice | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedPes, setSelectedPesState] = useState<string[]>([]);
  const [selectedSubjects, setSelectedSubjects] = useState<SelectedSubjectState[]>([]);
  const [subjectCount, setSubjectCountState] = useState(1);
  const [autoSubjectCount, setAutoSubjectCount] = useState(true);
  const [includeConflicts, setIncludeConflicts] = useState(false);
  const [freeDays, setFreeDays] = useState<Day[]>([]);
  const [sortStrategy, setSortStrategy] = useState<SortStrategy>("recommended");

  const [search, setSearch] = useState("");
  const [selectedModalities, setSelectedModalities] = useState<string[]>([]);

  const [currentIndex, setCurrentIndex] = useState(0);

  const [hasSavedConfig, setHasSavedConfig] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [sharedPreview, setSharedPreview] = useState<SharedPreviewState | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedRef = useRef(false);

  const dismissOfferUpdateNotice = useCallback(() => {
    if (typeof window !== "undefined" && currentVersionId) {
      try {
        localStorage.setItem(
          seenOfferVersionKey(facultyId, periodCode),
          currentVersionId
        );
      } catch {
        // Ignorar si localStorage no está disponible.
      }
    }
    setOfferUpdateNotice(null);
  }, [facultyId, periodCode, currentVersionId]);

  const showToast = useCallback((message: string, tone: ToastMessage["tone"] = "info") => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, tone });
    toastTimer.current = setTimeout(() => setToast(null), 3400);
  }, []);

  const load = useCallback(
    async (forceRefresh = false, targetVersionId?: string | null) => {
      setIsLoading(true);
      setError(null);
      try {
        const loaded = await loadOfferVersion({
          faculty: facultyId,
          period: periodCode,
          versionId: targetVersionId,
          forceRefresh,
        });
        setActiveVersionId(loaded.meta.versionId);
        setCurrentVersionId(loaded.manifest.current);
        if (typeof window !== "undefined" && loaded.manifest.current) {
          try {
            const key = seenOfferVersionKey(facultyId, periodCode);
            const previousSeen = localStorage.getItem(key);
            if (!previousSeen) {
              localStorage.setItem(key, loaded.manifest.current);
              setOfferUpdateNotice(null);
            } else if (previousSeen !== loaded.manifest.current) {
              setOfferUpdateNotice({
                previousVersionId: previousSeen,
                currentVersionId: loaded.manifest.current,
              });
            } else {
              setOfferUpdateNotice(null);
            }
          } catch {
            // Ignorar si localStorage no está disponible.
          }
        }
        setCatalog(
          buildCatalogFromIdbRows({
            faculty: facultyId,
            periodLabel: loaded.meta.periodLabel,
            versionId: loaded.meta.versionId,
            pes: loaded.meta.pes,
            subjects: loaded.subjects,
            courses: loaded.courses,
          })
        );
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "No fue posible cargar el catálogo de horarios."
        );
      } finally {
        setIsLoading(false);
      }
    },
    [facultyId, periodCode]
  );

  useEffect(() => {
    void load();
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [load]);

  const subjectMap = useMemo(() => {
    const map = new Map<string, CatalogSubject>();
    catalog?.subjects.forEach((subject) => map.set(subject.id, subject));
    return map;
  }, [catalog]);

  const applyConfig = useCallback(
    (config: WorkspaceConfig) => {
      if (!catalog) return;

      const validPes = config.pes.filter((pe) => catalog.pes.includes(pe));
      const validSubjects = config.subjects
        .map((id) => subjectMap.get(id))
        .filter((subject): subject is CatalogSubject => subject !== undefined);

      const pinned = new Set(config.pinned);
      const restored: SelectedSubjectState[] = validSubjects.map((subject) => {
        const rawPinnedProfessor = config.pinnedProfessors[subject.id] ?? null;
        const normalizedPinnedKey = rawPinnedProfessor
          ? normalizeProfessorKey(rawPinnedProfessor)
          : null;
        const matchedGroup = normalizedPinnedKey
          ? subject.groups.find(
              (group) =>
                (group.professor === rawPinnedProfessor ||
                  group.professorKey === normalizedPinnedKey) &&
                (validPes.length === 0 || group.pes.some((pe) => validPes.includes(pe)))
            )
          : undefined;

        return {
          subjectId: subject.id,
          pinned: pinned.has(subject.id),
          pinnedProfessor: matchedGroup ? matchedGroup.professor : null,
        };
      });

      setSelectedPesState(validPes);
      setSelectedSubjects(restored);
      setSubjectCountState(Math.max(1, Math.min(config.k || restored.length || 1, restored.length || 1)));
      setAutoSubjectCount(config.k === restored.length || !config.k);
      setIncludeConflicts(config.conflicts);
      setFreeDays(config.freeDays.filter((day) => DAYS.includes(day)));
      setSortStrategy(config.sort ?? "recommended");
      setCurrentIndex(0);
    },
    [catalog, subjectMap]
  );

  // Restore once, when the catalog is ready.
  useEffect(() => {
    if (!catalog || initializedRef.current) return;
    initializedRef.current = true;

    const initialize = async () => {
      const code = readWorkspaceCodeFromUrl();
      let urlConfig: WorkspaceConfig | null = null;

      if (code) {
        try {
          urlConfig = await resolveWorkspaceFromCode(code);
          if (!urlConfig) {
            showToast("El enlace compartido no existe o ya no está disponible.", "warning");
          }
        } catch {
          showToast("No pudimos abrir el enlace compartido. Inténtalo de nuevo.", "warning");
        }
      }

      const stored = readWorkspaceFromStorage(facultyId);
      setHasSavedConfig(Boolean(stored));
      setLastSavedAt(stored?.timestamp ?? null);

      const localConfig = stored?.config ?? null;
      const target = urlConfig ?? localConfig;

      if (urlConfig && localConfig && !sameConfig(urlConfig, localConfig)) {
        setSharedPreview({ shared: urlConfig, local: localConfig });
      }

      if (target) applyConfig(target);
      setIsInitialized(true);
    };

    void initialize();
  }, [catalog, applyConfig, showToast, facultyId]);

  const currentConfig = useMemo(
    () =>
      buildWorkspaceConfig({
        selectedPes,
        selectedSubjectIds: selectedSubjects.map((subject) => subject.subjectId),
        pinnedSubjectIds: selectedSubjects.filter((subject) => subject.pinned).map((subject) => subject.subjectId),
        pinnedProfessors: selectedSubjects.reduce<Record<string, string | null>>((acc, subject) => {
          acc[subject.subjectId] = subject.pinnedProfessor
            ? normalizeProfessorKey(subject.pinnedProfessor)
            : null;
          return acc;
        }, {}),
        subjectCount,
        includeConflicts,
        freeDays,
        sort: sortStrategy,
        faculty: facultyId,
        period: periodCode,
        offerVersion: activeVersionId ?? undefined,
      }),
    [
      selectedPes,
      selectedSubjects,
      subjectCount,
      includeConflicts,
      freeDays,
      sortStrategy,
      facultyId,
      periodCode,
      activeVersionId,
    ]
  );

  // Debounced autosave. Shared previews are intentionally read-only until the
  // visitor decides to save or restore their own workspace.
  useEffect(() => {
    if (!isInitialized || sharedPreview || !currentConfig.pes.length) return;
    const timer = setTimeout(() => {
      const timestamp = saveWorkspaceToStorage(currentConfig, facultyId);
      if (timestamp) {
        setHasSavedConfig(true);
        setLastSavedAt(timestamp);
      }
    }, 550);
    return () => clearTimeout(timer);
  }, [currentConfig, isInitialized, sharedPreview, facultyId]);

  const baseSubjects = useMemo(() => {
    if (!catalog || selectedPes.length === 0) return [];
    return catalog.subjects.filter((subject) =>
      subject.pes.some((pe) => selectedPes.includes(pe))
    );
  }, [catalog, selectedPes]);

  const availableSubjects = useMemo(() => {
    const query = search
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

    return baseSubjects.filter((subject) => {
      if (query && !subject.searchText.includes(query)) return false;
      return true;
    });
  }, [baseSubjects, search]);

  const groupsForSubject = useCallback(
    (subject: CatalogSubject): CatalogGroup[] => {
      if (selectedPes.length === 0) return subject.groups;
      return subject.groups.filter((group) => group.pes.some((pe) => selectedPes.includes(pe)));
    },
    [selectedPes]
  );

  const visibleGroupsForSubject = useCallback(
    (subject: CatalogSubject): CatalogGroup[] => {
      const groups = groupsForSubject(subject);
      if (selectedModalities.length === 0) return groups;
      return groups.filter((group) => selectedModalities.includes(group.modality));
    },
    [groupsForSubject, selectedModalities]
  );

  const selections = useMemo(
    () =>
      selectedSubjects
        .map((selection) => {
          const subject = subjectMap.get(selection.subjectId);
          if (!subject) return null;
          return {
            subject,
            pinned: selection.pinned,
            pinnedProfessor: selection.pinnedProfessor,
          };
        })
        .filter((selection): selection is NonNullable<typeof selection> => selection !== null),
    [selectedSubjects, subjectMap]
  );

  const pinnedCount = selections.filter((selection) => selection.pinned).length;
  const minSubjectCount = Math.max(1, pinnedCount);

  const maxFeasibleSubjectCount = useMemo(() => {
    if (!catalog || selections.length === 0) return 0;
    return findMaxFeasibleSubjectCount(selections, {
      includeConflicts,
      selectedPes,
      selectedModalities,
      freeDays,
    });
  }, [catalog, selections, includeConflicts, selectedPes, selectedModalities, freeDays]);

  const maxSubjectCount =
    selections.length === 0
      ? 1
      : Math.max(
          minSubjectCount,
          maxFeasibleSubjectCount > 0 ? maxFeasibleSubjectCount : minSubjectCount
        );

  const effectiveSubjectCount =
    selections.length === 0
      ? 1
      : autoSubjectCount
        ? maxSubjectCount
        : Math.max(minSubjectCount, Math.min(subjectCount, maxSubjectCount));

  // Keep the stored "materias por horario" synced to the maximum feasible count.
  useEffect(() => {
    setSubjectCountState((previous) =>
      previous === effectiveSubjectCount ? previous : effectiveSubjectCount
    );
  }, [effectiveSubjectCount]);

  const combinations = useMemo(() => {
    if (!catalog || selections.length === 0) return [];
    const generated = generateSchedules(selections, {
      subjectCount: effectiveSubjectCount,
      includeConflicts,
      selectedPes,
      selectedModalities,
      freeDays,
      maxResults: 12000,
    });
    return sortCombinations(generated, sortStrategy);
  }, [
    catalog,
    selections,
    effectiveSubjectCount,
    includeConflicts,
    selectedPes,
    selectedModalities,
    freeDays,
    sortStrategy,
  ]);

  useEffect(() => {
    setCurrentIndex((index) => Math.min(index, Math.max(0, combinations.length - 1)));
  }, [combinations.length]);

  const activeCombination: ScheduleCombination | null =
    combinations.length > 0 ? combinations[Math.min(currentIndex, combinations.length - 1)] : null;

  const setSelectedPes = useCallback((pes: string[]) => {
    setSelectedPesState(pes);
    setSelectedModalities([]);
    setCurrentIndex(0);
  }, []);

  const toggleSubject = useCallback(
    (subject: CatalogSubject) => {
      setSelectedSubjects((previous) => {
        const exists = previous.some((selection) => selection.subjectId === subject.id);
        if (exists) {
          return previous.filter((selection) => selection.subjectId !== subject.id);
        }
        return [...previous, { subjectId: subject.id, pinned: false, pinnedProfessor: null }];
      });
      setAutoSubjectCount(true);
      setCurrentIndex(0);
    },
    []
  );

  const removeSubject = useCallback((subjectId: string) => {
    setSelectedSubjects((previous) => previous.filter((selection) => selection.subjectId !== subjectId));
    setAutoSubjectCount(true);
    setCurrentIndex(0);
  }, []);

  const togglePinSubject = useCallback((subjectId: string) => {
    setSelectedSubjects((previous) =>
      previous.map((selection) =>
        selection.subjectId === subjectId
          ? { ...selection, pinned: !selection.pinned }
          : selection
      )
    );
  }, []);

  const togglePinProfessor = useCallback((subjectId: string, professor: string) => {
    setSelectedSubjects((previous) =>
      previous.map((selection) => {
        if (selection.subjectId !== subjectId) return selection;
        return {
          ...selection,
          pinnedProfessor: selection.pinnedProfessor === professor ? null : professor,
        };
      })
    );
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedSubjects([]);
    setAutoSubjectCount(true);
    setCurrentIndex(0);
  }, []);

  const setSubjectCount = useCallback(
    (value: number) => {
      setAutoSubjectCount(value >= maxSubjectCount);
      setSubjectCountState(value);
    },
    [maxSubjectCount]
  );

  const toggleFreeDay = useCallback((day: Day) => {
    setFreeDays((previous) =>
      previous.includes(day) ? previous.filter((candidate) => candidate !== day) : [...previous, day]
    );
    setCurrentIndex(0);
  }, []);

  const toggleModality = useCallback((modality: string) => {
    setSelectedModalities((previous) =>
      previous.includes(modality)
        ? previous.filter((candidate) => candidate !== modality)
        : [...previous, modality]
    );
  }, []);

  const share = useCallback(async () => {
    if (currentConfig.subjects.length === 0) {
      showToast("Selecciona al menos una materia antes de compartir.", "warning");
      return false;
    }

    try {
      const code = await createSharedWorkspaceCode(currentConfig);
      const url = writeWorkspaceCodeToUrl(code);
      await navigator.clipboard.writeText(url);
      showToast(`Enlace corto copiado: …?c=${code}`, "success");
      return true;
    } catch (error) {
      console.error("No se pudo crear el enlace corto:", error);

      try {
        const url = writeWorkspaceToUrl(currentConfig);
        await navigator.clipboard.writeText(url);
        showToast(
          "No pudimos crear el enlace corto. Copiamos un enlace largo como respaldo.",
          "warning"
        );
        return true;
      } catch {
        showToast(
          "No pudimos crear ni copiar el enlace. Revisa tu conexión e inténtalo de nuevo.",
          "warning"
        );
        return false;
      }
    }
  }, [currentConfig, showToast]);

  const saveSharedAsMine = useCallback(() => {
    const timestamp = saveWorkspaceToStorage(currentConfig, facultyId);
    if (timestamp) {
      setHasSavedConfig(true);
      setLastSavedAt(timestamp);
    }
    setSharedPreview(null);
    clearWorkspaceFromUrl();
    showToast("Horario guardado en este navegador.", "success");
  }, [currentConfig, showToast, facultyId]);

  const restoreLocal = useCallback(() => {
    if (sharedPreview?.local) applyConfig(sharedPreview.local);
    setSharedPreview(null);
    clearWorkspaceFromUrl();
    showToast("Recuperamos tu horario guardado.", "info");
  }, [applyConfig, sharedPreview, showToast]);

  const mergeShared = useCallback(() => {
    if (!sharedPreview?.local) return;
    const mergedPes = unique([...selectedPes, ...sharedPreview.local.pes]);
    const mergedSubjects = unique([
      ...selectedSubjects.map((selection) => selection.subjectId),
      ...sharedPreview.local.subjects,
    ]);
    const mergedPinned = unique([
      ...selectedSubjects.filter((selection) => selection.pinned).map((selection) => selection.subjectId),
      ...sharedPreview.local.pinned,
    ]);
    applyConfig({
      ...currentConfig,
      pes: mergedPes,
      subjects: mergedSubjects,
      pinned: mergedPinned,
      pinnedProfessors: {
        ...sharedPreview.local.pinnedProfessors,
        ...currentConfig.pinnedProfessors,
      },
      k: mergedSubjects.length,
    });
    setSharedPreview(null);
    clearWorkspaceFromUrl();
    showToast("Materias combinadas con tu selección.", "success");
  }, [applyConfig, currentConfig, selectedPes, selectedSubjects, sharedPreview, showToast]);

  const resetWorkspace = useCallback(() => {
    clearWorkspaceFromStorage(facultyId);
    clearWorkspaceFromUrl();
    setSelectedPesState([]);
    setSelectedSubjects([]);
    setSubjectCountState(1);
    setAutoSubjectCount(true);
    setIncludeConflicts(false);
    setFreeDays([]);
    setSortStrategy("recommended");
    setSearch("");
    setSelectedModalities([]);
    setCurrentIndex(0);
    setHasSavedConfig(false);
    setLastSavedAt(null);
    setSharedPreview(null);
    showToast("Configuración reiniciada.", "info");
  }, [showToast, facultyId]);

  const isHistoricalVersion = Boolean(
    activeVersionId && currentVersionId && activeVersionId !== currentVersionId
  );

  const migrateToCurrent = useCallback(async () => {
    if (!currentVersionId) return;
    const prevIds = selectedSubjects.map((s) => s.subjectId);
    await load(true, currentVersionId);
    showToast(
      `Migrado a la versión actual (${currentVersionId}). Revisa tus ${prevIds.length} materia(s) seleccionadas.`,
      "info"
    );
  }, [currentVersionId, selectedSubjects, load, showToast]);

  const next = useCallback(() => {
    setCurrentIndex((index) => Math.min(combinations.length - 1, index + 1));
  }, [combinations.length]);

  const previous = useCallback(() => {
    setCurrentIndex((index) => Math.max(0, index - 1));
  }, []);

  return {
    catalog,
    facultyId,
    periodCode,
    activeVersionId,
    currentVersionId,
    offerUpdateNotice,
    dismissOfferUpdateNotice,
    isHistoricalVersion,
    migrateToCurrent,
    isLoading,
    error,
    reload: () => load(true),
    selectedPes,
    setSelectedPes,
    selectedSubjects,
    selectedSubjectMap: subjectMap,
    selections,
    toggleSubject,
    removeSubject,
    togglePinSubject,
    togglePinProfessor,
    clearSelection,
    pinnedCount,
    subjectCount: effectiveSubjectCount,
    setSubjectCount,
    minSubjectCount,
    maxSubjectCount,
    includeConflicts,
    setIncludeConflicts,
    freeDays,
    toggleFreeDay,
    sortStrategy,
    setSortStrategy,
    search,
    setSearch,
    selectedModalities,
    toggleModality,
    availableSubjects,
    groupsForSubject,
    visibleGroupsForSubject,
    combinations,
    activeCombination,
    currentIndex,
    setCurrentIndex,
    next,
    previous,
    share,
    hasSavedConfig,
    lastSavedAt,
    sharedPreview,
    saveSharedAsMine,
    restoreLocal,
    mergeShared,
    resetWorkspace,
    showToast,
    toast,
    currentConfig,
  };
}
