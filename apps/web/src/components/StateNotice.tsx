import type { ReactNode } from "react";

/** PC_13: shared loading, empty and error states. */
export function StateNotice({
  kind,
  message,
  onRetry,
  children,
}: {
  kind: "loading" | "empty" | "error";
  message: string;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={`rounded-[22px] p-5 text-sm shadow-xs ${
        kind === "error" ? "bg-red-50 text-macro-protein" : "bg-surface-card text-text-secondary"
      }`}
    >
      <p>{message}</p>
      {kind === "loading" && (
        <div aria-hidden="true" className="mt-4 space-y-3 motion-safe:animate-pulse">
          <div className="h-4 w-1/3 rounded-full bg-surface-subtle" />
          <div className="h-24 rounded-2xl bg-surface-subtle" />
        </div>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-xl bg-domain-running-ink px-4 py-2 text-xs font-semibold text-white"
        >
          Reintentar
        </button>
      )}
      {children}
    </div>
  );
}
