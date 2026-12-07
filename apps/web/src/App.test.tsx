import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { AI_NOTICE, App } from "./App";

it("shows the EU AI Act Art. 50 notice", () => {
  render(<App />);

  expect(screen.getByText(AI_NOTICE)).toBeDefined();
});
