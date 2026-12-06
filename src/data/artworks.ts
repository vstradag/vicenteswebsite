/**
 * Registered pieces for /artwork/:slug, in menu order: the menu title and
 * the iframe's accessible title. Where each piece loads from lives in
 * ArtworkPiece.tsx.
 */
const ARTWORKS = {
  "super-tension": { title: "Super tension", frameTitle: "Super tension — interactive gaze" },
  afterimage: { title: "Afterimage", frameTitle: "Afterimage — live camera delay, after Steina" },
} as const;

export type ArtworkSlug = keyof typeof ARTWORKS;

export const ARTWORK_SLUGS = Object.keys(ARTWORKS) as ArtworkSlug[];

export function isArtworkSlug(s: string): s is ArtworkSlug {
  return Object.prototype.hasOwnProperty.call(ARTWORKS, s);
}

export function getArtworkTitle(slug: ArtworkSlug): string {
  return ARTWORKS[slug].title;
}

export function getArtworkFrameTitle(slug: ArtworkSlug): string {
  return ARTWORKS[slug].frameTitle;
}
