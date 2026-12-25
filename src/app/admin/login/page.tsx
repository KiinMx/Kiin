"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { createSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!isSupabaseConfigured()) {
      setError("Supabase no está configurado en este entorno (.env.local).");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) {
        setError(signInError.message);
        return;
      }
      router.push("/admin");
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center p-6">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full space-y-4 rounded-2xl border border-[var(--kiin-border)] bg-[var(--kiin-surface)] p-6 shadow-xl"
      >
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-[var(--kiin-primary)]" />
          <h1 className="text-lg font-bold text-[var(--kiin-text)]">
            Admin de ofertas Kiin
          </h1>
        </div>
        <p className="text-xs text-[var(--kiin-muted)]">
          Inicia sesión con tu cuenta autorizada en Supabase.
        </p>

        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--kiin-text)]">
              Correo electrónico
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-[var(--kiin-border)] bg-[var(--kiin-bg)] px-3 py-2 text-sm text-[var(--kiin-text)] focus:border-[var(--kiin-primary)] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--kiin-text)]">
              Contraseña
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-[var(--kiin-border)] bg-[var(--kiin-bg)] px-3 py-2 text-sm text-[var(--kiin-text)] focus:border-[var(--kiin-primary)] focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <p className="rounded-lg border border-red-500/40 bg-red-500/10 p-2 text-xs text-red-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--kiin-primary)] px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          Entrar
        </button>
      </form>
    </main>
  );
}
