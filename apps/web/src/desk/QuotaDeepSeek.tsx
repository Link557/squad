/** A pixel take on DeepSeek's whale (curled body, white belly, raised tail), drawn in the 40×40 meter. */
const QUOTA_WHALE_PATH =
  "M18.6 11.4h1.4v1.4h-1.4zM24.2 11.4h1.4v1.4h-1.4zM11.6 12.8h8.4v1.4h-8.4zM24.2 12.8h2.8v1.4h-2.8zM31.2 12.8h1.4v1.4h-1.4zM8.8 14.2h12.6v1.4h-12.6zM24.2 14.2h8.4v1.4h-8.4zM8.8 15.6h14v1.4h-14zM25.6 15.6h5.6v1.4h-5.6zM7.4 17h16.8v1.4h-16.8zM25.6 17h4.2v1.4h-4.2zM7.4 18.4h1.4v1.4h-1.4zM14.4 18.4h14v1.4h-14zM7.4 19.8h1.4v1.4h-1.4zM15.8 19.8h5.6v1.4h-5.6zM24.2 19.8h4.2v1.4h-4.2zM7.4 21.2h2.8v1.4h-2.8zM17.2 21.2h5.6v1.4h-5.6zM24.2 21.2h4.2v1.4h-4.2zM7.4 22.6h2.8v1.4h-2.8zM18.6 22.6h8.4v1.4h-8.4zM8.8 24h2.8v1.4h-2.8zM20 24h7v1.4h-7zM10.2 25.4h2.8v1.4h-2.8zM15.8 25.4h2.8v1.4h-2.8zM21.4 25.4h4.2v1.4h-4.2zM10.2 26.8h9.8v1.4h-9.8zM21.4 26.8h5.6v1.4h-5.6zM13 28.2h8.4v1.4h-8.4z";

export function QuotaDeepSeek({
  hasBalance,
  color,
}: {
  readonly hasBalance: boolean;
  readonly color: string;
}) {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className="size-6 shrink-0 overflow-visible">
      <circle cx="20" cy="20" r="17" fill="none" stroke="var(--line-strong)" strokeWidth="3" />
      {hasBalance ? (
        <circle data-quota-ring cx="20" cy="20" r="17" fill="none" stroke={color} strokeWidth="3" />
      ) : null}
      <path d={QUOTA_WHALE_PATH} fill={color} shapeRendering="crispEdges" />
    </svg>
  );
}
