import { useId, type SVGProps } from "react";

const LEFT_PUZZLE_FILL =
  "M1.6 3.6H5.9A0.9 0.9 0 0 1 6.8 4.5V7.15A1.25 1.25 0 1 1 6.8 9.65V12.3A0.9 0.9 0 0 1 5.9 13.2H4.7A1.1 1.1 0 1 0 2.5 13.2H1.6A1.2 1.2 0 0 1 0.4 12V4.8A1.2 1.2 0 0 1 1.6 3.6Z";
const RIGHT_PUZZLE_FILL =
  "M8.75 3.6H10.75A1.3 1.3 0 1 1 13.35 3.6H14.4A1.2 1.2 0 0 1 15.6 4.8V12A1.2 1.2 0 0 1 14.4 13.2H13.35A1.3 1.3 0 1 1 10.75 13.2H8.75A0.8 0.8 0 0 1 7.95 12.4V10.35A1.95 1.95 0 1 0 7.95 6.45V4.4A0.8 0.8 0 0 1 8.75 3.6Z";

const MASK_VISIBLE = "white";
const MASK_CUTOUT = "black";
const PIECE_ORANGE = "#EE7D48";
const PIECE_EYES = "#2C221F";
const PIECE_BLUE = "#0062F8";
const PIECE_TERMINAL = "#FFFFFF";

/** 16×16 monochrome currentColor interlocking two-piece Squad puzzle glyph with transparent seam and eyes + >_. */
export function SquadGlyph(props: SVGProps<SVGSVGElement>) {
  const maskId = useId();
  return (
    <svg {...props} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <mask id={maskId}>
          <rect width="16" height="16" fill={MASK_VISIBLE} />
          <rect x="1.85" y="7" width="1.15" height="2.35" rx="0.45" fill={MASK_CUTOUT} />
          <rect x="4.3" y="7" width="1.15" height="2.35" rx="0.45" fill={MASK_CUTOUT} />
          <path
            d="M10.8 7.05L12.35 8.2L10.8 9.35"
            stroke={MASK_CUTOUT}
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M13 9.55H14.5" stroke={MASK_CUTOUT} strokeWidth="1.1" strokeLinecap="round" />
        </mask>
      </defs>
      <g fill="currentColor" mask={`url(#${maskId})`}>
        <path d={LEFT_PUZZLE_FILL} />
        <path d={RIGHT_PUZZLE_FILL} />
      </g>
    </svg>
  );
}

/** Full-color Squad puzzle mark for standalone page headers. */
export function SquadColorGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="167 243 920 759" fill="none" xmlns="http://www.w3.org/2000/svg">
      <g>
        <path
          fill={PIECE_ORANGE}
          d="M197 390H588A30 30 0 0 1 618 420V551A12.6 12.6 0 0 0 638.2 561A74 74 0 1 1 638.2 679A12.6 12.6 0 0 0 618 689V825A30 30 0 0 1 588 855H461.5A8 8 0 0 1 454.4 843.2A73 73 0 1 0 325.6 843.2A8 8 0 0 1 318.5 855H197A30 30 0 0 1 167 825V420A30 30 0 0 1 197 390Z"
        />
        <rect x="284" y="556" width="57" height="73" rx="10" fill={PIECE_EYES} />
        <rect x="464" y="556" width="57" height="73" rx="10" fill={PIECE_EYES} />
      </g>
      <g>
        <path
          fill={PIECE_BLUE}
          d="M661 390H743.1A14 14 0 0 0 755.6 369.6A87 87 0 1 1 910.4 369.6A14 14 0 0 0 922.9 390H1057A30 30 0 0 1 1087 420V825A30 30 0 0 1 1057 855H922.9A14 14 0 0 0 910.4 875.4A87 87 0 1 1 755.6 875.4A14 14 0 0 0 743.1 855H661A30 30 0 0 1 631 825V689A86.5 86.5 0 1 0 631 551V420A30 30 0 0 1 661 390Z"
        />
        <path
          d="M824 548L890 591L824 634M926 639H1001"
          fill="none"
          stroke={PIECE_TERMINAL}
          strokeWidth="24"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
