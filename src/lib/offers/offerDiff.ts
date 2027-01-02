import { buildCourseId, normalizeProfessorKey, normalizeSubjectId } from "./ids";
import type { CommonOffer, Course } from "./types";

export interface OfferFieldChange {
  courseKey: string;
  subject: string;
  group: string;
  field: string;
  oldValue: string;
  newValue: string;
}

export interface OfferDiff {
  added: number;
  removed: number;
  modified: number;
  changes: OfferFieldChange[];
}

const courseMatchKey = (course: Course): string => {
  const subjectId = normalizeSubjectId(course.subject);
  const professorKey = normalizeProfessorKey(course.professor);
  return `${subjectId}::${course.programs.join("-")}::${course.group}::${professorKey}`;
};

const serializeSessions = (course: Course): string =>
  course.sessions
    .map((session) => `${session.day} ${session.start}-${session.end} (${session.room})`)
    .sort()
    .join("; ");

export function computeOfferDiff(
  parentOffer: Pick<CommonOffer, "courses">,
  nextOffer: Pick<CommonOffer, "courses">
): OfferDiff {
  const parentExact = new Map<string, Course>();
  const nextExact = new Map<string, Course>();

  parentOffer.courses.forEach((course) => {
    const id = buildCourseId({
      subjectId: normalizeSubjectId(course.subject),
      programs: course.programs,
      group: course.group,
      professorKey: normalizeProfessorKey(course.professor),
      sessions: course.sessions,
    });
    parentExact.set(id, course);
  });

  nextOffer.courses.forEach((course) => {
    const id = buildCourseId({
      subjectId: normalizeSubjectId(course.subject),
      programs: course.programs,
      group: course.group,
      professorKey: normalizeProfessorKey(course.professor),
      sessions: course.sessions,
    });
    nextExact.set(id, course);
  });

  const parentByKey = new Map<string, Course>();
  const nextByKey = new Map<string, Course>();

  parentExact.forEach((course, id) => {
    if (!nextExact.has(id)) {
      parentByKey.set(courseMatchKey(course), course);
    }
  });

  nextExact.forEach((course, id) => {
    if (!parentExact.has(id)) {
      nextByKey.set(courseMatchKey(course), course);
    }
  });

  const changes: OfferFieldChange[] = [];
  let added = 0;
  let removed = 0;
  let modified = 0;

  nextByKey.forEach((nextCourse, key) => {
    const prevCourse = parentByKey.get(key);
    if (!prevCourse) {
      added += 1;
      changes.push({
        courseKey: key,
        subject: nextCourse.subject,
        group: nextCourse.group,
        field: "_row",
        oldValue: "",
        newValue: `${nextCourse.subject} (${nextCourse.group}) - ${nextCourse.professor}`,
      });
      return;
    }

    const comparisons: Array<[string, string, string]> = [
      ["type", prevCourse.type, nextCourse.type],
      ["modality", prevCourse.modality, nextCourse.modality],
      ["location", prevCourse.location, nextCourse.location],
      ["credits", String(prevCourse.credits), String(nextCourse.credits)],
      ["weeklyHours", String(prevCourse.weeklyHours), String(nextCourse.weeklyHours)],
      ["semesters", prevCourse.semesters.join(", "), nextCourse.semesters.join(", ")],
      ["sessions", serializeSessions(prevCourse), serializeSessions(nextCourse)],
    ];

    let rowModified = false;
    for (const [field, oldValue, newValue] of comparisons) {
      if (oldValue !== newValue) {
        rowModified = true;
        changes.push({
          courseKey: key,
          subject: nextCourse.subject,
          group: nextCourse.group,
          field,
          oldValue,
          newValue,
        });
      }
    }
    if (rowModified) modified += 1;
  });

  parentByKey.forEach((prevCourse, key) => {
    if (!nextByKey.has(key)) {
      removed += 1;
      changes.push({
        courseKey: key,
        subject: prevCourse.subject,
        group: prevCourse.group,
        field: "_row",
        oldValue: `${prevCourse.subject} (${prevCourse.group}) - ${prevCourse.professor}`,
        newValue: "",
      });
    }
  });

  return { added, removed, modified, changes };
}
