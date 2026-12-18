const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]", "0.0.0.0"]);

/** True when the API base URL points at this machine (the fallback used when VITE_API_BASE_URL is unset). */
export function isLocalApiBaseUrl(url: string): boolean {
  return URL.canParse(url) && LOCAL_HOSTNAMES.has(new URL(url).hostname);
}

/**
 * A production build without VITE_API_BASE_URL still builds (a missing Vercel variable must not
 * break the deploy), but every request would go to localhost: say so on screen instead of failing
 * silently with the network error card.
 */
export function LocalApiWarning({
  isProduction,
  apiBaseUrl,
}: {
  isProduction: boolean;
  apiBaseUrl: string;
}) {
  if (!isProduction || !isLocalApiBaseUrl(apiBaseUrl)) return null;
  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-0 z-[100] bg-text-primary px-4 py-2 text-center text-[13px] font-semibold leading-snug text-surface-card"
    >
      Configuración incompleta: esta versión de producción usa una API local ({apiBaseUrl}). Define
      VITE_API_BASE_URL en el despliegue y vuelve a compilar.
    </div>
  );
}
