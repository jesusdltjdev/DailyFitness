import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type AthleteLevels, client } from "../../../api/client";
import { AthleteLevelsCard } from "../AthleteLevelsCard";
import { FirstUseLevelsCard } from "../FirstUseLevelsCard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Sent = { method: string; url: string; body: unknown };

const stub = (handler: (req: Sent) => [number, unknown]) => {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", async (request: Request) => {
    const text = await request.text();
    const record: Sent = {
      method: request.method,
      url: request.url,
      body: text ? JSON.parse(text) : null,
    };
    sent.push(record);
    const [status, body] = handler(record);
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  });
  client.setConfig({ fetch: globalThis.fetch });
  return sent;
};

const MANUAL_LEVELS: AthleteLevels = {
  running: {
    level: "experienced",
    origin: "manual",
    changed_on: "2026-12-01",
    previous_level: null,
    can_undo: false,
  },
  strength: {
    level: "beginner",
    origin: "manual",
    changed_on: "2026-12-01",
    previous_level: null,
    can_undo: false,
  },
};

const UNSET_LEVELS: AthleteLevels = {
  running: {
    level: "experienced",
    origin: null,
    changed_on: null,
    previous_level: null,
    can_undo: false,
  },
  strength: {
    level: "experienced",
    origin: null,
    changed_on: null,
    previous_level: null,
    can_undo: false,
  },
};

const AUTO_LEVELS: AthleteLevels = {
  running: {
    level: "intermediate",
    origin: "auto",
    changed_on: "2026-12-08",
    previous_level: "beginner",
    can_undo: true,
  },
  strength: {
    level: "experienced",
    origin: "manual",
    changed_on: "2026-12-01",
    previous_level: null,
    can_undo: false,
  },
};

describe("AthleteLevelsCard", () => {
  it("saves running intermediate and updates the card", async () => {
    const updated: AthleteLevels = {
      ...MANUAL_LEVELS,
      running: {
        level: "intermediate",
        origin: "manual",
        changed_on: "2026-12-08",
        previous_level: null,
        can_undo: false,
      },
    };
    const sent = stub(() => [200, updated]);
    const onUpdated = vi.fn();

    render(
      <AthleteLevelsCard
        userId="personal-garmin"
        isDemo={false}
        levels={MANUAL_LEVELS}
        onUpdated={onUpdated}
      />,
    );

    expect(screen.getByRole("region", { name: "Nivel" })).toBeDefined();
    expect(document.body.textContent).not.toMatch(/no lo deduce de tu historial/i);

    const runningGroup = screen.getByRole("group", { name: "Carrera" });
    const strengthGroup = screen.getByRole("group", { name: "Fuerza" });
    expect(within(runningGroup).getByText(/Menos de 6 meses/)).toBeDefined();
    expect(within(strengthGroup).getByText(/De 6 meses a 3 años/)).toBeDefined();

    fireEvent.click(within(runningGroup).getByRole("button", { name: /Intermedio/ }));

    await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledWith(updated));
    expect(sent).toEqual([
      {
        method: "PUT",
        url: expect.stringMatching(/\/api\/v1\/users\/personal-garmin\/levels\/running$/),
        body: { level: "intermediate" },
      },
    ]);
  });

  it("saves strength level independently from running", async () => {
    const updated: AthleteLevels = {
      ...MANUAL_LEVELS,
      strength: {
        level: "intermediate",
        origin: "manual",
        changed_on: "2026-12-08",
        previous_level: null,
        can_undo: false,
      },
    };
    const sent = stub(() => [200, updated]);
    const onUpdated = vi.fn();

    render(
      <AthleteLevelsCard
        userId="personal-garmin"
        isDemo={false}
        levels={MANUAL_LEVELS}
        onUpdated={onUpdated}
      />,
    );

    const strengthGroup = screen.getByRole("group", { name: "Fuerza" });
    fireEvent.click(within(strengthGroup).getByRole("button", { name: /Intermedio/ }));

    await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledWith(updated));
    expect(sent[0]?.url).toMatch(/\/api\/v1\/users\/personal-garmin\/levels\/strength$/);
    expect(sent[0]?.body).toEqual({ level: "intermediate" });
  });

  it("announces an automatic change with reason and undoes it via the API", async () => {
    const undone: AthleteLevels = {
      ...AUTO_LEVELS,
      running: {
        level: "beginner",
        origin: "manual",
        changed_on: "2026-12-08",
        previous_level: null,
        can_undo: false,
      },
    };
    const sent = stub(() => [200, undone]);
    const onUpdated = vi.fn();

    render(
      <AthleteLevelsCard
        userId="personal-garmin"
        isDemo={false}
        levels={AUTO_LEVELS}
        onUpdated={onUpdated}
      />,
    );

    const notice = screen.getByRole("status");
    expect(notice.textContent).toMatch(
      /Carrera cambió automáticamente de Principiante a Intermedio/,
    );
    expect(notice.textContent).toMatch(/Constancia mantenida durante 6 meses/);

    fireEvent.click(screen.getByRole("button", { name: "Deshacer" }));

    await vi.waitFor(() => expect(onUpdated).toHaveBeenCalledWith(undone));
    expect(sent).toEqual([
      {
        method: "POST",
        url: expect.stringMatching(/\/api\/v1\/users\/personal-garmin\/levels\/running\/undo$/),
        body: null,
      },
    ]);
  });

  it("renders demo profiles read-only with no controls or buttons", () => {
    render(
      <AthleteLevelsCard
        userId="demo-optimo"
        isDemo={true}
        levels={MANUAL_LEVELS}
        onUpdated={vi.fn()}
      />,
    );

    const card = screen.getByRole("region", { name: "Nivel" });
    expect(within(card).queryAllByRole("button")).toHaveLength(0);
    expect(within(card).queryAllByRole("group")).toHaveLength(0);
    expect(card.textContent).toContain("Carrera");
    expect(card.textContent).toContain("Con experiencia");
    expect(card.textContent).toContain("Fuerza");
    expect(card.textContent).toContain("Principiante");
  });

  it("warns and keeps current levels when saving fails", async () => {
    stub(() => [500, { detail: "SERVER_ERROR" }]);
    const onUpdated = vi.fn();

    render(
      <AthleteLevelsCard
        userId="personal-garmin"
        isDemo={false}
        levels={MANUAL_LEVELS}
        onUpdated={onUpdated}
      />,
    );

    const runningGroup = screen.getByRole("group", { name: "Carrera" });
    fireEvent.click(within(runningGroup).getByRole("button", { name: /Principiante/ }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/No se pudo guardar/);
    expect(onUpdated).not.toHaveBeenCalled();
  });
});

describe("FirstUseLevelsCard", () => {
  it("blocks until both questions are answered with nothing pre-selected and no skip option", async () => {
    const saved: AthleteLevels = {
      running: {
        level: "beginner",
        origin: "manual",
        changed_on: "2026-12-08",
        previous_level: null,
        can_undo: false,
      },
      strength: {
        level: "intermediate",
        origin: "manual",
        changed_on: "2026-12-08",
        previous_level: null,
        can_undo: false,
      },
    };
    const sent = stub(() => [200, saved]);
    const onCompleted = vi.fn();

    render(
      <FirstUseLevelsCard
        userId="personal-garmin"
        levels={UNSET_LEVELS}
        onCompleted={onCompleted}
      />,
    );

    expect(
      screen.getByText(/Principiante: menos de 6 meses entrenando con regularidad/),
    ).toBeDefined();
    expect(screen.queryByRole("button", { name: /Omitir/i })).toBeNull();

    const runningGroup = screen.getByRole("group", { name: /nivel en carrera/i });
    const strengthGroup = screen.getByRole("group", { name: /nivel en fuerza/i });

    for (const btn of [
      ...within(runningGroup).getAllByRole("button"),
      ...within(strengthGroup).getAllByRole("button"),
    ]) {
      expect(btn.getAttribute("aria-pressed")).toBe("false");
    }

    const submit = screen.getByRole("button", { name: "Guardar niveles" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    // Answering only one question still blocks submission.
    fireEvent.click(within(runningGroup).getByRole("button", { name: /Principiante/ }));
    expect(submit.disabled).toBe(true);

    // Answering the second enables submission.
    fireEvent.click(within(strengthGroup).getByRole("button", { name: /Intermedio/ }));
    expect(submit.disabled).toBe(false);

    fireEvent.click(submit);

    await vi.waitFor(() => expect(onCompleted).toHaveBeenCalledWith(saved));
    expect(sent).toEqual([
      {
        method: "PUT",
        url: expect.stringMatching(/\/api\/v1\/users\/personal-garmin\/levels\/running$/),
        body: { level: "beginner" },
      },
      {
        method: "PUT",
        url: expect.stringMatching(/\/api\/v1\/users\/personal-garmin\/levels\/strength$/),
        body: { level: "intermediate" },
      },
    ]);
  });
});
