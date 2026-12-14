/**
 * The entry film ("A Passing Glance", see docs/entry-film/SCRIPT.md) and the
 * index of research strands that follows it.
 *
 * The cut lives in src/data/entryFilm.json, which scripts/build-entry-film.mjs
 * also reads, so the page and the edit can never disagree on where a shot
 * starts.
 */
import film from "../data/entryFilm.json";

export type StrandId = "museums" | "eye-tracking" | "fashion" | "digital-health";

export type Strand = { id: StrandId; label: string; isNew?: boolean };

/** A shot in the cut: `length` seconds of `clip`, starting `from` seconds in. */
export type Shot = { clip: string; from: number; length: number; strand: StrandId | null };

export const STRANDS: Strand[] = [
  { id: "museums", label: "Museums" },
  { id: "eye-tracking", label: "Eye tracking" },
  { id: "fashion", label: "Fashion", isNew: true },
  { id: "digital-health", label: "Digital health" },
];

const STRAND_IDS = new Set<string>(STRANDS.map((s) => s.id));

function parseShot(raw: { clip: string; from: number; length: number; strand: string | null }): Shot {
  if (raw.strand !== null && !STRAND_IDS.has(raw.strand)) {
    throw new Error(`entryFilm.json: unknown strand "${raw.strand}" in ${raw.clip}`);
  }
  if (!(raw.length > 0)) throw new Error(`entryFilm.json: ${raw.clip} has no length`);
  return { ...raw, strand: raw.strand as StrandId | null };
}

export const ENTRY_FILM = {
  landscape: film.dir + film.files.landscape,
  /** A 9:16 cut that follows each shot's subject, for phones held upright. */
  portrait: film.dir + film.files.portrait,
  poster: film.dir + film.files.poster,
  shots: film.shots.map(parseShot),
};

/** The strand of the shot on screen at `seconds` into the film. */
export function strandAt(shots: Shot[], seconds: number): StrandId | null {
  let end = 0;
  for (const shot of shots) {
    end += shot.length;
    if (seconds < end) return shot.strand;
  }
  return shots.length ? shots[shots.length - 1].strand : null;
}

/** "Sydney, Australia | Tuesday, December 15, 2026": the place, and the date there. */
export function dateLine(date: Date, place: string, timeZone: string): string {
  const day = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone,
  }).format(date);
  return `${place} | ${day}`;
}
