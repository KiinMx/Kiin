"use client";

import { useCallback, useMemo, useState } from "react";
import { offerToCanonicalCsv } from "@/lib/offers/csvCodec";
import { CANONICAL_DAYS, type CanonicalDay, type CommonOffer, type Course, type Session } from "@/lib/offers/types";

export interface UseOfferSheetResult {
  courses: Course[];
  isEditing: boolean;
  isDirty: boolean;
  startEditing: () => void;
  cancelEditing: () => void;
  updateField: <K extends keyof Omit<Course, "sessions">>(
    index: number,
    field: K,
    value: Course[K]
  ) => void;
  updateDaySession: (
    index: number,
    day: CanonicalDay,
    timeRange: string,
    room: string
  ) => void;
  isMultiSessionCell: (course: Course, day: CanonicalDay) => boolean;
  buildDerivedCsv: () => string;
}

const cloneCourses = (courses: Course[]): Course[] =>
  courses.map((course) => ({
    ...course,
    programs: [...course.programs],
    semesters: [...course.semesters],
    sessions: course.sessions.map((session) => ({ ...session })),
  }));

export function isMultiSessionDay(course: Course, day: CanonicalDay): boolean {
  return course.sessions.filter((session) => session.day === day).length > 1;
}

export function applyDaySessionUpdate(
  courses: Course[],
  index: number,
  day: CanonicalDay,
  timeRange: string,
  room: string
): Course[] {
  if (!courses[index] || isMultiSessionDay(courses[index], day)) {
    return courses;
  }

  const next = cloneCourses(courses);
  const course = next[index];
  const remaining = course.sessions.filter((session) => session.day !== day);
  const trimmedRange = timeRange.trim();

  if (!trimmedRange) {
    course.sessions = remaining;
    return next;
  }

  const match = trimmedRange.match(/^(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})$/);
  const nextSession: Session = match
    ? {
        day,
        start: match[1].padStart(5, "0"),
        end: match[2].padStart(5, "0"),
        room: room.trim(),
      }
    : {
        day,
        start: trimmedRange,
        end: "",
        room: room.trim(),
      };

  course.sessions = [...remaining, nextSession].sort(
    (a, b) => CANONICAL_DAYS.indexOf(a.day) - CANONICAL_DAYS.indexOf(b.day)
  );
  return next;
}

export function useOfferSheet(offer: CommonOffer | null): UseOfferSheetResult {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<Course[] | null>(null);

  const originalCourses = useMemo(() => offer?.courses ?? [], [offer]);
  const courses = isEditing && draft ? draft : originalCourses;

  const isDirty = useMemo(() => {
    if (!isEditing || !draft) return false;
    return JSON.stringify(draft) !== JSON.stringify(originalCourses);
  }, [isEditing, draft, originalCourses]);

  const startEditing = useCallback(() => {
    setDraft(cloneCourses(originalCourses));
    setIsEditing(true);
  }, [originalCourses]);

  const cancelEditing = useCallback(() => {
    setDraft(null);
    setIsEditing(false);
  }, []);

  const updateField = useCallback(
    <K extends keyof Omit<Course, "sessions">>(
      index: number,
      field: K,
      value: Course[K]
    ) => {
      setDraft((prev) => {
        if (!prev) return prev;
        const next = cloneCourses(prev);
        if (!next[index]) return prev;
        next[index][field] = value;
        return next;
      });
    },
    []
  );

  const updateDaySession = useCallback(
    (index: number, day: CanonicalDay, timeRange: string, room: string) => {
      setDraft((prev) =>
        prev ? applyDaySessionUpdate(prev, index, day, timeRange, room) : prev
      );
    },
    []
  );

  const buildDerivedCsv = useCallback((): string => {
    return offerToCanonicalCsv({ courses });
  }, [courses]);

  return {
    courses,
    isEditing,
    isDirty,
    startEditing,
    cancelEditing,
    updateField,
    updateDaySession,
    isMultiSessionCell: isMultiSessionDay,
    buildDerivedCsv,
  };
}
