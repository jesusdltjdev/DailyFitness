import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useModalA11y } from "../useModalA11y";

afterEach(cleanup);

function Dialog({ onClose, label }: { onClose: () => void; label: string }) {
  const ref = useModalA11y<HTMLDivElement>(onClose);
  return (
    <div ref={ref} role="dialog" aria-label={label}>
      <button type="button">Primero</button>
      <button type="button">Último</button>
    </div>
  );
}

function Host({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir
      </button>
      {open && (
        <Dialog
          label="Hoja"
          onClose={() => {
            onClose();
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

/** A sheet whose only button comes before a disclosure, like an Evidence Drawer without links. */
function DisclosureDialog() {
  const ref = useModalA11y<HTMLDivElement>(() => {});
  return (
    <div ref={ref} role="dialog" aria-label="Evidencia">
      <button type="button">Listo</button>
      <details>
        <summary>Detalles técnicos</summary>
        <p>chunk-id</p>
      </details>
    </div>
  );
}

/** A sheet with nothing to press, such as a read-only notice: focus must still enter it. */
function StaticDialog() {
  const ref = useModalA11y<HTMLDivElement>(() => {});
  return (
    <div ref={ref} role="dialog" aria-label="Aviso">
      <p>Solo lectura</p>
    </div>
  );
}

describe("useModalA11y", () => {
  it("moves focus to the first focusable element on open", () => {
    render(<Dialog onClose={vi.fn()} label="Hoja" />);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Primero" }));
  });

  it("calls onClose on Escape", () => {
    const onClose = vi.fn();
    render(<Dialog onClose={onClose} label="Hoja" />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("wraps Tab from the last element to the first", () => {
    render(<Dialog onClose={vi.fn()} label="Hoja" />);
    screen.getByRole("button", { name: "Último" }).focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Primero" }));
  });

  it("wraps Shift+Tab from the first element to the last", () => {
    render(<Dialog onClose={vi.fn()} label="Hoja" />);
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Último" }));
  });

  it("only the innermost dialog reacts to Escape", () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(
      <>
        <Dialog onClose={outer} label="Externa" />
        <Dialog onClose={inner} label="Interna" />
      </>,
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });

  it("returns focus to the opener when closed", () => {
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);
    const opener = screen.getByRole("button", { name: "Abrir" });
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog", { name: "Hoja" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it("keeps a <summary> disclosure in the Tab cycle (Evidence Drawer «Detalles técnicos»)", () => {
    render(<DisclosureDialog />);
    const done = screen.getByRole("button", { name: "Listo" });
    const summary = screen.getByText("Detalles técnicos");
    expect(document.activeElement).toBe(done);

    // Tab from the button must reach the summary: the hook may not treat the button as the edge.
    const forward = fireEvent.keyDown(document, { key: "Tab" });
    expect(forward).toBe(true);

    // Shift+Tab from the first element wraps to the last one, the summary.
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(summary);
  });

  it("focuses the dialog itself when it has nothing focusable, without adding it to the Tab cycle", () => {
    render(<StaticDialog />);
    const dialog = screen.getByRole("dialog", { name: "Aviso" });
    expect(document.activeElement).toBe(dialog);
    expect(dialog.tabIndex).toBe(-1);
  });
});
