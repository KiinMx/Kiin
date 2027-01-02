import Link from "next/link";
import { Building2, ArrowRight } from "lucide-react";
import { DEV_FACULTIES, listFaculties } from "@/lib/offers/facultyRegistry";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminIndexPage() {
  let faculties = DEV_FACULTIES;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      faculties = await listFaculties(supabase);
    } catch {
      faculties = DEV_FACULTIES;
    }
  }

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--kiin-text)]">
            Panel de administración de ofertas
          </h1>
          <p className="text-sm text-[var(--kiin-muted)]">
            Selecciona una facultad para importar, validar y publicar versiones inmutables.
          </p>
        </div>
        <Link
          href="/admin/login"
          className="rounded-lg border border-[var(--kiin-border)] px-3 py-1.5 text-xs font-medium text-[var(--kiin-text)] hover:border-[var(--kiin-primary)]"
        >
          Iniciar sesión
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {faculties.map((faculty) => (
          <Link
            key={faculty.id}
            href={`/admin/fac/${faculty.id}`}
            className="group flex items-center justify-between rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-5 transition hover:border-[var(--kiin-primary)]"
          >
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-[var(--kiin-primary)]/15 p-2.5 text-[var(--kiin-primary)]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold text-[var(--kiin-text)]">{faculty.name}</p>
                <p className="font-mono text-xs text-[var(--kiin-muted)]">{faculty.id}</p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[var(--kiin-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--kiin-primary)]" />
          </Link>
        ))}
      </div>
    </main>
  );
}
