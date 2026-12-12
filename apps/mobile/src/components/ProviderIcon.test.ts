import * as NodeModule from "node:module";

import { getProviderClient } from "@t3tools/client-runtime/provider-clients";
import { expect, it } from "vite-plus/test";

const require = NodeModule.createRequire(import.meta.url);
const requireFromReactNative = NodeModule.createRequire(
  require.resolve("react-native/package.json"),
);
const normalizeColor = requireFromReactNative("@react-native/normalize-colors") as (
  color: string,
) => number | null;

it("provides native DeepSeek icon colors in both themes", () => {
  const icon = getProviderClient("deepseek")!.icon!;
  expect(normalizeColor(icon.fill.light)).toBe(0x4d6bfeff);
  expect(normalizeColor(icon.fill.dark)).toBe(0x7c92ffff);
});
