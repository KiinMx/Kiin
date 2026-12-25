import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Building2, Shield } from "lucide-react";
import { DEV_FACULTIES, listFaculties } from "@/lib/offers/facultyRegistry";
import { createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function GeneratorIndexPage(props: {
  searchParams: Promise<{ c?: string }>;
}) {
  const searchParams = await props.searchParams;

  // Retrocompatibilidad: enlaces v2 /generador?c=... redirigen a FMAT.
  if (searchParams.c) {
    redirect(`/generador/fac/fmat?c=${encodeURIComponent(searchParams.c)}`);
  }

  let faculties = DEV_FACULTIES;
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const dbFaculties = await listFaculties(supabase);
      if (dbFaculties.length > 0) faculties = dbFaculties;
    } catch {
      faculties = DEV_FACULTIES;
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center p-6">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-[var(--kiin-text)]">
          Elige tu facultad
        </h1>
        <p className="mt-2 text-sm text-[var(--kiin-muted)]">
          Genera tu horario sin choques con la oferta académica vigente de tu facultad.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {faculties.map((faculty) => (
          <Link
            key={faculty.id}
            href={`/generador/fac/${faculty.id}`}
            className="group flex items-center justify-between rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-5 shadow-sm transition hover:border-[var(--kiin-primary)] hover:shadow-md"
          >
            <div className="flex items-center gap-3.5">
              <div className="rounded-xl bg-[var(--kiin-primary)]/15 p-3 text-[var(--kiin-primary)]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold text-[var(--kiin-text)]">{faculty.name}</p>
                <p className="font-mono text-xs uppercase text-[var(--kiin-muted)]">
                  {faculty.id}
                </p>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-[var(--kiin-muted)] transition group-hover:translate-x-0.5 group-hover:text-[var(--kiin-primary)]" />
          </Link>
        ))}
      </div>

      <div className="mt-8 text-center">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--kiin-muted)] transition hover:text-[var(--kiin-primary)]"
        >
          <Shield className="h-3.5 w-3.5" />
          Panel de administración de ofertas
        </Link>
      </div>
    </main>
  );
}
