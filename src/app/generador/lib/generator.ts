import { DAYS, type CatalogGroup, type CatalogSubject, type Day, type ScheduleCombination } from "@/lib/catalog/types";

export type SortStrategy = "recommended" | "credits" | "fewest-days" | "earliest";

export interface SubjectSelection {
  subject: CatalogSubject;
  pinned: boolean;
  pinnedProfessor: string | null;
}

export interface GenerateOptions {
  subjectCount: number;
  includeConflicts: boolean;
  selectedPes: string[];
  selectedModalities?: string[];
  freeDays?: Day[];
  maxResults?: number;
}

const DAY_INDEX: Record<Day, number> = {
  Lunes: 0,
  Martes: 1,
  Miércoles: 2,
  Jueves: 3,
  Viernes: 4,
  Sábado: 5,
};

interface Interval {
  start: number;
  end: number;
  groupId: string;
}

const overlaps = (a: Interval, b: Interval): boolean => a.start < b.end && a.end > b.start;

const groupHasFreeDay = (group: CatalogGroup, freeDays: Set<Day>): boolean =>
  group.slots.some((slot) => freeDays.has(slot.day));

const groupFits = (group: CatalogGroup, occupancy: Interval[][]): boolean => {
  for (const slot of group.slots) {
    const intervals = occupancy[DAY_INDEX[slot.day]];
    if (!intervals) continue;
    for (const interval of intervals) {
      if (overlaps(interval, { start: slot.startMinutes, end: slot.endMinutes, groupId: group.id })) {
        return false;
      }
    }
  }
  return true;
};

const addToOccupancy = (group: CatalogGroup, occupancy: Interval[][]): void => {
  for (const slot of group.slots) {
    occupancy[DAY_INDEX[slot.day]].push({
      start: slot.startMinutes,
      end: slot.endMinutes,
      groupId: group.id,
    });
  }
};

const removeFromOccupancy = (group: CatalogGroup, occupancy: Interval[][]): void => {
  for (const slot of group.slots) {
    const intervals = occupancy[DAY_INDEX[slot.day]];
    for (let index = intervals.length - 1; index >= 0; index -= 1) {
      if (intervals[index].groupId === group.id) {
        intervals.splice(index, 1);
      }
    }
  }
};

const analyzeCombination = (groups: CatalogGroup[], index: number): ScheduleCombination => {
  const intervalsByDay: Interval[][] = DAYS.map(() => []);
  const conflictingGroupIds = new Set<string>();

  for (const group of groups) {
    for (const slot of group.slots) {
      const intervals = intervalsByDay[DAY_INDEX[slot.day]];
      for (const interval of intervals) {
        if (overlaps(interval, { start: slot.startMinutes, end: slot.endMinutes, groupId: group.id })) {
          conflictingGroupIds.add(group.id);
          conflictingGroupIds.add(interval.groupId);
        }
      }
      intervals.push({ start: slot.startMinutes, end: slot.endMinutes, groupId: group.id });
    }
  }

  let campusDays = 0;
  let gapMinutes = 0;
  let endMinutes = 0;

  for (const intervals of intervalsByDay) {
    if (intervals.length === 0) continue;
    campusDays += 1;
    intervals.sort((a, b) => a.start - b.start);
    endMinutes = Math.max(endMinutes, intervals[intervals.length - 1].end);
    for (let position = 1; position < intervals.length; position += 1) {
      const gap = intervals[position].start - intervals[position - 1].end;
      if (gap > 0) gapMinutes += gap;
    }
  }

  return {
    id: `combo-${index}`,
    groups: [...groups],
    hasConflict: conflictingGroupIds.size > 0,
    conflictingGroupIds: Array.from(conflictingGroupIds),
    totalCredits: groups.reduce((sum, group) => sum + (Number.isFinite(group.credits) ? group.credits : 0), 0),
    subjectCount: groups.length,
    campusDays,
    gapMinutes,
    endMinutes,
  };
};

const getCombinations = <T,>(values: T[], size: number): T[][] => {
  if (size === 0) return [[]];
  if (size > values.length) return [];
  const result: T[][] = [];

  const walk = (start: number, current: T[]) => {
    if (current.length === size) {
      result.push([...current]);
      return;
    }
    const remaining = size - current.length;
    for (let index = start; index <= values.length - remaining; index += 1) {
      current.push(values[index]);
      walk(index + 1, current);
      current.pop();
    }
  };

  walk(0, []);
  return result;
};

const scoreCombination = (combination: ScheduleCombination): number => {
  if (combination.hasConflict) return Number.MAX_SAFE_INTEGER;
  return combination.campusDays * 10000 + combination.gapMinutes * 4 + combination.endMinutes;
};

export function sortCombinations(
  combinations: ScheduleCombination[],
  strategy: SortStrategy
): ScheduleCombination[] {
  const sorted = [...combinations];
  sorted.sort((a, b) => {
    if (a.hasConflict !== b.hasConflict) return a.hasConflict ? 1 : -1;

    switch (strategy) {
      case "credits":
        return b.totalCredits - a.totalCredits || scoreCombination(a) - scoreCombination(b);
      case "fewest-days":
        return a.campusDays - b.campusDays || scoreCombination(a) - scoreCombination(b);
      case "earliest":
        return a.endMinutes - b.endMinutes || scoreCombination(a) - scoreCombination(b);
      case "recommended":
      default:
        return scoreCombination(a) - scoreCombination(b) || b.totalCredits - a.totalCredits;
    }
  });
  return sorted;
}

export function generateSchedules(
  selections: SubjectSelection[],
  options: GenerateOptions
): ScheduleCombination[] {
  if (selections.length === 0) return [];

  const selectedPes = new Set(options.selectedPes);
  const selectedModalities = new Set(options.selectedModalities ?? []);
  const freeDays = new Set(options.freeDays ?? []);
  const maxResults = options.maxResults ?? 12000;

  const prepared = selections.map((selection) => {
    const normalizedType = selection.subject.type.toLowerCase();
    const isFlexibleType =
      normalizedType.includes("optativa") || normalizedType.includes("libre");
    const planGroups = selection.subject.groups.filter(
      (group) =>
        (selectedPes.size === 0 || group.pes.some((pe) => selectedPes.has(pe))) &&
        (selectedModalities.size === 0 ||
          isFlexibleType ||
          selectedModalities.has(group.modality))
    );

    // A pin can become stale after switching plans. Fall back to the available
    // groups instead of silently returning zero combinations.
    const professorGroups = selection.pinnedProfessor
      ? planGroups.filter((group) => group.professor === selection.pinnedProfessor)
      : planGroups;
    const candidateGroups = professorGroups.length > 0 ? professorGroups : planGroups;

    const groups = candidateGroups.filter((group) => !groupHasFreeDay(group, freeDays));
    return {
      ...selection,
      groups: groups.sort((a, b) => a.professor.localeCompare(b.professor, "es")),
    };
  });

  const pinned = prepared.filter((selection) => selection.pinned);
  const unpinned = prepared.filter((selection) => !selection.pinned && selection.groups.length > 0);
  const requestedCount = Math.max(1, Math.min(options.subjectCount || prepared.length, prepared.length));

  if (pinned.length > requestedCount) return [];
  if (pinned.some((selection) => selection.groups.length === 0)) return [];
  if (pinned.length + unpinned.length < requestedCount) return [];

  const subsets = getCombinations(unpinned, requestedCount - pinned.length).map((subset) => [
    ...pinned,
    ...subset,
  ]);

  const results: ScheduleCombination[] = [];
  const seen = new Set<string>();
  const conflictResults: ScheduleCombination[] = [];
  const maxNodes = 250_000;
  let visitedNodes = 0;
  let counter = 1;

  const pushResult = (groups: CatalogGroup[], hasConflict: boolean) => {
    const key = groups
      .map((group) => group.id)
      .sort()
      .join("|");
    if (seen.has(key)) return;
    seen.add(key);
    const combination = analyzeCombination(groups, counter++);
    if (hasConflict) {
      conflictResults.push(combination);
    } else {
      results.push(combination);
    }
  };

  for (const subset of subsets) {
    if (results.length >= maxResults) break;

    const ordered = [...subset].sort((a, b) => a.groups.length - b.groups.length);
    const occupancy: Interval[][] = DAYS.map(() => []);
    let aborted = false;

    const walk = (position: number, chosen: CatalogGroup[]) => {
      visitedNodes += 1;
      if (aborted || results.length >= maxResults || visitedNodes > maxNodes) {
        aborted = true;
        return;
      }
      if (position === ordered.length) {
        pushResult(chosen, false);
        return;
      }

      for (const group of ordered[position].groups) {
        if (!groupFits(group, occupancy)) continue;
        addToOccupancy(group, occupancy);
        chosen.push(group);
        walk(position + 1, chosen);
        chosen.pop();
        removeFromOccupancy(group, occupancy);
        if (aborted) return;
      }
    };

    walk(0, []);
  }

  if (options.includeConflicts && results.length < maxResults) {
    const conflictBudget = Math.max(500, Math.min(4000, maxResults - results.length));
    visitedNodes = 0;

    for (const subset of subsets) {
      if (conflictResults.length >= conflictBudget || visitedNodes > maxNodes) break;

      const ordered = [...subset].sort((a, b) => a.groups.length - b.groups.length);
      const chosen: CatalogGroup[] = [];

      const walk = (position: number) => {
        visitedNodes += 1;
        if (conflictResults.length >= conflictBudget || visitedNodes > maxNodes) return;
        if (position === ordered.length) {
          const conflictingGroupIds = new Set<string>();
          for (let first = 0; first < chosen.length; first += 1) {
            for (let second = first + 1; second < chosen.length; second += 1) {
              for (const slotA of chosen[first].slots) {
                for (const slotB of chosen[second].slots) {
                  if (
                    slotA.day === slotB.day &&
                    slotA.startMinutes < slotB.endMinutes &&
                    slotA.endMinutes > slotB.startMinutes
                  ) {
                    conflictingGroupIds.add(chosen[first].id);
                    conflictingGroupIds.add(chosen[second].id);
                  }
                }
              }
            }
          }
          if (conflictingGroupIds.size > 0) pushResult(chosen, true);
          return;
        }

        for (const group of ordered[position].groups) {
          chosen.push(group);
          walk(position + 1);
          chosen.pop();
          if (conflictResults.length >= conflictBudget) return;
        }
      };

      walk(0);
    }
  }

  return sortCombinations([...results, ...conflictResults], "recommended");
}

export function findMaxFeasibleSubjectCount(
  selections: SubjectSelection[],
  options: Omit<GenerateOptions, "subjectCount" | "maxResults">
): number {
  if (selections.length === 0) return 0;

  const pinnedCount = selections.filter((selection) => selection.pinned).length;
  const minCount = Math.max(1, pinnedCount);

  for (let count = selections.length; count >= minCount; count -= 1) {
    const sample = generateSchedules(selections, {
      ...options,
      subjectCount: count,
      maxResults: 1,
    });
    if (sample.length > 0) {
      return count;
    }
  }

  return 0;
}
