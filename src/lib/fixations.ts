/**
 * A reading scanpath for revealing text: where the eye lands and when.
 *
 * Readers move in saccades of about eight letters, so short words are taken
 * in together and long words get a fixation of their own. Each fixation
 * brings every word up to `upTo` into focus.
 */
export type Fixation = { upTo: number; at: number };

const SACCADE_LETTERS = 8;

export function planFixations(wordLengths: number[], { fixationMs }: { fixationMs: number }): Fixation[] {
  const plan: Fixation[] = [];
  let i = 0;
  while (i < wordLengths.length) {
    let span = wordLengths[i];
    let last = i;
    while (last + 1 < wordLengths.length && span + 1 + wordLengths[last + 1] <= SACCADE_LETTERS) {
      last += 1;
      span += 1 + wordLengths[last];
    }
    plan.push({ upTo: last, at: plan.length * fixationMs });
    i = last + 1;
  }
  return plan;
}
