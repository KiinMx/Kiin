"use client";

import type { CatalogGroup } from "@/lib/catalog/types";
import { getSemesterRange, downloadIcsFile } from "../lib/ics";
import { Download } from "lucide-react";
import { useState } from "react";
import { useSession } from "@supabase/auth-helpers-react";
import { useGoogleAuth } from "@/app/hooks/useGoogleAuth";
import { isDevMode } from "@/utils/supabaseClient";

interface CalendarActionsProps {
  groups: CatalogGroup[];
  periodLabel: string;
  onNotify: (message: string, tone?: "success" | "info" | "warning") => void;
  compact?: boolean;
}

const pad = (value: number) => String(value).padStart(2, "0");

const firstOccurrence = (start: Date, day: string): Date => {
  const weekdays: Record<string, number> = {
    Domingo: 0,
    Lunes: 1,
    Martes: 2,
    Miércoles: 3,
    Jueves: 4,
    Viernes: 5,
    Sábado: 6,
  };
  const result = new Date(start);
  const delta = (weekdays[day] - result.getDay() + 7) % 7;
  result.setDate(result.getDate() + delta);
  return result;
};

const localDateTime = (date: Date, time: string): string => {
  const [hour, minute] = time.split(":").map(Number);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    hour
  )}:${pad(minute)}:00`;
};

export function CalendarActions({ groups, periodLabel, onNotify, compact = false }: CalendarActionsProps) {
  const [syncing, setSyncing] = useState(false);
  const session = useSession() as
    | {
        provider_token?: string;
        user?: { provider_token?: string; identities?: { access_token?: string }[] };
      }
    | null;
  const { signInWithGoogle } = useGoogleAuth();
  const range = getSemesterRange(periodLabel);
  const disabled = groups.length === 0 || syncing;

  const handleIcs = () => {
    if (groups.length === 0) {
      onNotify("Selecciona al menos una materia para exportar.", "warning");
      return;
    }
    downloadIcsFile(groups, range, periodLabel);
    onNotify("Archivo .ics descargado. Puedes importarlo en Google Calendar, Outlook o Apple Calendar.", "success");
  };

  const handleGoogle = async () => {
    if (groups.length === 0) {
      onNotify("Selecciona al menos una materia para exportar.", "warning");
      return;
    }
    if (isDevMode) {
      onNotify(
        "Google Calendar requiere credenciales de Supabase en este entorno. Mientras tanto, usa el archivo .ics.",
        "warning"
      );
      return;
    }

    const accessToken =
      session?.provider_token ||
      session?.user?.provider_token ||
      session?.user?.identities?.[0]?.access_token;

    if (!accessToken) {
      onNotify("Te llevaremos a iniciar sesión con Google para crear tu horario.", "info");
      await signInWithGoogle();
      return;
    }

    setSyncing(true);
    let created = 0;
    let failed = 0;

    try {
      for (const group of groups) {
        for (const slot of group.slots) {
          const startDate = firstOccurrence(range.start, slot.day);
          const endDate = new Date(startDate);
          const event = {
            summary: `${group.subjectName} · ${group.group}`,
            description: `Profesor: ${group.professor}\nGrupo: ${group.group}\nCréditos: ${group.credits}`,
            location: slot.room || group.location || "Sin aula asignada",
            start: {
              dateTime: localDateTime(startDate, slot.start),
              timeZone: "America/Mexico_City",
            },
            end: {
              dateTime: localDateTime(endDate, slot.end),
              timeZone: "America/Mexico_City",
            },
            recurrence: [
              `RRULE:FREQ=WEEKLY;UNTIL=${range.end.getUTCFullYear()}${pad(
                range.end.getUTCMonth() + 1
              )}${pad(range.end.getUTCDate())}T235959Z`,
            ],
          };

          const response = await fetch(
            "https://www.googleapis.com/calendar/v3/calendars/primary/events",
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(event),
            }
          );

          if (response.ok) created += 1;
          else failed += 1;
        }
      }

      if (created === 0) {
        onNotify("No pudimos crear los eventos. Revisa los permisos de tu cuenta de Google.", "warning");
      } else if (failed === 0) {
        onNotify(`¡Listo! Agregamos ${created} clases a tu Google Calendar.`, "success");
      } else {
        onNotify(`Agregamos ${created} clases y ${failed} no se pudieron crear.`, "warning");
      }
    } catch {
      onNotify("Ocurrió un error al sincronizar con Google Calendar.", "warning");
    } finally {
      setSyncing(false);
    }
  };

  // Google Calendar sync is temporarily hidden in the UI (commented button).
  // Keep the handler referenced so the feature can be re-enabled without
  // restoring the whole implementation.
  void handleGoogle;
  void disabled;

  return (
    <div className={`grid gap-2 ${compact ? "grid-cols-2" : "grid-cols-1"}`}>
      <button
        type="button"
        onClick={handleIcs}
        disabled={groups.length === 0}
        className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] px-3 py-2.5 text-[11px] font-semibold text-[var(--kiin-text)] transition hover:border-[var(--kiin-primary-border)] hover:bg-[var(--kiin-surface-2)] disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Download className="h-3.5 w-3.5 text-[var(--kiin-primary)]" />
        Descargar .ics
      </button>
      {/* <button
        type="button"
        onClick={handleGoogle}
        disabled={disabled}
        className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--kiin-primary)] px-3 py-2.5 text-[11px] font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {syncing ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <CalendarPlus className="h-3.5 w-3.5" />
        )}
        {syncing ? "Sincronizando…" : "Google Calendar"}
      </button> */}
    </div>
  );
}
