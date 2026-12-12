/** Sidebar quota labels: Claude uses a warm stove/woodpile metaphor; Codex uses a cool, rational signal/capacity metaphor. */
const QUOTA_LOW = 20;
export type QuotaFireInput = {
  failed?: boolean;
  available?: boolean | undefined;
  fiveHour?: number | null;
  weekly?: number | null;
};

export function quotaFireLabel({ failed, available, fiveHour, weekly }: QuotaFireInput): string {
  if (available === undefined) return failed ? "火光不明" : "生火中…";
  const five = fiveHour ?? null,
    week = weekly ?? null;
  if (!available || (five === null && week === null)) return "剩余额度";
  if (week !== null && week <= 0) return "柴已烧尽";
  if (five !== null && five <= 0) return "灶火暂歇";
  const fireLow = five !== null && five <= QUOTA_LOW;
  const pileLow = week !== null && week <= QUOTA_LOW;
  return fireLow ? (pileLow ? "柴火告急" : "快烧完了") : pileLow ? "余柴不多" : "柴火正旺";
}

export function quotaCodexLabel({ failed, available, fiveHour, weekly }: QuotaFireInput): string {
  if (available === undefined) return failed ? "信号丢失" : "探测中…";
  const five = fiveHour ?? null,
    week = weekly ?? null;
  if (!available || (five === null && week === null)) return "暂无读数";
  if (week !== null && week <= 0) return "配额归零";
  if (five !== null && five <= 0) return "链路冷却";
  const sessionLow = five !== null && five <= QUOTA_LOW;
  const weekLow = week !== null && week <= QUOTA_LOW;
  return sessionLow ? (weekLow ? "算力吃紧" : "余波渐弱") : weekLow ? "储量偏低" : "算力充沛";
}
