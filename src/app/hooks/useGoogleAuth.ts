import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function useGoogleAuth() {
  const signInWithGoogle = async () => {
    const supabase = createSupabaseBrowserClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        scopes: "https://www.googleapis.com/auth/calendar.events.owned",
        redirectTo: window.location.href,
      },
    });

    if (error) {
      console.error("OAuth redirect error:", error);
      throw error;
    }
  };

  return { signInWithGoogle };
}
