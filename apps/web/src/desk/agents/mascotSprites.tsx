import { useEffect, useState } from "react";

import { CodexCloud } from "../CodexCloud";
import { Crab, type CrabFace } from "../Crab";
import { DeepSeekWhale } from "../DeepSeekWhale";
import { GeminiStar } from "../GeminiStar";
import type { CrabPose, ThreadCrabActivity } from "../crabActivity";
import type { CrabGesture } from "../crabGestures";
import type { CrabLabelSide } from "../useCrabDrag";

export interface MascotSpriteProps {
  readonly pose: CrabPose;
  readonly gesture?: CrabGesture | undefined;
  readonly face?: CrabFace | undefined;
  readonly rainbow?: boolean | undefined;
  readonly labelSide?: CrabLabelSide | undefined;
  readonly thread?: ThreadCrabActivity | undefined;
  readonly interactive?: boolean | undefined;
}

export function CrabSprite({ pose, face, rainbow, gesture }: MascotSpriteProps) {
  return (
    <Crab
      pose={face ? "idle" : pose}
      face={face}
      rainbow={rainbow}
      gesture={face ? undefined : gesture}
    />
  );
}

export function CloudSprite({ pose, face, rainbow }: MascotSpriteProps) {
  return <CodexCloud pose={face ? "idle" : pose} face={face} rainbow={rainbow} />;
}

export function StarSprite({ pose, face, rainbow }: MascotSpriteProps) {
  return <GeminiStar pose={face ? "idle" : pose} face={face} rainbow={rainbow} />;
}

function useWhaleCheer(thread: ThreadCrabActivity | undefined): boolean {
  const state = thread?.state ?? null;
  const stopping = thread?.activity?.phase === "stopping";
  const [turn, setTurn] = useState(() => ({
    state,
    stopping,
    running: state === "running",
    stopped: stopping,
    cheering: false,
  }));
  if (turn.state !== state || turn.stopping !== stopping) {
    const inProgress = state === "running" || state === "awaiting";
    setTurn({
      state,
      stopping,
      running: inProgress && (state === "running" || turn.running),
      stopped: inProgress && (stopping || turn.stopped),
      cheering: state === "idle" && turn.running && !turn.stopped,
    });
  }

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- ends the completion pose when its display timer elapses
  useEffect(() => {
    if (!turn.cheering) return;
    const timer = setTimeout(() => setTurn((previous) => ({ ...previous, cheering: false })), 1500);
    return () => clearTimeout(timer);
  }, [turn.cheering]);
  return turn.cheering;
}

export function WhaleSprite({ pose, face, labelSide, thread, interactive }: MascotSpriteProps) {
  const cheering = useWhaleCheer(interactive ? thread : undefined);
  return (
    <DeepSeekWhale
      pose={pose}
      face={face}
      labelSide={labelSide ?? "right"}
      activity={thread?.activity}
      cheering={cheering}
      interactive={interactive ?? false}
    />
  );
}
