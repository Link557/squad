import { describe, expect, it } from "vite-plus/test";

import { quotaCodexLabel, quotaFireLabel } from "./quotaFire";

describe("quotaFireLabel", () => {
  it("maps Claude stove/woodpile thresholds cleanly", () => {
    expect(quotaFireLabel({})).toBe("生火中…");
    expect(quotaFireLabel({ failed: true })).toBe("火光不明");
    expect(quotaFireLabel({ available: false })).toBe("剩余额度");
    expect(quotaFireLabel({ available: true, fiveHour: 80, weekly: 60 })).toBe("柴火正旺");
    expect(quotaFireLabel({ available: true, fiveHour: 15, weekly: 60 })).toBe("快烧完了");
    expect(quotaFireLabel({ available: true, fiveHour: 80, weekly: 15 })).toBe("余柴不多");
    expect(quotaFireLabel({ available: true, fiveHour: 10, weekly: 10 })).toBe("柴火告急");
    expect(quotaFireLabel({ available: true, fiveHour: 0, weekly: 50 })).toBe("灶火暂歇");
    expect(quotaFireLabel({ available: true, fiveHour: 50, weekly: 0 })).toBe("柴已烧尽");
  });
});

describe("quotaCodexLabel", () => {
  it("maps Codex rational signal/capacity thresholds cleanly", () => {
    expect(quotaCodexLabel({})).toBe("探测中…");
    expect(quotaCodexLabel({ failed: true })).toBe("信号丢失");
    expect(quotaCodexLabel({ available: false })).toBe("暂无读数");
    expect(quotaCodexLabel({ available: true, fiveHour: 80, weekly: 60 })).toBe("算力充沛");
    expect(quotaCodexLabel({ available: true, fiveHour: 15, weekly: 60 })).toBe("余波渐弱");
    expect(quotaCodexLabel({ available: true, fiveHour: 80, weekly: 15 })).toBe("储量偏低");
    expect(quotaCodexLabel({ available: true, fiveHour: 10, weekly: 10 })).toBe("算力吃紧");
    expect(quotaCodexLabel({ available: true, fiveHour: 0, weekly: 50 })).toBe("链路冷却");
    expect(quotaCodexLabel({ available: true, fiveHour: 50, weekly: 0 })).toBe("配额归零");
  });
});
