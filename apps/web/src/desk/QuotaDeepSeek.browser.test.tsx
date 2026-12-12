import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "~/index.css";
import "./theme.css";
import { render } from "../../test/render";
import { BalanceQuotaBlock } from "./agents/AgentQuotaBlock";
import { AGENTS } from "./agents/registry";

it("colors a whole ring by the amount and keeps the last balance after a failure", async () => {
  const balance = { currency: "CNY", total: 48.2, available: true };
  await using screen = await render(
    <BalanceQuotaBlock
      quota={AGENTS.deepseek.quota}
      reading={{ status: "ready", balance }}
      density="full"
    />,
    { router: false },
  );
  const block = screen.container.querySelector("[data-agent-quota]");
  const ring = () => block?.querySelector("[data-quota-ring]");
  expect(block?.textContent).toBe("海水充盈余额 ¥48.20");
  expect(ring()?.getAttribute("stroke")).toBe("var(--desk-deepseek-accent)");
  // A whole ring: the balance is an amount, not a share.
  expect(ring()?.getAttribute("stroke-dasharray")).toBeNull();

  await screen.rerender(
    <BalanceQuotaBlock
      quota={AGENTS.deepseek.quota}
      reading={{ status: "error", balance: { ...balance, total: 5 } }}
      density="full"
    />,
  );
  expect(block?.textContent).toBe("声呐失联余额 ¥5.00");
  expect(ring()?.getAttribute("stroke")).toBe("var(--warning)");
  await screen.getByRole("img", { name: /声呐失联/ }).hover();
  await expect.element(page.getByText(/暂时无法查询余额/)).toBeVisible();

  await screen.rerender(
    <BalanceQuotaBlock
      quota={AGENTS.deepseek.quota}
      reading={{ status: "ready", balance: { ...balance, total: 2 } }}
      density="icon"
    />,
  );
  expect(block?.textContent).toBe("");
  expect(ring()?.getAttribute("stroke")).toBe("var(--error)");
  expect(block?.getAttribute("aria-label")).toContain("总余额 ¥2.00");
});
