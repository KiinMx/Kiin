import { offerToCanonicalCsv } from "@/lib/offers/csvCodec";
import type { Course } from "@/lib/offers/types";
import { applyDaySessionUpdate, isMultiSessionDay } from "@/app/admin/hooks/useOfferSheet";

const sampleCourses: Course[] = [
  {
    subject: "Álgebra",
    group: "A",
    professor: "Juan Pérez",
    type: "Obligatoria",
    programs: ["LIS"],
    semesters: [1],
    credits: 8,
    modality: "Presencial",
    weeklyHours: 4,
    location: "Aula",
    sessions: [
      { day: "Lunes", start: "09:00", end: "11:00", room: "H-1" },
      { day: "Miércoles", start: "09:00", end: "11:00", room: "H-1" },
      { day: "Miércoles", start: "12:00", end: "14:00", room: "H-2" },
    ],
  },
];

describe("admin/hooks/useOfferSheet helpers", () => {
  it("detects multi-session day cells and blocks inline overwrite on them", () => {
    expect(isMultiSessionDay(sampleCourses[0], "Lunes")).toBe(false);
    expect(isMultiSessionDay(sampleCourses[0], "Miércoles")).toBe(true);

    const updated = applyDaySessionUpdate(sampleCourses, 0, "Miércoles", "15:00-17:00", "H-3");
    const wedSessions = updated[0].sessions.filter((s) => s.day === "Miércoles");
    expect(wedSessions).toHaveLength(2);
  });

  it("updates single-session day and serializes derived canonical CSV with single Profesor column", () => {
    const updated = applyDaySessionUpdate(sampleCourses, 0, "Lunes", "10:00-12:00", "H-5");
    const monday = updated[0].sessions.find((s) => s.day === "Lunes");
    expect(monday).toEqual({ day: "Lunes", start: "10:00", end: "12:00", room: "H-5" });

    const csv = offerToCanonicalCsv({ courses: updated });
    expect(csv).toContain("Profesor");
    expect(csv).toContain("10:00-12:00");
    expect(csv).toContain("H-5");
  });
});
