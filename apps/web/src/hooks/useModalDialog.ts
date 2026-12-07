import { type RefObject, useEffect, useRef } from "react";

const FOCUSABLE = "button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]";

/** Keyboard behaviour of a modal: initial focus, Tab trap, Escape and focus restore. */
export function useModalDialog(
  isOpen: boolean,
  onClose: () => void,
): RefObject<HTMLDivElement | null> {
  const dialogRef = useRef<HTMLDivElement>(null);
  // Callers pass inline callbacks: keeping them in a ref avoids stealing focus on every render.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    const focusable = () => Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
    focusable()[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      const edge = event.shiftKey ? items[0] : items.at(-1);
      const wrapTo = event.shiftKey ? items.at(-1) : items[0];
      if (document.activeElement === edge || !dialog.contains(document.activeElement)) {
        event.preventDefault();
        wrapTo?.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      opener?.focus();
    };
  }, [isOpen]);

  return dialogRef;
}
