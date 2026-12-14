import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "./App";

afterEach(cleanup);

describe("App", () => {
  it("renders the mobile showcase on /", () => {
    render(<App />);

    expect(screen.getByTestId("phone-frame")).toBeDefined();
    expect(screen.getByLabelText("Selector de escenarios demo")).toBeDefined();
  });
});
