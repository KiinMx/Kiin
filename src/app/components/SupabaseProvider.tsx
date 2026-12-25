"use client";

import type { ReactNode } from "react";

/**
 * Wrapper de compatibilidad tras retirar @supabase/auth-helpers-react.
 * El cliente/sesión SSR ahora se gestiona mediante @supabase/ssr en src/lib/supabase/*.
 */
export default function SupabaseProvider({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
