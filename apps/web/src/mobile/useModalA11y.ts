import { type RefObject, useEffect, useRef } from "react";

// `details > summary` is focusable too: without it a sheet whose only button is «Listo» swallows
// Tab and the Evidence Drawer's «Detalles técnicos» can never be reached from the keyboard.
const FOCUSABLE_SELECTOR =
  "button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], details > summary, [tabindex]:not([tabindex='-1'])";

/** Open modals, innermost last: only the top one reacts to Escape and Tab. */
const openModals: HTMLElement[] = [];

/**
 * Keyboard contract for a `role="dialog"` sheet: focus moves inside on open, Tab/Shift+Tab wrap
 * within the dialog, Escape closes the innermost one, and focus returns to the opener on close.
 * Pass `isOpen = false` while the dialog stays mounted but hidden.
 */
export function useModalA11y<T extends HTMLElement>(
  onClose: () => void,
  isOpen = true,
): RefObject<T | null> {
  const dialogRef = useRef<T>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;

    const opener = document.activeElement as HTMLElement | null;
    const focusable = () => Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
    openModals.push(dialog);
    if (!dialog.contains(document.activeElement)) {
      const first = focusable()[0];
      if (first) {
        first.focus();
      } else {
        // Focusable by script only: the dialog never becomes a Tab stop of its own.
        if (!dialog.hasAttribute("tabindex")) dialog.tabIndex = -1;
        dialog.focus();
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openModals.at(-1) !== dialog) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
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
      openModals.splice(openModals.indexOf(dialog), 1);
      if (opener?.isConnected) opener.focus();
    };
  }, [isOpen]);

  return dialogRef;
}
