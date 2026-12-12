import { useId } from "react";

/** Four-pointed pixel star silhouette (matching GeminiStar) inside a 40×40 meter. */
const STAR =
  "M19 9H21V11H22V13H23V15H25V17H28V19H31V21H28V23H25V25H23V27H22V29H21V31H19V29H18V27H17V25H15V23H12V21H9V19H12V17H15V15H17V13H18V11H19Z";

const normalize = (value?: number | null): number | null =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : null;

/** Independent remaining-quota meters for Antigravity: 5h outer ring and weekly star fill height. */
export function QuotaAntigravity({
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
  const fillHeight = (22 * (week ?? 0)) / 100;
  return (
    <svg
      aria-hidden="true"
      data-quota-antigravity
      data-five-hour={five ?? "unknown"}
      data-weekly={week ?? "unknown"}
      viewBox="0 0 40 40"
      className="size-6 shrink-0 overflow-visible"
    >
      <defs>
        <clipPath id={clip}>
          <path d={STAR} />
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
          stroke="var(--desk-antigravity-accent)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - five / 100)}
          transform="rotate(-90 20 20)"
          className="transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none"
        />
      )}
      <path d={STAR} fill="var(--line-strong)" />
      {week !== null && (
        <rect
          data-quota-fill
          x="9"
          y={31 - fillHeight}
          width="22"
          height={fillHeight}
          fill="var(--desk-antigravity-accent)"
          clipPath={`url(#${clip})`}
          className="transition-[y,height] duration-500 motion-reduce:transition-none"
        />
      )}
      <path d="M16 18H18V21H16ZM22 18H24V21H22Z" fill="var(--fg)" />
    </svg>
  );
}
