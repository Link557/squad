import { describe, expect, it } from "vite-plus/test";

import { brandSquadCopy, brandSquadTranslations } from "./brandCopy";

describe("brandSquadCopy", () => {
  it("rewrites user-facing T3 Code and T3Code brand names to Squad", () => {
    expect(brandSquadCopy("欢迎使用 T3 Code")).toBe("欢迎使用 Squad");
    expect(brandSquadCopy("T3 Code (Beta) 已就绪")).toBe("Squad 已就绪");
    expect(brandSquadCopy("Restart T3Code to finish updating.")).toBe(
      "Restart Squad to finish updating.",
    );
  });

  it("preserves URLs, protocol links, and internal package names", () => {
    expect(
      brandSquadCopy(
        "详见 https://github.com/pingdotgg/t3code 与 @t3tools/contracts，重开 T3 Code",
      ),
    ).toBe("详见 https://github.com/pingdotgg/t3code 与 @t3tools/contracts，重开 Squad");
    expect(brandSquadCopy("Open t3code://thread/123 in T3 Code")).toBe(
      "Open t3code://thread/123 in Squad",
    );
  });

  it("recursively rewrites nested GT translation catalogs", () => {
    expect(
      brandSquadTranslations({
        a: "欢迎使用 T3 Code",
        b: ["打开 ", { c: "T3 Code (Beta) 设置" }],
        n: 42,
      }),
    ).toEqual({
      a: "欢迎使用 Squad",
      b: ["打开 ", { c: "Squad 设置" }],
      n: 42,
    });
  });
});
