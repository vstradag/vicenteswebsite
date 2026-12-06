/**
 * Where to put a floating card so it covers as little as possible of what
 * must stay visible (the 3D character, the header). Pure: called every frame
 * with the latest on-screen boxes.
 */
export type Rect = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };
export type Point = { x: number; y: number };

const MARGIN = 24;
const GAP = 28;

export const overlapArea = (a: Rect, b: Rect) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

const clampInto = (view: Size, card: Size, p: Point): Point => ({
  x: Math.min(Math.max(p.x, MARGIN), Math.max(MARGIN, view.w - card.w - MARGIN)),
  y: Math.min(Math.max(p.y, MARGIN), Math.max(MARGIN, view.h - card.h - MARGIN)),
});

const covered = (p: Point, card: Size, avoid: Rect[]) =>
  avoid.reduce((sum, r) => sum + overlapArea({ x: p.x, y: p.y, w: card.w, h: card.h }, r), 0);

/** Spots worth trying: beside, above and below each box, and the four corners. */
function candidates(view: Size, card: Size, avoid: Rect[]): Point[] {
  const spots: Point[] = [
    { x: view.w, y: view.h },
    { x: 0, y: view.h },
    { x: view.w, y: 0 },
    { x: 0, y: 0 },
  ];
  for (const r of avoid) {
    const midY = r.y + r.h / 2 - card.h / 2;
    const midX = r.x + r.w / 2 - card.w / 2;
    spots.push(
      { x: r.x + r.w + GAP, y: midY },
      { x: r.x - card.w - GAP, y: midY },
      { x: midX, y: r.y + r.h + GAP },
      { x: midX, y: r.y - card.h - GAP },
      { x: r.x + r.w + GAP, y: view.h },
      { x: r.x - card.w - GAP, y: view.h }
    );
  }
  return spots.map((p) => clampInto(view, card, p));
}

export function placeCard(view: Size, avoid: Rect[], card: Size, prev: Point | null): Point {
  // Stay put while the current spot is still free: no jitter.
  if (prev) {
    const kept = clampInto(view, card, prev);
    if (kept.x === prev.x && kept.y === prev.y && covered(prev, card, avoid) === 0) return prev;
  }
  let best: Point | null = null;
  let bestScore = Infinity;
  for (const p of candidates(view, card, avoid)) {
    // Covering something costs far more than moving the card.
    const travel = prev ? Math.hypot(p.x - prev.x, p.y - prev.y) : 0;
    const score = covered(p, card, avoid) * 10 + travel;
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best ?? clampInto(view, card, { x: view.w, y: view.h });
}
