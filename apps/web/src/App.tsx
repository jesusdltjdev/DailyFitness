import { AppErrorBoundary } from "./AppErrorBoundary";
import { ShowcaseShell } from "./mobile/ShowcaseShell";

export function App() {
  return (
    <AppErrorBoundary>
      <ShowcaseShell />
    </AppErrorBoundary>
  );
}
