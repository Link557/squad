import { expect, it } from "vite-plus/test";

import { brandSquadTranslations } from "./brandCopy";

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
