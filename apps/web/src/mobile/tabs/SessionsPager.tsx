import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

export interface PagerSlide {
  key: string;
  content: ReactNode;
}

interface SessionsPagerProps {
  slides: PagerSlide[];
  page: number;
  onPageChange: (page: number) => void;
  /** Accessible name of the carousel region. */
  label?: string;
  testId?: string;
}

const DRAG_THRESHOLD_PX = 6;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function clampPage(page: number, count: number): number {
  return Math.min(Math.max(page, 0), count - 1);
}

/**
 * Horizontal scroll-snap pager for today's sessions. Dots only exist when there is more than one
 * slide; with a single slide the content renders as-is. Native scrolling handles touch; mouse drag
 * is added for the desktop showcase.
 */
export function SessionsPager({
  slides,
  page,
  onPageChange,
  label = "Sesiones de hoy",
  testId = "entreno-sessions-pager",
}: SessionsPagerProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startScroll: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  const count = slides.length;
  const active = clampPage(page, count);

  const activeRef = useRef(active);
  activeRef.current = active;

  // Restore the slide the user was on (e.g. coming back from a detail screen) without animation,
  // and keep it aligned when the container is resized.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const align = () => {
      if (scroller.clientWidth > 0) scroller.scrollLeft = activeRef.current * scroller.clientWidth;
    };
    align();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(align);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, []);

  if (count <= 1) {
    return <>{slides[0]?.content ?? null}</>;
  }

  const goTo = (target: number) => {
    const next = clampPage(target, count);
    const scroller = scrollerRef.current;
    if (scroller && typeof scroller.scrollTo === "function" && scroller.clientWidth > 0) {
      scroller.scrollTo({
        left: next * scroller.clientWidth,
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      });
    }
    if (next !== active) onPageChange(next);
  };

  const handleScroll = () => {
    const scroller = scrollerRef.current;
    if (!scroller || scroller.clientWidth === 0) return;
    const next = clampPage(Math.round(scroller.scrollLeft / scroller.clientWidth), count);
    if (next !== active) onPageChange(next);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goTo(active + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      goTo(active - 1);
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    dragRef.current = { startX: event.clientX, startScroll: scroller.scrollLeft, moved: false };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const scroller = scrollerRef.current;
    if (!drag || !scroller) return;
    const delta = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(delta) < DRAG_THRESHOLD_PX) return;
    if (!drag.moved) {
      drag.moved = true;
      setDragging(true);
      scroller.setPointerCapture(event.pointerId);
    }
    scroller.scrollLeft = drag.startScroll - delta;
  };

  const endDrag = () => {
    const drag = dragRef.current;
    const scroller = scrollerRef.current;
    dragRef.current = null;
    if (!drag?.moved || !scroller) return;
    suppressClickRef.current = true;
    setDragging(false);
    goTo(Math.round(scroller.scrollLeft / Math.max(scroller.clientWidth, 1)));
  };

  return (
    <div className="space-y-2">
      <section
        aria-roledescription="carrusel"
        aria-label={label}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: arrow keys change the page
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="rounded-[22px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-domain-running-ink"
      >
        <div
          ref={scrollerRef}
          data-testid={testId}
          onScroll={handleScroll}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={(event) => {
            if (suppressClickRef.current) {
              suppressClickRef.current = false;
              event.stopPropagation();
              event.preventDefault();
            }
          }}
          className={`flex items-stretch overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
            dragging ? "cursor-grabbing select-none" : "cursor-grab snap-x snap-mandatory"
          }`}
        >
          {slides.map((slide, index) => (
            // biome-ignore lint/a11y/useSemanticElements: carousel slide semantics per WAI-ARIA APG
            <div
              key={slide.key}
              role="group"
              aria-roledescription="diapositiva"
              aria-label={`Sesión ${index + 1} de ${count}`}
              aria-hidden={index === active ? undefined : true}
              inert={index !== active}
              className="flex w-full shrink-0 snap-center snap-always flex-col"
            >
              {slide.content}
            </div>
          ))}
        </div>
      </section>

      <div className="flex items-center justify-center">
        {slides.map((slide, index) => (
          <button
            key={slide.key}
            type="button"
            aria-label={`Ir a la sesión ${index + 1} de ${count}`}
            aria-current={index === active ? "true" : undefined}
            onClick={() => goTo(index)}
            className="flex h-11 w-11 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-domain-running-ink"
          >
            <span
              aria-hidden="true"
              className={`block h-2 w-2 rounded-full ${
                index === active ? "bg-domain-running-ink" : "bg-[#C7C7CC]"
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
