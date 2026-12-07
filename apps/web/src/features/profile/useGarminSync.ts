import { useState } from "react";
import { type GarminSyncResult, syncGarmin } from "../../api/client";

export type SyncDays = 7 | 14 | 28;

export type SyncState =
  | { status: "idle" | "running" }
  | { status: "done"; result: GarminSyncResult }
  | { status: "failed"; message: string };

export interface GarminSync {
  state: SyncState;
  run: (days: SyncDays) => Promise<void>;
}

const MESSAGES: Record<string, string> = {
  GARMIN_NOT_CONFIGURED: "Falta la clave de Garmin en el archivo .env.",
  PROFILE_NOT_FOUND: "No existe el perfil personal en la base de datos.",
  DATABASE_UNAVAILABLE: "La base de datos no está disponible.",
  GARMIN_UNREACHABLE: "No se pudo conectar con Garmin.",
  GARMIN_UPSTREAM_401: "Garmin rechazó la clave. Revisa que siga siendo válida.",
  GARMIN_UPSTREAM_403: "Garmin rechazó la clave. Revisa que siga siendo válida.",
  GARMIN_UPSTREAM_429: "Garmin limita las peticiones. Prueba más tarde.",
};

function errorMessage(detail: unknown): string {
  const code = typeof detail === "string" ? detail : "";
  if (MESSAGES[code]) return MESSAGES[code];
  if (code.startsWith("GARMIN_")) return "Garmin respondió con un error. No se ha guardado nada.";
  return "No se pudo completar la sincronización.";
}

/** Lives above the views so progress survives navigating away and back. */
export function useGarminSync(onSynced: () => void): GarminSync {
  const [state, setState] = useState<SyncState>({ status: "idle" });

  const run = async (days: SyncDays) => {
    setState({ status: "running" });
    try {
      const res = await syncGarmin({ body: { days } });
      if (!res.data) {
        const detail = (res.error as { detail?: unknown } | undefined)?.detail;
        setState({ status: "failed", message: errorMessage(detail) });
        return;
      }
      setState({ status: "done", result: res.data });
      onSynced();
    } catch {
      setState({ status: "failed", message: errorMessage(null) });
    }
  };

  return { state, run };
}
