import {
  buildCourseId,
  buildOfferKey,
  normalizeCatalogPes,
  normalizeProfessorKey,
  normalizeSubjectId,
  parseTimeToMinutes,
  stripAccents,
} from "@/lib/offers/ids";
import type {
  CommonOffer,
  CourseRow,
  OfferMetaRow,
  SessionRow,
  SubjectRow,
} from "@/lib/offers/types";

const DB_NAME = "kiin-offers-v1";
const DB_VERSION = 1;

const STORE_OFFERS = "offers";
const STORE_SUBJECTS = "subjects";
const STORE_COURSES = "courses";

// Fallback en memoria cuando IndexedDB no existe (SSR, modo privado estricto o tests sin IDB).
const memoryOffers = new Map<string, OfferMetaRow>();
const memorySubjects = new Map<string, SubjectRow[]>();
const memoryCourses = new Map<string, CourseRow[]>();

export function clearMemoryOfferCache(): void {
  memoryOffers.clear();
  memorySubjects.clear();
  memoryCourses.clear();
}

export interface NormalizedOfferBundle {
  meta: OfferMetaRow;
  subjects: SubjectRow[];
  courses: CourseRow[];
}

export function normalizeOfferForIdb(
  offer: CommonOffer,
  info: { versionId: string; checksum: string; url: string }
): NormalizedOfferBundle {
  const offerKey = buildOfferKey(offer.faculty, offer.period.code, info.versionId);

  const courses: CourseRow[] = [];
  const subjectMap = new Map<string, SubjectRow>();

  for (const course of offer.courses) {
    const subjectId = normalizeSubjectId(course.subject);
    const professorKey = normalizeProfessorKey(course.professor);
    const sessions: SessionRow[] = course.sessions.map((session) => ({
      ...session,
      startMinutes: parseTimeToMinutes(session.start),
      endMinutes: parseTimeToMinutes(session.end),
    }));

    const courseId = buildCourseId({
      subjectId,
      programs: course.programs,
      group: course.group,
      professorKey,
      sessions: course.sessions,
    });

    courses.push({
      offerKey,
      courseId,
      subjectId,
      subjectName: course.subject,
      group: course.group,
      professor: course.professor,
      professorKey,
      credits: course.credits,
      type: course.type,
      modality: course.modality,
      location: course.location,
      weeklyHours: course.weeklyHours,
      semesters: [...course.semesters],
      programs: [...course.programs],
      sessions,
    });

    const existing = subjectMap.get(subjectId);
    if (!existing) {
      subjectMap.set(subjectId, {
        offerKey,
        subjectId,
        name: course.subject,
        searchText: stripAccents(course.subject).toLowerCase(),
        type: course.type,
        modality: course.modality,
        credits: course.credits,
        semesters: [...course.semesters],
        programs: [...course.programs],
        professors: [course.professor],
      });
    } else {
      existing.semesters = Array.from(
        new Set([...existing.semesters, ...course.semesters])
      ).sort((a, b) => a - b);
      existing.programs = Array.from(
        new Set([...existing.programs, ...course.programs])
      ).sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
      if (!existing.professors.includes(course.professor)) {
        existing.professors.push(course.professor);
      }
      existing.credits = Math.max(existing.credits, course.credits);
      if (!existing.type) existing.type = course.type;
    }
  }

  const subjects = Array.from(subjectMap.values())
    .map((subject) => {
      subject.professors.sort((a, b) => a.localeCompare(b, "es"));
      const modalities = Array.from(
        new Set(
          courses
            .filter((course) => course.subjectId === subject.subjectId)
            .map((course) => course.modality.trim())
            .filter(Boolean)
        )
      );
      subject.modality =
        modalities.length === 0 ? "" : modalities.length === 1 ? modalities[0] : "Mixta";
      return subject;
    })
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  const meta: OfferMetaRow = {
    faculty: offer.faculty,
    period: offer.period.code,
    versionId: info.versionId,
    offerKey,
    periodLabel: offer.period.label,
    checksum: info.checksum,
    pes: normalizeCatalogPes([
      ...offer.pes,
      ...offer.courses.flatMap((course) => course.programs),
    ]),
    url: info.url,
    cachedAt: new Date().toISOString(),
  };

  return { meta, subjects, courses };
}

function hasIndexedDb(): boolean {
  return typeof indexedDB !== "undefined" && indexedDB !== null;
}

function openOfferDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_OFFERS)) {
        const offersStore = db.createObjectStore(STORE_OFFERS, {
          keyPath: ["faculty", "period", "versionId"],
        });
        offersStore.createIndex("byFacultyPeriod", ["faculty", "period"], {
          unique: false,
        });
      }
      if (!db.objectStoreNames.contains(STORE_SUBJECTS)) {
        const subjectsStore = db.createObjectStore(STORE_SUBJECTS, {
          keyPath: ["offerKey", "subjectId"],
        });
        subjectsStore.createIndex("byOffer", "offerKey", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_COURSES)) {
        const coursesStore = db.createObjectStore(STORE_COURSES, {
          keyPath: ["offerKey", "courseId"],
        });
        coursesStore.createIndex("offerSubject", ["offerKey", "subjectId"], {
          unique: false,
        });
        coursesStore.createIndex("byOffer", "offerKey", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("No se pudo abrir IndexedDB."));
  });
}

function reqPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function cacheFillOffer(
  offer: CommonOffer,
  info: { versionId: string; checksum: string; url: string; keepVersions?: string[] }
): Promise<NormalizedOfferBundle> {
  const bundle = normalizeOfferForIdb(offer, info);
  const keepSet = new Set([info.versionId, ...(info.keepVersions ?? [])]);

  if (!hasIndexedDb()) {
    // Evicción en memoria por (faculty, period)
    for (const [key, meta] of Array.from(memoryOffers.entries())) {
      if (
        meta.faculty === bundle.meta.faculty &&
        meta.period === bundle.meta.period &&
        !keepSet.has(meta.versionId)
      ) {
        memoryOffers.delete(key);
        memorySubjects.delete(meta.offerKey);
        memoryCourses.delete(meta.offerKey);
      }
    }
    memoryOffers.set(bundle.meta.offerKey, bundle.meta);
    memorySubjects.set(bundle.meta.offerKey, bundle.subjects);
    memoryCourses.set(bundle.meta.offerKey, bundle.courses);
    return bundle;
  }

  const db = await openOfferDb();
  try {
    const tx = db.transaction([STORE_OFFERS, STORE_SUBJECTS, STORE_COURSES], "readwrite");
    const offersStore = tx.objectStore(STORE_OFFERS);
    const subjectsStore = tx.objectStore(STORE_SUBJECTS);
    const coursesStore = tx.objectStore(STORE_COURSES);

    // Evictar versiones antiguas del mismo (faculty, period).
    const existingMetas = (await reqPromise(
      offersStore
        .index("byFacultyPeriod")
        .getAll(IDBKeyRange.only([bundle.meta.faculty, bundle.meta.period]))
    )) as OfferMetaRow[];

    for (const oldMeta of existingMetas) {
      if (keepSet.has(oldMeta.versionId)) continue;
      offersStore.delete([oldMeta.faculty, oldMeta.period, oldMeta.versionId]);
      subjectsStore.delete(IDBKeyRange.bound([oldMeta.offerKey, ""], [oldMeta.offerKey, "\uffff"]));
      coursesStore.delete(IDBKeyRange.bound([oldMeta.offerKey, ""], [oldMeta.offerKey, "\uffff"]));
    }

    offersStore.put(bundle.meta);
    for (const subject of bundle.subjects) {
      subjectsStore.put(subject);
    }
    for (const course of bundle.courses) {
      coursesStore.put(course);
    }

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Error en transacción IndexedDB."));
      tx.onabort = () => reject(tx.error ?? new Error("Transacción IndexedDB abortada."));
    });
  } finally {
    db.close();
  }

  return bundle;
}

export async function getOfferMeta(
  faculty: string,
  period: string,
  versionId: string
): Promise<OfferMetaRow | null> {
  const offerKey = buildOfferKey(faculty, period, versionId);
  if (!hasIndexedDb()) {
    return memoryOffers.get(offerKey) ?? null;
  }
  const db = await openOfferDb();
  try {
    const result = await reqPromise(
      db.transaction(STORE_OFFERS, "readonly").objectStore(STORE_OFFERS).get([faculty, period, versionId])
    );
    return (result as OfferMetaRow | undefined) ?? null;
  } finally {
    db.close();
  }
}

export async function getSubjectsByOffer(offerKey: string): Promise<SubjectRow[]> {
  if (!hasIndexedDb()) {
    return memorySubjects.get(offerKey) ?? [];
  }
  const db = await openOfferDb();
  try {
    const rows = await reqPromise(
      db
        .transaction(STORE_SUBJECTS, "readonly")
        .objectStore(STORE_SUBJECTS)
        .index("byOffer")
        .getAll(IDBKeyRange.only(offerKey))
    );
    return (rows as SubjectRow[]) ?? [];
  } finally {
    db.close();
  }
}

export async function getCoursesBySubject(
  offerKey: string,
  subjectId: string
): Promise<CourseRow[]> {
  if (!hasIndexedDb()) {
    return (memoryCourses.get(offerKey) ?? []).filter(
      (course) => course.subjectId === subjectId
    );
  }
  const db = await openOfferDb();
  try {
    const rows = await reqPromise(
      db
        .transaction(STORE_COURSES, "readonly")
        .objectStore(STORE_COURSES)
        .index("offerSubject")
        .getAll(IDBKeyRange.only([offerKey, subjectId]))
    );
    return (rows as CourseRow[]) ?? [];
  } finally {
    db.close();
  }
}

export async function getAllCoursesByOffer(offerKey: string): Promise<CourseRow[]> {
  if (!hasIndexedDb()) {
    return memoryCourses.get(offerKey) ?? [];
  }
  const db = await openOfferDb();
  try {
    const rows = await reqPromise(
      db
        .transaction(STORE_COURSES, "readonly")
        .objectStore(STORE_COURSES)
        .index("byOffer")
        .getAll(IDBKeyRange.only(offerKey))
    );
    return (rows as CourseRow[]) ?? [];
  } finally {
    db.close();
  }
}
