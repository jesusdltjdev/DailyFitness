import type { ReactNode } from "react";

function StrokeIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-4 w-4"
    >
      {children}
    </svg>
  );
}

export function HeartIcon() {
  return (
    <StrokeIcon>
      <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" />
    </StrokeIcon>
  );
}

export function CalendarIcon() {
  return (
    <StrokeIcon>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2.5" />
      <path d="M8 3.5V7M16 3.5V7M4 10H20" />
    </StrokeIcon>
  );
}

export function DumbbellTileIcon() {
  return (
    <StrokeIcon>
      <path d="M6.5 8V16M17.5 8V16M3.5 10V14M20.5 10V14M6.5 12H17.5" />
    </StrokeIcon>
  );
}

export function AppleIcon() {
  return (
    <StrokeIcon>
      <path d="M12 8.2c-1.6-1.3-5.5-1.4-6.4 2.3-.9 3.8 1.6 9 4 9 1.1 0 1.4-.6 2.4-.6s1.3.6 2.4.6c2.4 0 4.9-5.2 4-9-.9-3.7-4.8-3.6-6.4-2.3Z" />
      <path d="M12 8V5.5c0-1 .8-2 2-2" />
    </StrokeIcon>
  );
}

export function BarChartIcon() {
  return (
    <StrokeIcon>
      <path d="M5 20V12M10 20V6M15 20V10M20 20V4" />
    </StrokeIcon>
  );
}

export function RulerIcon() {
  return (
    <StrokeIcon>
      <rect x="3" y="8" width="18" height="8" rx="1.5" />
      <path d="M7 8V11M11 8V12M15 8V11M19 8V12" />
    </StrokeIcon>
  );
}

export function BellIcon() {
  return (
    <StrokeIcon>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15Z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </StrokeIcon>
  );
}

export function SunIcon() {
  return (
    <StrokeIcon>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5V4.5M12 19.5V21.5M2.5 12H4.5M19.5 12H21.5M5.3 5.3L6.7 6.7M17.3 17.3L18.7 18.7M5.3 18.7L6.7 17.3M17.3 6.7L18.7 5.3" />
    </StrokeIcon>
  );
}

export function ExportIcon() {
  return (
    <StrokeIcon>
      <path d="M12 14V3.5M8 7.5L12 3.5L16 7.5" />
      <path d="M8 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-2" />
    </StrokeIcon>
  );
}

export function ShieldCheckIcon() {
  return (
    <StrokeIcon>
      <path d="M12 3L19.5 6V11.5C19.5 16 16.3 19.6 12 21C7.7 19.6 4.5 16 4.5 11.5V6Z" />
      <path d="M8.8 12L11 14.2L15.2 10" />
    </StrokeIcon>
  );
}

export function TrashIcon() {
  return (
    <StrokeIcon>
      <path d="M4.5 7H19.5M9.5 7V4.5H14.5V7M6.5 7L7.5 20H16.5L17.5 7M10.5 11V16M13.5 11V16" />
    </StrokeIcon>
  );
}

export function ChevronLeftIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className="h-4 w-4">
      <path
        d="M10 3.5L5.5 8L10 12.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
