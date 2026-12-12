import { useId } from "react";

/** Fluffy cloud silhouette with a chamfered screen cutout (evenodd) inside a 40×40 meter. */
const CLOUD =
  "M15 11H21V12H25V14H28V16H30V22H29V25H26V26H24V28H22V26H18V28H16V26H14V25H11V22H10V17H11V14H13V12H15ZM15 17H25V23H15Z";

const normalize = (value?: number | null): number | null =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null;

/** Independent remaining-quota meters for Codex: 5h outer ring and weekly cloud fill height. */
export function QuotaCodex({
  fiveHour,
  weekly,
}: {
  readonly fiveHour?: number | null;
  readonly weekly?: number | null;
}) {
  const clip = useId();
  const five = normalize(fiveHour);
  const week = normalize(weekly);
  const circumference = 2 * Math.PI * 17;
  const fillHeight = (17 * (week ?? 0)) / 100;
  return (
    <svg
      aria-hidden="true"
      data-quota-codex
      data-five-hour={five ?? "unknown"}
      data-weekly={week ?? "unknown"}
      viewBox="0 0 40 40"
      className="size-6 shrink-0 overflow-visible"
    >
      <defs>
        <clipPath id={clip} clipRule="evenodd">
          <path d={CLOUD} fillRule="evenodd" />
        </clipPath>
      </defs>
      <circle cx="20" cy="20" r="17" fill="none" stroke="var(--line-strong)" strokeWidth="3" />
      {five !== null && five > 0 && (
        <circle
          data-quota-ring
          cx="20"
          cy="20"
          r="17"
          fill="none"
          stroke="var(--desk-codex-accent)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - five / 100)}
          transform="rotate(-90 20 20)"
          className="transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none"
        />
      )}
      <path d={CLOUD} fill="var(--line-strong)" fillRule="evenodd" />
      {week !== null && (
        <rect
          data-quota-fill
          x="9"
          y={28 - fillHeight}
          width="22"
          height={fillHeight}
          fill="var(--desk-codex-accent)"
          clipPath={`url(#${clip})`}
          className="transition-[y,height] duration-500 motion-reduce:transition-none"
        />
      )}
    </svg>
  );
}
