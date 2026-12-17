// The abstract patterns at the top of each email: one soft grid of dots, like a transit map seen from far, with a few
// dots picked out in orange to say what kind of email it is. Which email uses which pattern: docs/guides/emails.md.
// Dots are inline blocks, which Outlook on Windows does not size: there the hero is plain teal, which is fine.

import { LIGHT } from "./theme.ts";

export const HERO = { bg: "#002a33", fg: "#ffffff", soft: "#b9d3d6", line: "#14505c", dot: "#164d58", dotHi: "#2a6b76" } as const;

/**
 * - route: a route that turns a corner and arrives at a stop (invitations, welcome, access)
 * - arrival: a route that ends inside a ring (paid, approved, accepted, sent)
 * - pulse: rings spreading from one point (something is due or ends soon)
 * - break: a route cut by a gap, fading after it (late, paused, declined, failed)
 * - frame: a closed square with a keyhole (account and security)
 * - rise: columns climbing to a stop (summaries)
 */
export type PatternKind = "route" | "arrival" | "pulse" | "break" | "frame" | "rise";
export const PATTERN_KINDS: readonly PatternKind[] = ["route", "arrival", "pulse", "break", "frame", "rise"];

const ROWS = 6;
const COLS = 22;
// The accent mixed into the teal, for what fades: half, and a quarter.
const ACCENT_HALF = "#7a5f29";
const ACCENT_QUARTER = "#3d4530";

type Mark = "start" | "stop" | "on" | "half" | "quarter" | "halfStart" | "empty";
type Marks = Map<string, Mark>;

const key = (r: number, c: number) => `${r},${c}`;
const distance = (r: number, c: number, r0: number, c0: number) => Math.hypot(c - c0, r - r0);

function route(): Marks {
  const m: Marks = new Map();
  for (let c = 1; c <= 9; c++) m.set(key(4, c), "on");
  for (let r = 1; r <= 4; r++) m.set(key(r, 9), "on");
  for (let c = 9; c <= 17; c++) m.set(key(1, c), "on");
  m.set(key(4, 1), "start");
  m.set(key(1, 17), "stop");
  return m;
}

function arrival(): Marks {
  const m: Marks = new Map();
  for (let c = 1; c <= 13; c++) m.set(key(3, c), "on");
  m.set(key(3, 1), "start");
  for (let r = 0; r < ROWS; r++) for (let c = 13; c < COLS; c++) {
    const d = distance(r, c, 3, 17);
    if (d >= 1.6 && d <= 2.4) m.set(key(r, c), "on");
  }
  m.set(key(3, 17), "stop");
  return m;
}

function pulse(): Marks {
  const m: Marks = new Map();
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const d = distance(r, c, 3, 16);
    if (d >= 1.6 && d <= 2.4) m.set(key(r, c), "on");
    else if (d >= 3.4 && d <= 4.2) m.set(key(r, c), "half");
    else if (d >= 5.2 && d <= 6) m.set(key(r, c), "quarter");
  }
  m.set(key(3, 16), "stop");
  return m;
}

function broken(): Marks {
  const m: Marks = new Map();
  for (let c = 1; c <= 9; c++) m.set(key(3, c), "on");
  m.set(key(3, 1), "start");
  m.set(key(3, 10), "empty");
  m.set(key(3, 11), "empty");
  m.set(key(2, 10), "empty");
  m.set(key(4, 11), "empty");
  for (let c = 12; c <= 19; c++) m.set(key(3, c), "half");
  m.set(key(3, 20), "halfStart");
  return m;
}

function frame(): Marks {
  const m: Marks = new Map();
  for (let c = 12; c <= 18; c++) {
    m.set(key(0, c), "on");
    m.set(key(5, c), "on");
  }
  for (let r = 0; r <= 5; r++) {
    m.set(key(r, 12), "on");
    m.set(key(r, 18), "on");
  }
  // The keyhole, in the middle of the square.
  m.set(key(2, 15), "stop");
  m.set(key(3, 15), "on");
  return m;
}

function rise(): Marks {
  const m: Marks = new Map();
  const columns: Array<[number, number]> = [[3, 1], [6, 2], [9, 2], [12, 3], [15, 4], [18, 6]];
  for (const [c, height] of columns) for (let r = ROWS - 1; r > ROWS - 1 - height; r--) m.set(key(r, c), "on");
  m.set(key(0, 18), "stop");
  return m;
}

const BUILD: Record<PatternKind, () => Marks> = { route, arrival, pulse, break: broken, frame, rise };

const dot = (size: number, color: string, extra = "") =>
  `<span style="display:inline-block;width:${size}px;height:${size}px;border-radius:${Math.ceil(size / 2) + 3}px;background-color:${color};vertical-align:middle;${extra}"></span>`;

export function pattern(kind: PatternKind): string {
  const marks = BUILD[kind]();
  const body: string[] = [];
  for (let r = 0; r < ROWS; r++) {
    const tds: string[] = [];
    for (let c = 0; c < COLS; c++) {
      const mark = marks.get(key(r, c));
      let inner = "";
      if (mark === "start") inner = dot(6, "transparent", `border:3px solid ${LIGHT.accent};`);
      else if (mark === "halfStart") inner = dot(6, "transparent", `border:3px solid ${ACCENT_HALF};`);
      else if (mark === "stop") inner = dot(12, LIGHT.accent);
      else if (mark === "on") inner = dot(5, LIGHT.accent);
      else if (mark === "half") inner = dot(5, ACCENT_HALF);
      else if (mark === "quarter") inner = dot(5, ACCENT_QUARTER);
      else if (mark !== "empty") {
        // Closer to the top right, a little larger and lighter.
        const d = Math.hypot((COLS - 1 - c) / COLS, r / ROWS);
        inner = d < 0.45 ? dot(4, HERO.dotHi) : dot(d < 0.8 ? 3 : 2, HERO.dot);
      }
      tds.push(`<td align="center" height="18" style="height:18px;font-size:0;line-height:0;">${inner}</td>`);
    }
    body.push(`<tr>${tds.join("")}</tr>`);
  }
  // Fixed layout keeps every column the same width, whatever is in it.
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="table-layout:fixed;" aria-hidden="true">${body.join("")}</table>`;
}
