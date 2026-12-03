// app/components/SupabaseProvider.tsx
'use client'

import supabase from '@/utils/supabaseClient';
import { SessionContextProvider } from '@supabase/auth-helpers-react';
import { ReactNode } from 'react';

export default function SupabaseProvider({ children }: { children: ReactNode }) {
  return (
    <SessionContextProvider supabaseClient={supabase}>
      {children}
    </SessionContextProvider>
  )
}
