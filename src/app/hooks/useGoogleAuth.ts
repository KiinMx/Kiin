import { useSupabaseClient } from '@supabase/auth-helpers-react';

export function useGoogleAuth() {
  const supabase = useSupabaseClient();

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes: 'https://www.googleapis.com/auth/calendar.events.owned',
        redirectTo: window.location.href,
      },
    });

    if (error) {
      console.error('OAuth redirect error:', error);
      throw error;
    }
  };

  return { signInWithGoogle };
}
