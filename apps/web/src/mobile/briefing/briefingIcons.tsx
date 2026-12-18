import type { MuscleGroupTag } from "../types";

export function CheckCircleIcon({ color = "#24A148" }: { color?: string }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="8" cy="8" r="6.5" stroke={color} strokeWidth="1.9" />
      <path
        d="M5.2 8.2L7.1 10.1L10.8 6.1"
        stroke={color}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MoonIcon({ color = "#4340B8" }: { color?: string }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M12.8 9.8A5.2 5.2 0 0 1 6.2 3.2a5.2 5.2 0 1 0 6.6 6.6Z"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PulseIcon({ color = "#005EC4", size = 15 }: { color?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M1.8 8.5H4.3L6 4.2L8.4 11.8L10.4 7L11.8 8.5H14.2"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeartIcon({ color = "#E0244D" }: { color?: string }) {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M8 13.5S2.2 10 2.2 5.8C2.2 4 3.6 2.6 5.3 2.6C6.4 2.6 7.4 3.2 8 4.1C8.6 3.2 9.6 2.6 10.7 2.6C12.4 2.6 13.8 4 13.8 5.8C13.8 10 8 13.5 8 13.5Z"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BoltIcon({ color = "#007AFF", size = 15 }: { color?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <polygon points="9.2,1.5 3.4,9.1 7.6,9.1 6.7,14.5 12.6,6.9 8.4,6.9" fill={color} />
    </svg>
  );
}

export function TrendUpIcon({ color = "#1C1C1E" }: { color?: string }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M2.2 11.4L6.1 7.5L8.9 10.1L13.8 4.8M10.4 4.8H13.8V8.2"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function RunIcon({ color = "#007AFF", size = 15 }: { color?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <circle cx="10.2" cy="3.2" r="1.4" fill={color} />
      <path
        d="M4.2 6.8L6.8 5.5L9.1 6.9L11.8 6M7.6 6.5L6.5 10.2L4 12.8M7.6 9.3L10.3 10.6L11.2 13.4"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DumbbellIcon({ color = "#E06500" }: { color?: string }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M4.3 4.5V11.5M11.7 4.5V11.5M2.3 5.8V10.2M13.7 5.8V10.2M4.3 8H11.7"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LeafIcon({ color = "#24A148" }: { color?: string }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M13 3C7.2 3 3.5 6.4 3.5 11.8C8.9 11.8 13 8.5 13 3Z"
        stroke={color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M3.2 12.8L8.2 7.8" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function AppleIcon({ color = "#24A148" }: { color?: string }) {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M8 4.4C6.5 3.6 4.4 4.1 3.6 5.9C2.7 8 3.6 11.8 5.6 13.1C6.5 13.7 7.3 13.3 8 13.3C8.7 13.3 9.5 13.7 10.4 13.1C12.4 11.8 13.3 8 12.4 5.9C11.6 4.1 9.5 3.6 8 4.4Z"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 4.2C8.1 3 8.9 2.1 10 1.9"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Exact Penpot DB05b_MuscleMap geometric Frontal + Posterior body silhouettes
 * extracted from DB_05b_Entreno_Gimnasio.svg and dynamically tinted by target muscle groups.
 */
export function MuscleMapSvg({ muscleGroups }: { muscleGroups: MuscleGroupTag[] }) {
  const has = (tag: MuscleGroupTag) => muscleGroups.includes(tag);
  const PRIMARY = "#E06500";
  const SECONDARY = "#B54708";
  const INACTIVE = "#E5E5EA";

  const chestFill = has("chest") ? PRIMARY : INACTIVE;
  const shouldersFill = has("shoulders") ? PRIMARY : INACTIVE;
  const bicepsFill = has("arms") && !has("chest") ? SECONDARY : INACTIVE;
  const tricepsFill = has("arms") || has("chest") ? PRIMARY : INACTIVE;
  const coreFill = has("core") ? SECONDARY : INACTIVE;
  const upperBackFill = has("back") ? (has("chest") ? SECONDARY : PRIMARY) : INACTIVE;
  const quadsFill = has("quads") ? PRIMARY : INACTIVE;
  const glutesFill = has("glutes") ? PRIMARY : INACTIVE;
  const hamstringsFill = has("hamstrings") ? PRIMARY : INACTIVE;
  const calvesFill = has("calves") ? SECONDARY : INACTIVE;

  return (
    <svg
      viewBox="65 242 260 174"
      className="mx-auto h-[126px] w-full max-w-[220px]"
      role="img"
      aria-label="Mapa muscular frontal y posterior"
    >
      {/* Frontal body silhouette */}
      <g>
        <ellipse
          cx="127"
          cy="259.4"
          rx="11"
          ry="10.3"
          fill="var(--color-surface-canvas)"
          stroke="#D1D1D6"
          strokeWidth="0.9"
        />
        <path
          d="M103,275.2C111,269.7,143,269.7,151,275.2L161,306.9L151,310L145,291L143,321.1C145,341.7,144,370.1,141,397L130,397L127,346.4L124,397L113,397C110,370.1,109,341.7,111,321.1L109,291L103,310L93,306.9Z"
          fill="var(--color-surface-canvas)"
          stroke="#D1D1D6"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        {/* Chest */}
        <path
          d="M112,277.6C121.3,276,126.1,280.5,126.4,291C120.8,293.1,115.7,292.4,111,288.7ZM142,277.6C132.7,276,127.9,280.5,127.6,291C133.2,293.1,138.3,292.4,143,288.7Z"
          fill={chestFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        {/* Shoulders (Deltoids) */}
        <ellipse
          cx="106"
          cy="283.1"
          rx="5.9"
          ry="7.2"
          transform="rotate(14 106 283.1)"
          fill={shouldersFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        <ellipse
          cx="148"
          cy="283.1"
          rx="5.9"
          ry="7.2"
          transform="rotate(-14 148 283.1)"
          fill={shouldersFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        {/* Biceps */}
        <rect
          x="99"
          y="291.8"
          width="7"
          height="12.8"
          rx="3.5"
          transform="rotate(10 102.5 298.2)"
          fill={bicepsFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        <rect
          x="148"
          y="291.7"
          width="7"
          height="12.8"
          rx="3.5"
          transform="rotate(-10 151.5 298.1)"
          fill={bicepsFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        {/* Core / Abs */}
        <rect
          x="119"
          y="295"
          width="7"
          height="7.1"
          rx="2.5"
          fill={coreFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        <rect
          x="128"
          y="295"
          width="7"
          height="7.1"
          rx="2.5"
          fill={coreFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        <rect
          x="119.5"
          y="303.7"
          width="6.5"
          height="7.1"
          rx="2.5"
          fill={coreFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        <rect
          x="128"
          y="303.7"
          width="6.5"
          height="7.1"
          rx="2.5"
          fill={coreFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        <rect
          x="120"
          y="312.4"
          width="6"
          height="6.3"
          rx="2.5"
          fill={coreFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        <rect
          x="128"
          y="312.4"
          width="6"
          height="6.3"
          rx="2.5"
          fill={coreFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        {/* Quads */}
        <path
          d="M113,327.4L125,329L123,360.6L114,359.1ZM141,327.4L129,329L131,360.6L140,359.1Z"
          fill={quadsFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        <text
          x="127"
          y="412"
          textAnchor="middle"
          fill="var(--color-text-muted)"
          fontSize="11"
          fontWeight="500"
        >
          Frontal
        </text>
      </g>

      {/* Posterior body silhouette */}
      <g>
        <ellipse
          cx="263"
          cy="259.4"
          rx="11"
          ry="10.3"
          fill="var(--color-surface-canvas)"
          stroke="#D1D1D6"
          strokeWidth="0.9"
        />
        <path
          d="M239,275.2C247,269.7,279,269.7,287,275.2L297,306.9L287,310L281,291L279,321.1C281,341.7,280,370.1,277,397L266,397L263,346.4L260,397L249,397C246,370.1,245,341.7,247,321.1L245,291L239,310L229,306.9Z"
          fill="var(--color-surface-canvas)"
          stroke="#D1D1D6"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        {/* Upper back / Traps */}
        <path
          d="M251,272.8L275,272.8L263,289.5Z"
          fill={upperBackFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        {/* Lats */}
        <path
          d="M246,280L262,289.5L261,311.6L249,304.5ZM280,280L264,289.5L265,311.6L277,304.5Z"
          fill={upperBackFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        {/* Triceps */}
        <rect
          x="233.9"
          y="289.5"
          width="7.4"
          height="15.2"
          rx="3.5"
          transform="rotate(11 237.6 297.1)"
          fill={tricepsFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        <rect
          x="284.6"
          y="289.3"
          width="7.4"
          height="15.2"
          rx="3.5"
          transform="rotate(-11 288.3 296.9)"
          fill={tricepsFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        {/* Glutes */}
        <path
          d="M249,319.5L262,319.5L261,335.3L249,333.7ZM277,319.5L264,319.5L265,335.3L277,333.7Z"
          fill={glutesFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        {/* Hamstrings */}
        <path
          d="M250,337.7L261,337.7L259,363.8L251,362.2ZM276,337.7L265,337.7L267,363.8L275,362.2Z"
          fill={hamstringsFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        {/* Calves */}
        <path
          d="M251,367.8L259,367.8L258,390.7L252,390.7ZM275,367.8L267,367.8L268,390.7L274,390.7Z"
          fill={calvesFill}
          stroke="var(--color-surface-card)"
          strokeWidth="0.6"
        />
        <text
          x="263"
          y="412"
          textAnchor="middle"
          fill="var(--color-text-muted)"
          fontSize="11"
          fontWeight="500"
        >
          Posterior
        </text>
      </g>
    </svg>
  );
}
