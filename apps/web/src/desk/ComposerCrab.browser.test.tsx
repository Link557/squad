import { describe, expect, it, vi } from "vite-plus/test";
import { cdp } from "vite-plus/test/browser";

import "~/index.css";
import "./theme.css";
import "./crab.css";
import { act, fakeTimers, render } from "../../test/render";
import { ANTIGRAVITY_VOICE } from "./antigravityVoice";
import { ComposerCrab, HomeMascots } from "./ComposerCrab";
import type { ThreadCrabActivity } from "./crabActivity";
import { DEEPSEEK_VOICE } from "./deepseekVoice";
import { PixelMascotBadge } from "./SubagentMascot";

const OFFSET_STORAGE_KEY = "squad:mascot-offset-ratio";

/** A composer to sit the mascot on, with motion reduced and pointer capture stubbed; all undone on dispose. */
function composerStage(storedRatio?: string): Disposable & { readonly form: HTMLElement } {
  if (storedRatio === undefined) window.localStorage.removeItem(OFFSET_STORAGE_KEY);
  else window.localStorage.setItem(OFFSET_STORAGE_KEY, storedRatio);
  document.documentElement.dataset.reduceMotion = "true";
  const capture = vi.spyOn(HTMLElement.prototype, "setPointerCapture").mockImplementation(() => {});
  const shell = document.createElement("div");
  shell.dataset.slot = "composer-shell";
  shell.style.cssText = "width: 640px; padding-top: 80px;";
  const form = document.createElement("div");
  form.dataset.chatComposerForm = "true";
  form.style.cssText = "position: relative; height: 60px;";
  shell.append(form);
  document.body.append(shell);
  return {
    form,
    [Symbol.dispose]() {
      shell.remove();
      capture.mockRestore();
      delete document.documentElement.dataset.reduceMotion;
      window.localStorage.removeItem(OFFSET_STORAGE_KEY);
    },
  };
}

function pointer(target: Element, type: string, clientX: number, clientY: number): void {
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, clientX, clientY }),
  );
}

function boxes() {
  const sprite = document.querySelector(".crab-sprite-box")!.getBoundingClientRect();
  const label = document.querySelector(".composer-crab-label")!.getBoundingClientRect();
  return { sprite, label };
}

describe("Composer mascot landing", () => {
  it("gives all four pets independent flights on the empty home after the splash is gone", async () => {
    using stage = composerStage();
    stage.form.parentElement!.style.paddingTop = "320px";
    delete document.documentElement.dataset.reduceMotion;
    const splash = document.createElement("div");
    splash.id = "squad-splash";
    document.body.append(splash);
    using cleanup = new DisposableStack();
    cleanup.defer(() => splash.remove());
    await using screen = await render(<HomeMascots />, { container: stage.form, router: false });
    const actors = [...screen.container.querySelectorAll<HTMLElement>(".crab-actor")];
    expect(actors).toHaveLength(4);
    expect(actors.every((actor) => getComputedStyle(actor).visibility === "hidden")).toBe(true);
    await act(() => splash.remove());
    const durations = actors.map((actor) => {
      const travel = actor
        .getAnimations()
        .find((animation) => animation.id === "squad-mascot-travel");
      expect(travel).toBeDefined();
      return travel!.effect!.getComputedTiming().duration;
    });
    expect(new Set(durations).size).toBe(4);
    expect(actors.every((actor) => getComputedStyle(actor).visibility === "visible")).toBe(true);
  });

  it.each(["claude", "codex", "antigravity", "deepseek"] as const)(
    "%s arrives once on a blank home, lands on the composer and can be lifted again",
    async (mascot) => {
      using stage = composerStage("0.5");
      const { form } = stage;
      form.parentElement!.style.paddingTop = "320px";
      delete document.documentElement.dataset.reduceMotion;
      const view = (hasDraft: boolean) => (
        <ComposerCrab home draggable mascot={mascot} hasDraft={hasDraft} />
      );
      await using screen = await render(view(false), { container: form, router: false });
      const actor = form.querySelector<HTMLElement>(".crab-actor")!;
      const landing = () =>
        actor.getAnimations({ subtree: true }).filter((a) => a.id.startsWith("squad-mascot-"));
      const atRest = () => actor.getBoundingClientRect();
      const initial = landing();
      expect(initial.map((a) => a.id)).toEqual(["squad-mascot-travel", "squad-mascot-landing"]);
      for (const animation of initial) {
        animation.pause();
        animation.currentTime = 0;
      }
      expect(atRest().bottom).toBeLessThan(form.getBoundingClientRect().top - 100);
      for (const animation of initial) animation.finish();
      const resting = atRest();
      expect(resting.bottom).toBeCloseTo(form.getBoundingClientRect().top);
      expect(resting.left + resting.width / 2).toBeCloseTo(
        form.getBoundingClientRect().left + form.clientWidth / 2,
      );
      await screen.rerender(view(true));
      await screen.rerender(view(false));
      expect(landing()).toHaveLength(0);
      await act(() => {
        pointer(actor, "pointerdown", resting.x, resting.y);
        pointer(actor, "pointermove", resting.x + 40, resting.y - 120);
        pointer(actor, "pointerup", resting.x + 40, resting.y - 120);
      });
      const drop = landing();
      expect(drop).toHaveLength(2);
      for (const animation of drop) animation.finish();
      expect(atRest().left).toBeCloseTo(resting.left + 40);
      expect(atRest().bottom).toBeCloseTo(resting.bottom);
    },
  );

  it("respects reduced motion and restores the saved position after interrupted drags", async () => {
    using stage = composerStage("0.25");
    const { form } = stage;
    form.parentElement!.style.paddingTop = "320px";
    await using _screen = await render(
      <ComposerCrab home draggable mascot="codex" hasDraft={false} />,
      { container: form, router: false },
    );
    const actor = form.querySelector<HTMLElement>(".crab-actor")!;
    const home = actor.getBoundingClientRect();
    for (const end of ["pointercancel", "lostpointercapture"]) {
      await act(() => {
        pointer(actor, "pointerdown", home.x, home.y);
        pointer(actor, "pointermove", home.x + 350, home.y - 60);
        pointer(actor, end, home.x + 350, home.y - 60);
      });
      expect(actor.getAnimations({ subtree: true })).toHaveLength(0);
      expect(actor.getBoundingClientRect().left).toBeCloseTo(home.left);
      expect(actor.getBoundingClientRect().top).toBeCloseTo(home.top);
      expect(window.localStorage.getItem(OFFSET_STORAGE_KEY)).toBe("0.25");
    }
  });

  it("cancels an arrival if typing starts or the selected pet changes mid-flight", async () => {
    using stage = composerStage();
    const { form } = stage;
    form.parentElement!.style.paddingTop = "320px";
    delete document.documentElement.dataset.reduceMotion;
    const view = (mascot: "claude" | "deepseek", hasDraft: boolean, key: string) => (
      <ComposerCrab key={key} mascot={mascot} home draggable hasDraft={hasDraft} />
    );
    await using screen = await render(view("claude", false, "one"), {
      container: form,
      router: false,
    });
    const flight = () =>
      form.getAnimations({ subtree: true }).find((a) => a.id === "squad-mascot-travel");
    expect(flight()).toBeDefined();
    await screen.rerender(view("claude", true, "one"));
    expect(flight()).toBeUndefined();
    await screen.rerender(view("claude", false, "two"));
    expect(flight()).toBeDefined();
    await screen.rerender(view("deepseek", false, "two"));
    expect(flight()).toBeUndefined();
  });
});

describe("ComposerCrab speech", () => {
  it("lights the idle Codex bulb for a new suggestion and silences a different selected agent", async () => {
    using stage = composerStage();
    const view = (id?: string, mascot: "codex" | "antigravity" = "codex") => (
      <ComposerCrab
        mascot={mascot}
        hasDraft={false}
        suggestionId={id}
        suggestionMatchesMascot={mascot === "codex"}
      />
    );
    await using screen = await render(view(), { container: stage.form, router: false });
    await screen.rerender(view("run-1"));
    const bulb = stage.form.querySelector(".crab-suggestion-idea .cloud-idea-bulb");
    expect(bulb).not.toBeNull();
    expect(getComputedStyle(bulb!).display).not.toBe("none");
    await screen.rerender(view("run-1", "antigravity"));
    expect(stage.form.querySelector(".crab-suggestion-idea")).toBeNull();
    expect(
      stage.form.querySelector("[data-composer-crab]")?.getAttribute("data-composer-crab"),
    ).toBe("idle");
  });

  it.each(["codex", "deepseek"] as const)(
    "%s flips speech sides live while dragged",
    async (mascot) => {
      using stage = composerStage();
      const { form } = stage;
      await using _screen = await render(
        <ComposerCrab
          mascot={mascot}
          thread={{ state: "running", activity: { phase: "working" } }}
          hasDraft={false}
          draggable
        />,
        { container: form, router: false },
      );

      const whale = form.querySelector("svg[data-whale-tail]");
      if (mascot === "deepseek") {
        expect(whale?.getAttribute("data-whale-tail")).toBe("left");
        expect(form.getBoundingClientRect().top).toBeCloseTo(whale!.getBoundingClientRect().bottom);
        const verb = form.querySelector<HTMLElement>(".composer-crab-verb")!;
        expect(Object.keys(DEEPSEEK_VOICE)).toContain(verb.textContent?.replace(/…$/, ""));
        expect(getComputedStyle(verb).color.replaceAll(",", "")).toBe(
          getComputedStyle(verb).getPropertyValue("--desk-deepseek-accent").trim(),
        );
      }
      let { sprite, label } = boxes();
      expect(label.left).toBeGreaterThanOrEqual(sprite.right);

      const actor = document.querySelector(".crab-actor")!;
      const startX = sprite.left + sprite.width / 2;
      const y = sprite.top + sprite.height / 2;
      await act(() => {
        pointer(actor, "pointerdown", startX, y);
        pointer(actor, "pointermove", startX + 40, y);
        pointer(actor, "pointermove", startX + 520, y);
      });
      ({ sprite, label } = boxes());
      // Still held: the speech has already moved to the mascot's left.
      expect(label.right).toBeLessThanOrEqual(sprite.left);
      expect(label.width).toBeGreaterThan(0);
      if (mascot === "deepseek") {
        expect(whale?.getAttribute("data-whale-tail")).toBe("right");
        expect(["squint", "wide", "dizzy"]).toContain(whale?.getAttribute("data-whale-pose"));
      }

      await act(() => pointer(actor, "pointerup", startX + 520, y));
      ({ sprite, label } = boxes());
      expect(label.right).toBeLessThanOrEqual(sprite.left);
      expect(Number(window.localStorage.getItem(OFFSET_STORAGE_KEY))).toBeGreaterThan(0.9);

      // Back to the left half: the speech returns to the right.
      const backX = sprite.left + sprite.width / 2;
      await act(() => {
        pointer(actor, "pointerdown", backX, y);
        pointer(actor, "pointermove", backX - 40, y);
        pointer(actor, "pointermove", backX - 520, y);
        pointer(actor, "pointerup", backX - 520, y);
      });
      ({ sprite, label } = boxes());
      if (mascot === "deepseek") expect(whale?.getAttribute("data-whale-tail")).toBe("left");
      expect(label.left).toBeGreaterThanOrEqual(sprite.right);
    },
  );

  it("comes back where it was left, speech on the open side", async () => {
    using stage = composerStage("1");
    const { form } = stage;
    await using _screen = await render(
      <ComposerCrab
        mascot="claude"
        thread={{ state: "running", activity: { phase: "working" } }}
        hasDraft={false}
        draggable
      />,
      { container: form, router: false },
    );
    const { sprite, label } = boxes();
    const formBox = form.getBoundingClientRect();
    expect(sprite.right).toBeGreaterThan(formBox.right - 40);
    expect(label.right).toBeLessThanOrEqual(sprite.left);
  });

  it("renders the Antigravity four-color star with its own voice", async () => {
    using stage = composerStage();
    const { form } = stage;
    await using _screen = await render(
      <ComposerCrab
        mascot="antigravity"
        thread={{ state: "running", activity: { phase: "working" } }}
        hasDraft={false}
        draggable
      />,
      { container: form, router: false },
    );

    const svg = form.querySelector('svg[data-mascot="antigravity"]');
    expect(svg).not.toBeNull();
    const verb = form.querySelector(".composer-crab-verb")?.textContent ?? "";
    const normalized = verb.replace(/…$/, "");
    const allowed = new Set([
      ...Object.keys(ANTIGRAVITY_VOICE),
      ...Object.values(ANTIGRAVITY_VOICE),
    ]);
    expect(allowed.has(normalized)).toBe(true);
  });
});

describe("DeepSeek poses", () => {
  it("follows activity, celebrates a completed run for 1.5 seconds, and sleeps after 30 seconds", async () => {
    using stage = composerStage();
    using _timers = fakeTimers();
    const view = (thread: ThreadCrabActivity, hasDraft = false) => (
      <ComposerCrab mascot="deepseek" thread={thread} hasDraft={hasDraft} />
    );
    const pose = () =>
      stage.form.querySelector("svg[data-whale-pose]")?.getAttribute("data-whale-pose");
    const idle = { state: "idle" } as const;
    const work = { state: "running", activity: { phase: "thinking" } } as const;
    await using screen = await render(view(idle), { container: stage.form, router: false });
    expect(pose()).toBe("idle");
    await screen.rerender(view(idle, true));
    expect(pose()).toBe("look");
    const svg = stage.form.querySelector("svg")!;
    await act(() =>
      svg.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse" })),
    );
    expect(pose()).toBe("wave");
    await act(() =>
      svg.dispatchEvent(new PointerEvent("pointerout", { bubbles: true, pointerType: "mouse" })),
    );
    expect(pose()).toBe("look");
    for (const [toolName, expected] of [
      ["Read", "exploring"],
      ["Grep", "exploring"],
      ["Agent", "sorting"],
      ["Edit", "writing"],
    ] as const) {
      await screen.rerender(view({ state: "running", activity: { phase: "tool", toolName } }));
      expect(pose()).toBe(expected);
    }
    await screen.rerender(view({ state: "awaiting" }));
    expect(pose()).toBe("waiting");
    await screen.rerender(view(work));
    expect(pose()).toBe("thinking");
    await screen.rerender(view(idle));
    expect(pose()).toBe("cheer");
    await act(() => vi.advanceTimersByTime(1499));
    expect(pose()).toBe("cheer");
    await act(() => vi.advanceTimersByTime(1));
    expect(pose()).toBe("idle");
    await act(() => vi.advanceTimersByTime(28_500));
    expect(pose()).toBe("sleep");
    await screen.rerender(view(work));
    await screen.rerender(view({ state: "running", activity: { phase: "stopping" } }));
    expect(pose()).toBe("waiting");
    await screen.rerender(view(idle));
    expect(pose()).toBe("idle");
    await screen.rerender(view(work));
    await screen.rerender(view({ state: "error" }));
    expect(pose()).toBe("error");
    await screen.rerender(view(idle));
    expect(pose()).toBe("idle");
  });

  it("keeps the same whale and completion timer as the swap animation ends", async () => {
    using stage = composerStage();
    using _timers = fakeTimers();
    const view = (mascot: "deepseek" | "codex", state: "idle" | "running") => (
      <ComposerCrab mascot={mascot} thread={{ state }} hasDraft={false} />
    );
    await using screen = await render(view("codex", "running"), {
      container: stage.form,
      router: false,
    });
    await screen.rerender(view("deepseek", "running"));
    const whale = () => stage.form.querySelector("[data-whale-pose]");
    const entering = whale();
    expect(entering?.closest(".mascot-peek-in")).not.toBeNull();
    await screen.rerender(view("deepseek", "idle"));
    expect(whale()?.getAttribute("data-whale-pose")).toBe("cheer");
    await act(() => vi.advanceTimersByTime(400));
    expect(whale()).toBe(entering);
    expect(whale()?.closest(".mascot-peek-in")).toBeNull();
    expect(whale()?.getAttribute("data-whale-pose")).toBe("cheer");
    await act(() => vi.advanceTimersByTime(1100));
    expect(whale()?.getAttribute("data-whale-pose")).toBe("idle");
    await screen.rerender(view("codex", "idle"));
    expect(whale()?.closest("[inert]")).not.toBeNull();
  });

  it("rotates every eight seconds and keeps the selected voice when switching mascots mid-run", async () => {
    using stage = composerStage();
    using _timers = fakeTimers();
    const view = (mascot: "deepseek" | "antigravity") => (
      <ComposerCrab mascot={mascot} hasDraft={false} thread={{ state: "running" }} />
    );
    await using screen = await render(view("deepseek"), { container: stage.form, router: false });
    const word = () =>
      stage.form.querySelector(".composer-crab-verb")?.textContent?.replace(/…$/, "");
    const first = word();
    expect(Object.keys(DEEPSEEK_VOICE)).toContain(first);
    await act(() => vi.advanceTimersByTime(7999));
    expect(word()).toBe(first);
    await act(() => vi.advanceTimersByTime(1));
    expect(Object.keys(DEEPSEEK_VOICE)).toContain(word());
    expect(word()).not.toBe(first);
    await screen.rerender(view("antigravity"));
    expect(Object.keys(ANTIGRAVITY_VOICE)).toContain(word());
  });

  it("disables idle breathing and blinking for app and system motion preferences", async () => {
    using stage = composerStage();
    const root = document.documentElement;
    const session = cdp();
    const emulate = (value: string) =>
      session.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value }],
      });
    await emulate("no-preference");
    try {
      await using _screen = await render(<ComposerCrab mascot="deepseek" hasDraft={false} />, {
        container: stage.form,
        router: false,
      });
      const animations = () =>
        ["body", "frame", "blink"].map(
          (part) =>
            getComputedStyle(stage.form.querySelector(`[data-whale-${part}]`)!).animationName,
        );
      expect(animations()).toEqual(["none", "none", "none"]);
      delete root.dataset.reduceMotion;
      expect(animations()).toEqual(["crab-breathe", "whale-open-eyes", "whale-closed-eyes"]);
      await emulate("reduce");
      expect(animations()).toEqual(["none", "none", "none"]);
    } finally {
      await session.send("Emulation.setEmulatedMedia", { features: [] });
    }
  });

  it("uses the whale in a DeepSeek subagent badge", async () => {
    await using screen = await render(<PixelMascotBadge mascot="deepseek" size="sm" />, {
      router: false,
    });
    const badge = screen.container.querySelector('[data-subagent-mascot="deepseek"]');
    expect(badge?.querySelector('svg[data-whale-pose="thinking"]')).not.toBeNull();
  });
});
