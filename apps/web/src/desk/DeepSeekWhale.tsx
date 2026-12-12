import { useState } from "react";

import type { CrabFace } from "./Crab";
import type { CrabPose, ThreadCrabActivity } from "./crabActivity";
import { WHALE_FRAMES } from "./deepseekWhalePixels";
import type { CrabLabelSide } from "./useCrabDrag";

type WhalePose = Exclude<keyof typeof WHALE_FRAMES, "blink">;

function WhalePixels({
  pose,
  tail,
}: {
  readonly pose: WhalePose | "blink";
  readonly tail: CrabLabelSide;
}) {
  const frame = WHALE_FRAMES[pose];
  return [...frame.common, ...frame[tail]].map(([fill, path]) => (
    <path key={path} fill={fill} d={path} />
  ));
}

export function DeepSeekWhale({
  pose,
  activity,
  face,
  labelSide = "right",
  cheering = false,
  interactive = false,
}: {
  readonly pose: CrabPose;
  readonly activity?: ThreadCrabActivity["activity"];
  readonly face?: CrabFace | undefined;
  readonly labelSide?: CrabLabelSide;
  readonly cheering?: boolean;
  readonly interactive?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const tail = labelSide === "left" ? "right" : "left";
  let frame: WhalePose;
  if (face) frame = face;
  else if (cheering) frame = "cheer";
  else if (hovered) frame = "wave";
  else if (activity?.phase === "tool" && ["Agent", "Task"].includes(activity.toolName ?? "")) {
    frame = "sorting";
  } else if (pose === "look" && activity?.phase === "tool") frame = "exploring";
  else if (pose === "working") frame = "thinking";
  else frame = pose;

  return (
    <svg
      aria-hidden="true"
      data-mascot="deepseek"
      data-whale-pose={frame}
      data-whale-tail={tail}
      viewBox="-8 -4 66 43"
      width="78"
      height="51"
      shapeRendering="crispEdges"
      onPointerEnter={
        interactive ? (event) => setHovered(event.pointerType !== "touch") : undefined
      }
      onPointerLeave={interactive ? () => setHovered(false) : undefined}
    >
      <g data-whale-body>
        <g data-whale-frame>
          <WhalePixels pose={frame} tail={tail} />
        </g>
        {frame === "idle" && (
          <g data-whale-blink>
            <WhalePixels pose="blink" tail={tail} />
          </g>
        )}
      </g>
    </svg>
  );
}
