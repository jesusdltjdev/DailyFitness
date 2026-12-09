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

export function HeartSolidIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="currentColor">
      <path d="M12 20.5s-8-4.9-8-11A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8 2.7c0 6.1-8 11-8 11Z" />
    </svg>
  );
}

export function TriangleSolidIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5" fill="currentColor">
      <path d="M12 5L20.5 19H3.5Z" />
    </svg>
  );
}

export function InfoCircleIcon() {
  return (
    <StrokeIcon>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11V16.5M12 7.8V8" />
    </StrokeIcon>
  );
}

export function DownloadIcon() {
  return (
    <StrokeIcon>
      <path d="M12 4V14M8 10L12 14L16 10M5 19H19" />
    </StrokeIcon>
  );
}

export function ShieldLockIcon() {
  return (
    <StrokeIcon>
      <path d="M12 3L19.5 6V11.5C19.5 16 16.3 19.6 12 21C7.7 19.6 4.5 16 4.5 11.5V6Z" />
      <rect x="9.5" y="11" width="5" height="4.5" rx="1" />
      <path d="M10.5 11V9.8a1.5 1.5 0 0 1 3 0V11" />
    </StrokeIcon>
  );
}

export function DocumentIcon() {
  return (
    <StrokeIcon>
      <rect x="5.5" y="3.5" width="13" height="17" rx="2.5" />
      <path d="M9 8.5H15M9 12H15M9 15.5H13" />
    </StrokeIcon>
  );
}

export function BoltTileIcon() {
  return (
    <StrokeIcon>
      <path d="M13 3L6 13.5H11.5L10.5 21L18 10H12.5Z" />
    </StrokeIcon>
  );
}

export function TimerIcon() {
  return (
    <StrokeIcon>
      <circle cx="12" cy="13.5" r="7" />
      <path d="M12 10V13.5L14 15M10 3.5H14" />
    </StrokeIcon>
  );
}

export function PulseIcon() {
  return (
    <StrokeIcon>
      <path d="M3.5 12H7.5L9.5 7.5L13 16.5L15 12H20.5" />
    </StrokeIcon>
  );
}

export function MoonTileIcon() {
  return (
    <StrokeIcon>
      <path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z" />
    </StrokeIcon>
  );
}

export function WarningTriangleIcon() {
  return (
    <StrokeIcon>
      <path d="M12 4L21 19.5H3Z" />
      <path d="M12 10V14M12 16.8V17" />
    </StrokeIcon>
  );
}

export function FaceIdIcon() {
  return (
    <StrokeIcon>
      <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" />
      <path d="M9 9.5V10.5M15 9.5V10.5M12 9.5V13H11M9.5 15.5a3.5 3.5 0 0 0 5 0" />
    </StrokeIcon>
  );
}

export function RefreshIcon() {
  return (
    <StrokeIcon>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5V8.5H15.5" />
    </StrokeIcon>
  );
}

export function ArrowsVerticalIcon() {
  return (
    <StrokeIcon>
      <path d="M12 4V20M8.5 7.5L12 4L15.5 7.5M8.5 16.5L12 20L15.5 16.5" />
    </StrokeIcon>
  );
}
