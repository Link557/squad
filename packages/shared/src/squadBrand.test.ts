import { describe, expect, it } from "vite-plus/test";

import { brandSquadCopy } from "./squadBrand.ts";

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

  it("keeps technical identifiers and Squad deep links intact", () => {
    expect(
      brandSquadCopy("T3CODE_HOME /tmp/t3code/src myT3CodeProject squad://thread/T3Code"),
    ).toBe("T3CODE_HOME /tmp/t3code/src myT3CodeProject squad://thread/T3Code");
  });
});
