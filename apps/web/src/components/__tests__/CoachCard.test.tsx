import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DailyPrescription } from "../../api/client";
import { CoachCard } from "../CoachCard";

afterEach(cleanup);

// Invented values: only the fields the card reads.
const prescription = (changes: Partial<DailyPrescription>) =>
  ({
    decision_status: "maintain_plan",
    duration_min: 45,
    safety_flags: [],
    citations: [],
    session_title: "Rodaje suave",
    coach_rationale: "Texto de prueba.",
    ...changes,
  }) as DailyPrescription;

const renderCard = (value: DailyPrescription) =>
  render(
    <CoachCard
      prescription={value}
      isLoading={false}
      isRestMode={false}
      isAccepted={false}
      isRecalculating={false}
      onAccept={vi.fn()}
      onPostpone={vi.fn()}
      onRestore={vi.fn()}
      onOpenEvidence={vi.fn()}
    />,
  );

describe("CoachCard actions", () => {
  it("lets an active session be accepted or postponed (CU-05)", () => {
    renderCard(prescription({}));

    expect(screen.getByRole("button", { name: "Aceptar sesión" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Posponer / Descanso" })).toBeDefined();
  });

  it("offers neither on a prescribed rest day", () => {
    renderCard(prescription({ decision_status: "rest", duration_min: 0 }));

    expect(screen.queryByRole("button", { name: "Aceptar sesión" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Posponer / Descanso" })).toBeNull();
    expect(screen.getByRole("button", { name: /Ver evidencia/ })).toBeDefined();
  });
});
