import { DAYS, type CatalogGroup, type CatalogSlot, type Day } from "@/lib/catalog/types";

export interface ScheduleBlock {
  group: CatalogGroup;
  slot: CatalogSlot;
}

export interface ScheduleLayout {
  startMinutes: number;
  endMinutes: number;
  hourMarks: number[];
  blocksByDay: Record<Day, ScheduleBlock[]>;
  conflictingGroupIds: string[];
}

export interface ExportSummary {
  subjectCount: number;
  totalCredits: number;
  campusDays: number;
  gapMinutes: number;
  hasConflict: boolean;
}

const MIN_START_MINUTES = 7 * 60;
const MIN_END_MINUTES = 19 * 60;

const clampHour = (minutes: number, direction: "down" | "up"): number => {
  const hour = direction === "down" ? Math.floor(minutes / 60) : Math.ceil(minutes / 60);
  return hour * 60;
};

export const buildScheduleLayout = (groups: CatalogGroup[]): ScheduleLayout => {
  let minTime = Number.POSITIVE_INFINITY;
  let maxTime = Number.NEGATIVE_INFINITY;

  const blocksByDay = DAYS.reduce<Record<Day, ScheduleBlock[]>>(
    (acc, day) => {
      acc[day] = [];
      return acc;
    },
    {} as Record<Day, ScheduleBlock[]>
  );

  groups.forEach((group) => {
    group.slots.forEach((slot) => {
      if (!blocksByDay[slot.day]) return;
      blocksByDay[slot.day].push({ group, slot });
      minTime = Math.min(minTime, slot.startMinutes);
      maxTime = Math.max(maxTime, slot.endMinutes);
    });
  });

  if (!Number.isFinite(minTime) || !Number.isFinite(maxTime)) {
    minTime = MIN_START_MINUTES;
    maxTime = MIN_END_MINUTES;
  }

  const startMinutes = Math.min(MIN_START_MINUTES, clampHour(minTime, "down"));
  const endMinutes = Math.max(MIN_END_MINUTES, clampHour(maxTime, "up"));

  const hourMarks: number[] = [];
  for (let minutes = startMinutes; minutes < endMinutes; minutes += 60) {
    hourMarks.push(minutes);
  }

  const conflictingGroupIds = new Set<string>();
  DAYS.forEach((day) => {
    const blocks = blocksByDay[day];
    for (let index = 0; index < blocks.length; index += 1) {
      for (let other = index + 1; other < blocks.length; other += 1) {
        const a = blocks[index].slot;
        const b = blocks[other].slot;
        if (a.startMinutes < b.endMinutes && a.endMinutes > b.startMinutes) {
          conflictingGroupIds.add(blocks[index].group.id);
          conflictingGroupIds.add(blocks[other].group.id);
        }
      }
    }
  });

  return {
    startMinutes,
    endMinutes,
    hourMarks,
    blocksByDay,
    conflictingGroupIds: [...conflictingGroupIds],
  };
};

export const summarizeExport = (groups: CatalogGroup[]): ExportSummary => {
  const subjectIds = new Set<string>();
  const campusDays = new Set<Day>();
  let totalCredits = 0;
  let gapMinutes = 0;

  DAYS.forEach((day) => {
    const intervals = groups
      .flatMap((group) => group.slots.filter((slot) => slot.day === day))
      .map((slot) => ({ start: slot.startMinutes, end: slot.endMinutes }))
      .sort((a, b) => a.start - b.start);

    intervals.forEach((interval, index) => {
      if (index > 0) {
        const gap = interval.start - intervals[index - 1].end;
        if (gap > 0) gapMinutes += gap;
      }
    });
  });

  groups.forEach((group) => {
    subjectIds.add(group.subjectId);
    totalCredits += group.credits;
    group.slots.forEach((slot) => campusDays.add(slot.day));
  });

  return {
    subjectCount: subjectIds.size,
    totalCredits,
    campusDays: campusDays.size,
    gapMinutes,
    hasConflict: buildScheduleLayout(groups).conflictingGroupIds.length > 0,
  };
};

export const formatGap = (minutes: number): string => {
  if (minutes <= 0) return "0h";
  const hours = Math.round((minutes / 60) * 10) / 10;
  return `${hours}h`;
};

export const formatHourMark = (minutes: number): string => {
  const hours = Math.floor(minutes / 60) % 24;
  const mins = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
};

export const groupSlotLabel = (slots: CatalogSlot[]): string => {
  if (slots.length === 0) return "Sin horario presencial";
  return slots
    .map((slot) => `${slot.day.slice(0, 3)} ${slot.start}–${slot.end}${slot.room ? ` · ${slot.room}` : ""}`)
    .join("   ");
};
