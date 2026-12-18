import { AppErrorBoundary } from "./AppErrorBoundary";
import { API_BASE_URL } from "./api/client";
import { LocalApiWarning } from "./apiConfigWarning";
import { ShowcaseShell } from "./mobile/ShowcaseShell";

export function App() {
  return (
    <>
      <LocalApiWarning isProduction={import.meta.env.PROD} apiBaseUrl={API_BASE_URL} />
      <AppErrorBoundary>
        <ShowcaseShell />
      </AppErrorBoundary>
    </>
  );
}
