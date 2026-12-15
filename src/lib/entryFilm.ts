/**
 * The entry film ("A Passing Glance", see docs/entry-film/SCRIPT.md): it
 * opens on Vicente, then one shot per line of his research, each carrying
 * its line on screen.
 *
 * The cut lives in src/data/entryFilm.json, which scripts/build-entry-film.mjs
 * also reads, so the page and the edit can never disagree on where a shot
 * starts.
 */
import film from "../data/entryFilm.json";

/** A shot in the cut: `length` seconds of `clip`, starting `from` seconds in, with its line. */
export type Shot = { clip: string; from: number; length: number; line: string; isNew?: boolean };

function parseShot(raw: { clip: string; from: number; length: number; line: string; isNew?: boolean }): Shot {
  if (!(raw.length > 0)) throw new Error(`entryFilm.json: ${raw.clip} has no length`);
  if (!raw.line?.trim()) throw new Error(`entryFilm.json: ${raw.clip} has no line`);
  return { clip: raw.clip, from: raw.from, length: raw.length, line: raw.line, isNew: raw.isNew === true };
}

const shots = film.shots.map(parseShot);
if (!shots[film.posterAt.shot]) throw new Error(`entryFilm.json: posterAt names no shot`);

export const ENTRY_FILM = {
  landscape: film.dir + film.files.landscape,
  /** A 9:16 cut that follows each shot's subject, for phones held upright. */
  portrait: film.dir + film.files.portrait,
  /** A still of `posterShot`, shown while the film loads and when motion is off. */
  poster: film.dir + film.files.poster,
  posterShot: film.posterAt.shot,
  shots,
};

/**
 * Which shot is on screen `seconds` into the film, and how visible its line
 * is: 0 at the cut, rising to 1 over `fade` seconds, falling back to 0 over
 * the last `fade` seconds before the next cut. Outside the film the nearest
 * shot holds.
 */
export function shotAt(list: Shot[], seconds: number, fade = 0.4): { index: number; opacity: number } {
  let start = 0;
  for (let index = 0; index < list.length; index++) {
    const end = start + list[index].length;
    if (seconds < end || index === list.length - 1) {
      const t = Math.min(Math.max(seconds, start), end);
      const opacity = Math.min(1, (t - start) / fade, (end - t) / fade);
      return { index, opacity: Math.max(0, opacity) };
    }
    start = end;
  }
  return { index: 0, opacity: 0 };
}
