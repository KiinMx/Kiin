"use client";

import { AlertTriangle, X } from "lucide-react";
import { useEffect, useState } from "react";

const STAGING_HOST = "kiin-dev.netlify.app";
const PROD_ORIGIN = "https://kiin.live";
const DISMISS_KEY = "kiin-staging-banner-dismissed";

export function isStagingHost(hostname: string): boolean {
  return hostname.toLowerCase() === STAGING_HOST;
}

export default function StagingBanner() {
  const [visible, setVisible] = useState(false);
  const [prodUrl, setProdUrl] = useState(PROD_ORIGIN);

  useEffect(() => {
    if (!isStagingHost(window.location.hostname)) return;
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // Ignorar si sessionStorage no está disponible.
    }
    setProdUrl(`${PROD_ORIGIN}${window.location.pathname}${window.location.search}`);
    setVisible(true);
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignorar si sessionStorage no está disponible.
    }
    setVisible(false);
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative z-50 flex items-center justify-center gap-2 border-b border-amber-500/40 bg-amber-100 px-4 py-2 text-center text-xs font-medium text-amber-950 dark:bg-amber-950/90 dark:text-amber-100"
    >
      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
      <p>
        Te encuentras en un servidor de pruebas/desarrollo, para tener la mejor
        experiencia ve a{" "}
        <a
          href={prodUrl}
          className="font-semibold underline underline-offset-2 hover:text-amber-700 dark:hover:text-amber-300"
        >
          https://kiin.live/
        </a>
      </p>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Cerrar aviso de entorno de pruebas"
        className="ml-2 rounded-md p-1 text-amber-800 transition hover:bg-amber-200/70 dark:text-amber-200 dark:hover:bg-amber-900/70"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
