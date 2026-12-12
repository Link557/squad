/* oxlint-disable shadcn/no-unknown-classes -- custom animation classes defined in ./crab.css */
import { useEffect, useLayoutEffect, useState, type CSSProperties, type RefObject } from "react";
import { AGENT_DEFINITIONS, mascotDefinition, type ComposerMascot } from "./agents/registry";
import { useCrabDrag } from "./useCrabDrag";
import { crabActivity, type ThreadCrabActivity } from "./crabActivity";
import { useLocale, useMessages } from "gt-react";
import { isMascotWord, mascotWordGesture, mascotWordText, nextMascotWord } from "./mascotVoice";

const MASCOT_SWAP_DURATION_MS = 400;

export function HomeMascots() {
  return (
    <div data-home-mascots="" aria-hidden="true" className="mx-auto mb-5 flex w-full max-w-72">
      {AGENT_DEFINITIONS.map(({ mascotId }) => (
        <ComposerCrab key={mascotId} mascot={mascotId} home hasDraft={false} />
      ))}
    </div>
  );
}

/** draggable：吉祥物可以拖起来，松手后掉回输入框上方；说的话跟着它走，在哪边有空就放哪边 */
export function ComposerCrab({
  mascot = "claude",
  thread = { state: "idle" },
  hasDraft,
  rainbow,
  fast,
  draggable = false,
  home = false,
  activityTextRef,
  suggestionId,
  suggestionMatchesMascot = false,
}: {
  mascot?: ComposerMascot | undefined;
  fast?: boolean;
  rainbow?: boolean;
  thread?: ThreadCrabActivity | undefined;
  hasDraft: boolean;
  draggable?: boolean;
  home?: boolean;
  activityTextRef?: RefObject<string>;
  suggestionId?: string | undefined;
  suggestionMatchesMascot?: boolean;
}) {
  const { state, activity } = thread;
  const language = useLocale().startsWith("zh") ? "zh" : "en";
  const display = crabActivity(state, activity, useMessages());
  const {
    Sprite,
    landing,
    voiceColor,
    keepsFaceDuringSwap,
    usesSuggestionMotion = true,
  } = mascotDefinition(mascot);
  const { face, labelSide, slotRef, bodyRef, trackRef, handlers } = useCrabDrag({
    enabled: draggable,
    landing,
    enter: home && state === "idle" && !hasDraft,
  });
  const [shownMascot, setShownMascot] = useState<ComposerMascot>(mascot);
  const [mascotSwap, setMascotSwap] = useState<{
    readonly from: ComposerMascot;
    readonly seq: number;
  } | null>(null);
  const [rotation, setRotation] = useState(() => ({ word: nextMascotWord(mascot), changes: 0 }));
  if (mascot !== shownMascot) {
    setMascotSwap((previous) => ({
      from: shownMascot,
      seq: (previous?.seq ?? 0) + 1,
    }));
    setShownMascot(mascot);
    // The new mascot speaks from its own word list straight away.
    setRotation({ word: nextMascotWord(mascot), changes: 0 });
  }
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- clears the brief peek-behind swap layer once the CSS transition finishes
  useEffect(() => {
    if (!mascotSwap) return;
    const timer = setTimeout(() => setMascotSwap(null), MASCOT_SWAP_DURATION_MS);
    return () => clearTimeout(timer);
  }, [mascotSwap]);
  const [sleeping, setSleeping] = useState(false);
  const [expiredSuggestionId, setExpiredSuggestionId] = useState<string | undefined>(suggestionId);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- schedules timeout to end the brief suggestion idea animation
  useEffect(() => {
    if (!suggestionId) return;
    const timer = setTimeout(() => setExpiredSuggestionId(suggestionId), 880);
    return () => clearTimeout(timer);
  }, [suggestionId]);
  const [fastBurstEnded, setFastBurstEnded] = useState(true);
  const [seenFast, setSeenFast] = useState(fast);
  if (fast !== seenFast) {
    setSeenFast(fast);
    if (seenFast === false && fast === true) {
      setFastBurstEnded(false);
    } else if (!fast) {
      setFastBurstEnded(true);
    }
  }
  const runningSteps = fast === true && !fastBurstEnded;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- schedules timeout to end the brief fast-mode sprint burst
  useEffect(() => {
    if (!runningSteps) return;
    const timer = setTimeout(() => setFastBurstEnded(true), 680);
    return () => clearTimeout(timer);
  }, [runningSteps]);
  const canSleep = state === "idle" && !hasDraft;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- manages 30s idle timer before transitioning crab into sleep pose
  useEffect(() => {
    if (!canSleep) return;
    const timer = setTimeout(() => setSleeping(true), 30_000);
    return () => {
      clearTimeout(timer);
      setSleeping(false);
    };
  }, [canSleep]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- rotates spinner verb on an 8s interval while the thread is active
  useEffect(() => {
    if (!display.rotating) return;
    const timer = setInterval(
      () =>
        setRotation((previous) => ({
          word: nextMascotWord(mascot, previous.word),
          changes: previous.changes + 1,
        })),
      8_000,
    );
    return () => {
      clearInterval(timer);
      setRotation((previous) =>
        isMascotWord(mascot, previous.word)
          ? { word: nextMascotWord(mascot, previous.word), changes: 0 }
          : previous,
      );
    };
  }, [display.rotating, mascot]);
  const isSleeping = canSleep && sleeping;
  const pose =
    state === "idle" ? (hasDraft ? "look" : isSleeping ? "sleep" : "idle") : display.pose;
  const gesture =
    display.rotating && display.pose !== "thinking" && activity?.phase !== "responding"
      ? mascotWordGesture(mascot, rotation.word)
      : undefined;
  const showIdea = Boolean(
    suggestionId &&
    suggestionId !== expiredSuggestionId &&
    suggestionMatchesMascot &&
    !hasDraft &&
    state === "idle",
  );
  const visualPose = showIdea || gesture === "thinking" ? "thinking" : gesture ? "working" : pose;
  const shimmer = !rainbow && rotation.changes > 0 && rotation.changes % 4 === 0;
  const activityText = display.rotating
    ? `${mascotWordText(mascot, rotation.word, language)}…`
    : display.label;
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- mirrors derived activity text into caller-owned imperative ref
  useLayoutEffect(() => {
    if (activityTextRef) activityTextRef.current = activityText;
  }, [activityText, activityTextRef]);
  const OutgoingSprite = mascotSwap ? mascotDefinition(mascotSwap.from).Sprite : null;
  const spriteClass = mascotSwap
    ? "crab-sprite-box mascot-swap-stage"
    : showIdea && usesSuggestionMotion
      ? "crab-sprite-box crab-suggestion-idea"
      : runningSteps
        ? "crab-sprite-box crab-run"
        : "crab-sprite-box";
  return (
    <div
      className="composer-crab"
      data-composer-crab={visualPose}
      data-mascot={mascot}
      style={{ "--mascot-voice-color": voiceColor } as CSSProperties}
    >
      <div ref={slotRef} className="crab-slot">
        {/* The mascot and its speech move together; the speech sits on whichever side has room. */}
        <div
          ref={bodyRef}
          className={draggable ? "crab-actor crab-draggable" : "crab-actor"}
          data-label-side={labelSide}
          {...handlers}
        >
          <div ref={trackRef} className="crab-track">
            {fast && (runningSteps || display.rotating) && (
              <span
                key={runningSteps ? "start" : "task"}
                aria-hidden="true"
                className={runningSteps ? "crab-speed" : "crab-speed crab-speed-task"}
              >
                <i />
                <i />
                <i />
              </span>
            )}
            <div className={spriteClass}>
              {mascotSwap && OutgoingSprite ? (
                <div
                  key={`out-${mascotSwap.seq}`}
                  className="mascot-swap-actor mascot-peek-out"
                  aria-hidden="true"
                  inert
                >
                  <OutgoingSprite
                    rainbow={rainbow}
                    pose={visualPose}
                    gesture={gesture}
                    labelSide={labelSide}
                    thread={thread}
                  />
                </div>
              ) : null}
              <div
                key={mascot}
                className={mascotSwap ? "mascot-swap-actor mascot-peek-in" : undefined}
              >
                <Sprite
                  rainbow={rainbow}
                  pose={visualPose}
                  gesture={gesture}
                  face={!mascotSwap || keepsFaceDuringSwap ? face : undefined}
                  labelSide={labelSide}
                  thread={thread}
                  interactive
                />
              </div>
            </div>
          </div>
          <div
            className="composer-crab-label"
            aria-hidden="true"
            lang={language === "zh" ? "zh-CN" : "en"}
          >
            {display.rotating && (
              <span className="composer-crab-decoration">
                <span
                  key={rotation.changes}
                  className={`composer-crab-verb${shimmer ? " composer-crab-shimmer" : ""}`}
                >
                  {activityText}
                </span>
              </span>
            )}
            {!display.rotating && <span className="composer-crab-state">{activityText}</span>}
          </div>
        </div>
      </div>
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {display.label}
      </span>
    </div>
  );
}
