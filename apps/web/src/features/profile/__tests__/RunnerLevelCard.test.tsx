import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type AthleteLevel, client } from "../../../api/client";
import { RunnerLevelCard } from "../RunnerLevelCard";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Sent = { method: string; url: string; body: unknown };

const stub = (status: number) => {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", async (request: Request) => {
    const text = await request.text();
    sent.push({ method: request.method, url: request.url, body: text ? JSON.parse(text) : null });
    return status === 204
      ? new Response(null, { status })
      : new Response(JSON.stringify({ detail: "DEMO_READ_ONLY" }), {
          status,
          headers: { "content-type": "application/json" },
        });
  });
  client.setConfig({ fetch: globalThis.fetch });
  return sent;
};

function renderCard(level: AthleteLevel, isDemo = false) {
  const onSaved = vi.fn();
  render(
    <RunnerLevelCard userId="personal-garmin" isDemo={isDemo} level={level} onSaved={onSaved} />,
  );
  return onSaved;
}

const pressed = (name: string) => screen.getByRole("button", { name }).getAttribute("aria-pressed");

describe("RunnerLevelCard", () => {
  it("shows an unset level as experienced, with the drift limit on", () => {
    renderCard("experienced");

    expect(pressed("Con experiencia")).toBe("true");
    expect(pressed("Principiante")).toBe("false");
    expect(screen.getByText(/la siguiente sesión se queda en Z2/)).toBeDefined();
  });

  it("saves beginner as a closed choice", async () => {
    const sent = stub(204);
    const onSaved = renderCard("experienced");

    fireEvent.click(screen.getByRole("button", { name: "Principiante" }));

    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith("beginner"));
    expect(sent).toEqual([
      {
        method: "PUT",
        url: expect.stringMatching(/\/api\/v1\/users\/personal-garmin\/levels\/running$/),
        body: { level: "beginner" },
      },
    ]);
  });

  it("offers the intermediate level, with the drift limit on", () => {
    renderCard("intermediate");

    expect(pressed("Intermedio")).toBe("true");
    expect(screen.getByText(/la siguiente sesión se queda en Z2/)).toBeDefined();
  });

  it("explains that drift does not limit a beginner", () => {
    renderCard("beginner");

    expect(pressed("Principiante")).toBe("true");
    expect(screen.getByText(/no limita tus próximas sesiones/)).toBeDefined();
  });

  it("keeps the level and warns when saving fails", async () => {
    stub(403);
    const onSaved = renderCard("experienced");

    fireEvent.click(screen.getByRole("button", { name: "Principiante" }));

    expect((await screen.findByRole("alert")).textContent).toMatch(/No se pudo guardar/);
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("is read-only on a demo profile", () => {
    const sent = stub(204);
    renderCard("experienced", true);

    fireEvent.click(screen.getByRole("button", { name: "Principiante" }));

    expect(
      screen.getByRole("group", { name: "Nivel como corredor" }).hasAttribute("disabled"),
    ).toBe(true);
    expect(pressed("Con experiencia")).toBe("true");
    expect(sent).toEqual([]);
    expect(screen.getByText("Los perfiles demo no se pueden modificar.")).toBeDefined();
  });
});
