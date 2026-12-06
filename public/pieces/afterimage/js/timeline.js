/**
 * Pure timing for Afterimage: the ring of past camera frames, the crop to a
 * 4:3 picture, and the programme that changes channel.
 * No DOM and no WebGL here, so it runs under node --test.
 */

/**
 * Ring of `capacity` frame slots (texture array layers).
 * push() returns the slot to write the newest frame into.
 * The shader turns a delay in frames into a slot from `head` and `count`.
 */
export function createFrameRing(capacity) {
  const ring = {
    capacity,
    head: -1,
    count: 0,
    push() {
      ring.head = (ring.head + 1) % capacity;
      ring.count = Math.min(ring.count + 1, capacity);
      return ring.head;
    },
  };
  return ring;
}

/** Centred crop of a srcW × srcH image to the given aspect (width / height). */
export function coverCrop(srcW, srcH, aspect) {
  if (srcW / srcH > aspect) {
    const sw = Math.round(srcH * aspect);
    return { sx: Math.round((srcW - sw) / 2), sy: 0, sw, sh: srcH };
  }
  const sh = Math.round(srcW / aspect);
  return { sx: 0, sy: Math.round((srcH - sh) / 2), sw: srcW, sh };
}

/**
 * Channel programme: changes channel every `dwellMs` unless held.
 * at(now) → { index, settle } where settle runs 0 → 1 over `rollMs`
 * after each change (the picture rolls while it settles).
 */
export function createProgramme({ count, dwellMs, rollMs, now }) {
  let index = 0;
  let changedAt = now; // last channel change: drives the roll
  let dwellFrom = now; // start of the current dwell
  let hold = false;

  const go = (i, t) => {
    index = ((i % count) + count) % count;
    changedAt = dwellFrom = t;
  };

  return {
    at(t) {
      if (!hold && t - dwellFrom >= dwellMs) go(index + 1, t);
      return { index, settle: Math.min(1, (t - changedAt) / rollMs) };
    },
    next: (t) => go(index + 1, t),
    prev: (t) => go(index - 1, t),
    go,
    /** Hold the channel; on release the current channel gets a full dwell. */
    setHold(on, t) {
      hold = on;
      if (!on) dwellFrom = t;
    },
    get held() {
      return hold;
    },
  };
}
