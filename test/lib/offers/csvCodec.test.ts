import { offerToCanonicalCsv, parseCsvRfc4180 } from "@/lib/offers/csvCodec";
import type { CommonOffer } from "@/lib/offers/types";

describe("offers/csvCodec (RFC 4180)", () => {
  it("parses quoted fields, escaped quotes, CRLF and embedded newlines", () => {
    const csv =
      'Tipo,Asignatura,Profesor,Lunes\r\n' +
      'Obligatoria,"Cálculo, Álgebra","Ana ""La Profe"" López","08:00-10:00\n12:00-14:00"\r\n';
    const result = parseCsvRfc4180(csv);
    expect(result.error).toBeUndefined();
    expect(result.rows).toHaveLength(2);
    expect(result.rows[1]).toEqual([
      "Obligatoria",
      "Cálculo, Álgebra",
      'Ana "La Profe" López',
      "08:00-10:00\n12:00-14:00",
    ]);
  });

  it("reports error on unclosed quoted field", () => {
    const csv = 'Asignatura,Profesor\n"Sin cerrar,Juan';
    const result = parseCsvRfc4180(csv);
    expect(result.error).toBeDefined();
  });

  it("serializes CommonOffer with unique Profesor column and Saturday", () => {
    const offer: Pick<CommonOffer, "courses"> = {
      courses: [
        {
          subject: "Taller I",
          group: "A",
          professor: "María Pérez",
          type: "Obligatoria",
          programs: ["ARQ"],
          semesters: [1, 2],
          credits: 6,
          modality: "Regular",
          weeklyHours: 4,
          location: "Aula",
          sessions: [
            { day: "Lunes", start: "07:00", end: "09:00", room: "48 A" },
            { day: "Sábado", start: "09:00", end: "11:00", room: "Taller 2" },
          ],
        },
      ],
    };

    const csv = offerToCanonicalCsv(offer);
    const parsed = parseCsvRfc4180(csv);
    expect(parsed.error).toBeUndefined();
    expect(parsed.rows[0]).toContain("Profesor");
    expect(parsed.rows[0]).toContain("Sábado");
    expect(parsed.rows[0]).toContain("Aula sábado");
    expect(parsed.rows[1][9]).toBe("María Pérez");
    expect(parsed.rows[1][20]).toBe("09:00-11:00");
    expect(parsed.rows[1][21]).toBe("Taller 2");
  });
});
