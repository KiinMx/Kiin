"use client";

import { useMemo, useState } from "react";
import { Edit3, Save, X, Search } from "lucide-react";
import { CANONICAL_DAYS, type CommonOffer } from "@/lib/offers/types";
import { useOfferSheet } from "../hooks/useOfferSheet";

interface OfferSheetProps {
  offer: CommonOffer;
  canEdit: boolean;
  isSaving: boolean;
  onSaveDerivedCsv: (csv: string) => Promise<void>;
}

export function OfferSheet({
  offer,
  canEdit,
  isSaving,
  onSaveDerivedCsv,
}: OfferSheetProps) {
  const [filter, setFilter] = useState("");
  const sheet = useOfferSheet(offer);

  const filteredIndices = useMemo(() => {
    const query = filter.trim().toLowerCase();
    return sheet.courses
      .map((course, index) => ({ course, index }))
      .filter(({ course }) => {
        if (!query) return true;
        return (
          course.subject.toLowerCase().includes(query) ||
          course.professor.toLowerCase().includes(query) ||
          course.group.toLowerCase().includes(query) ||
          course.programs.join(" ").toLowerCase().includes(query)
        );
      })
      .map(({ index }) => index);
  }, [sheet.courses, filter]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--kiin-muted)]" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filtrar por materia, profesor, grupo o PE..."
            className="w-full rounded-lg border border-[var(--kiin-border)] bg-[var(--kiin-bg)] py-1.5 pl-8 pr-3 text-xs text-[var(--kiin-text)] focus:border-[var(--kiin-primary)] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-[var(--kiin-muted)]">
            {filteredIndices.length} / {sheet.courses.length} filas
          </span>
          {canEdit && !sheet.isEditing && (
            <button
              type="button"
              onClick={sheet.startEditing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--kiin-border)] px-3 py-1.5 text-xs font-medium text-[var(--kiin-text)] hover:border-[var(--kiin-primary)]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Editar (derivar nueva versión)
            </button>
          )}
          {sheet.isEditing && (
            <>
              <button
                type="button"
                onClick={sheet.cancelEditing}
                disabled={isSaving}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--kiin-border)] px-3 py-1.5 text-xs text-[var(--kiin-text)] hover:bg-white/5"
              >
                <X className="h-3.5 w-3.5" />
                Cancelar
              </button>
              <button
                type="button"
                disabled={!sheet.isDirty || isSaving}
                onClick={() => void onSaveDerivedCsv(sheet.buildDerivedCsv())}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--kiin-primary)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" />
                {isSaving ? "Guardando..." : "Guardar nueva versión"}
              </button>
            </>
          )}
        </div>
      </div>

      <div className="max-h-[60vh] overflow-auto rounded-xl border border-[var(--kiin-border)]">
        <table className="w-full min-w-[1400px] border-collapse text-left text-[11px]">
          <thead className="sticky top-0 z-10 bg-[var(--kiin-surface)] text-[var(--kiin-muted)]">
            <tr className="border-b border-[var(--kiin-border)]">
              <th className="p-2">Tipo</th>
              <th className="p-2">Asignatura</th>
              <th className="p-2">Grupo</th>
              <th className="p-2">PE</th>
              <th className="p-2">Sem</th>
              <th className="p-2">Hrs</th>
              <th className="p-2">Modalidad</th>
              <th className="p-2">Créd</th>
              <th className="p-2">Lugar</th>
              <th className="p-2">Profesor</th>
              {CANONICAL_DAYS.map((day) => (
                <th key={day} className="p-2">
                  {day} / Aula
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filteredIndices.slice(0, 250).map((idx) => {
              const course = sheet.courses[idx];
              return (
                <tr
                  key={`${idx}-${course.subject}-${course.group}`}
                  className="border-b border-[var(--kiin-border)]/60 hover:bg-white/5"
                >
                  <td className="p-2">{course.type}</td>
                  <td className="p-2 font-medium text-[var(--kiin-text)]">
                    {sheet.isEditing ? (
                      <input
                        className="w-44 rounded border border-[var(--kiin-border)] bg-[var(--kiin-bg)] px-1.5 py-0.5 text-[11px]"
                        value={course.subject}
                        onChange={(e) => sheet.updateField(idx, "subject", e.target.value)}
                      />
                    ) : (
                      course.subject
                    )}
                  </td>
                  <td className="p-2">{course.group}</td>
                  <td className="p-2">{course.programs.join(" - ")}</td>
                  <td className="p-2">{course.semesters.join(", ")}</td>
                  <td className="p-2">{course.weeklyHours}</td>
                  <td className="p-2">{course.modality}</td>
                  <td className="p-2">{course.credits}</td>
                  <td className="p-2">{course.location}</td>
                  <td className="p-2">
                    {sheet.isEditing ? (
                      <input
                        className="w-40 rounded border border-[var(--kiin-border)] bg-[var(--kiin-bg)] px-1.5 py-0.5 text-[11px]"
                        value={course.professor}
                        onChange={(e) => sheet.updateField(idx, "professor", e.target.value)}
                      />
                    ) : (
                      course.professor
                    )}
                  </td>
                  {CANONICAL_DAYS.map((day) => {
                    const daySessions = course.sessions.filter((s) => s.day === day);
                    const multi = sheet.isMultiSessionCell(course, day);
                    if (multi) {
                      return (
                        <td key={day} className="p-2">
                          <span className="inline-block rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                            Multi-sesión ({daySessions.length})
                          </span>
                          <div className="mt-0.5 text-[10px] text-[var(--kiin-muted)]">
                            {daySessions.map((s) => `${s.start}-${s.end}`).join(", ")}
                          </div>
                        </td>
                      );
                    }
                    const single = daySessions[0];
                    const rangeText = single ? `${single.start}-${single.end}` : "";
                    const roomText = single?.room ?? "";
                    return (
                      <td key={day} className="p-2 align-top">
                        {sheet.isEditing ? (
                          <div className="space-y-1">
                            <input
                              className="w-24 rounded border border-[var(--kiin-border)] bg-[var(--kiin-bg)] px-1 py-0.5 font-mono text-[10px]"
                              placeholder="09:00-11:00"
                              value={rangeText}
                              onChange={(e) =>
                                sheet.updateDaySession(idx, day, e.target.value, roomText)
                              }
                            />
                            <input
                              className="w-24 rounded border border-[var(--kiin-border)] bg-[var(--kiin-bg)] px-1 py-0.5 text-[10px]"
                              placeholder="Aula"
                              value={roomText}
                              onChange={(e) =>
                                sheet.updateDaySession(idx, day, rangeText, e.target.value)
                              }
                            />
                          </div>
                        ) : single ? (
                          <div>
                            <div className="font-mono text-[10px] text-[var(--kiin-text)]">
                              {rangeText}
                            </div>
                            <div className="text-[10px] text-[var(--kiin-muted)]">
                              {roomText}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[var(--kiin-muted)]/40">—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {filteredIndices.length > 250 && (
        <p className="text-[11px] text-[var(--kiin-muted)]">
          Mostrando las primeras 250 filas de {filteredIndices.length}. Usa el filtro para acotar la vista.
        </p>
      )}
    </div>
  );
}
