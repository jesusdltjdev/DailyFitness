import { lazy, type ReactNode, Suspense, useState } from "react";
import type { Dashboard } from "../../api/client";

// Loaded on demand: it carries the charting library.
const ProgressionView = lazy(() =>
  import("./ProgressionView").then((m) => ({ default: m.ProgressionView })),
);

// The calendar (PC_15) has its own sidebar entry; further tabs join this list.
const TABS = [
  { id: "plan", label: "Plan" },
  { id: "progression", label: "Progresión" },
] as const;

export function TrainingTabs({
  userId,
  load,
  children,
}: {
  userId: string;
  load: Dashboard["load"];
  children: ReactNode;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("plan");
  return (
    <>
      <div className="mb-5 inline-flex gap-1 rounded-xl bg-surface-card p-1">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-lg px-6 py-1.5 text-sm font-semibold ${
              tab === id ? "bg-surface-subtle text-text-primary" : "text-text-secondary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "plan" ? (
        children
      ) : (
        <Suspense fallback={<p className="text-sm text-text-secondary">Cargando progresión…</p>}>
          <ProgressionView key={userId} userId={userId} load={load} />
        </Suspense>
      )}
    </>
  );
}
