import saliency from "./gazeSaliency.json";

export type GazeArtwork = {
  slug: keyof typeof saliency;
  /** Label for the picker button. */
  short: string;
  title: string;
  artist: string;
  year: string;
  image: string;
  /** Exact credit line required by the rights holders, shown under the image. */
  credit: string;
  study: { label: string; url: string };
};

/**
 * Artworks cleared for use:
 * - Giotto (public domain; listed in the PCfN Artwork Repository paper's
 *   permissions form for "Desperation").
 * - "Industrious Light": permission from the artist, the photographer and
 *   Mural Arts Philadelphia, on condition of this exact credit line
 *   (PCfN Artwork Repository paper, Psychology of Aesthetics, Creativity, and the Arts).
 */
export const GAZE_ARTWORKS: GazeArtwork[] = [
  {
    slug: "industrious-light",
    short: "Mural, Philadelphia",
    title: "Industrious Light: Baldwin Locomotive Works",
    artist: "Phillip Adams",
    year: "2019",
    image: "/images/artworks/industrious-light.webp",
    credit:
      "Industrious Light: Baldwin Locomotive Works © 2019 City of Philadelphia Mural Arts Program / Phillip Adams, 417 North 20th Street. Photo by Steve Weinik.",
    study: { label: "Murals and neighborhoods (Cities, 2026)", url: "https://doi.org/10.1016/j.cities.2026.107023" },
  },
  {
    slug: "giotto-desperation",
    short: "Giotto, Desperation",
    title: "The Seven Vices: Desperation",
    artist: "Giotto di Bondone",
    year: "c. 1306",
    image: "/images/artworks/giotto-desperation.webp",
    credit: "Giotto, Scrovegni Chapel, Padua. Public domain.",
    study: { label: "Slow-looking enhances aesthetic experience (2025)", url: "https://doi.org/10.1080/17439760.2025.2552793" },
  },
  {
    slug: "giotto-joachims-dream",
    short: "Giotto, Joachim's Dream",
    title: "Joachim's Dream",
    artist: "Giotto di Bondone",
    year: "c. 1303–05",
    image: "/images/artworks/giotto-joachims-dream.webp",
    credit: "Giotto, Scrovegni Chapel, Padua. Public domain.",
    study: { label: "Penn Center for Neuroaesthetics Artwork Repository (2025)", url: "https://doi.org/10.1037/aca0000755" },
  },
];

export const saliencyFor = (slug: GazeArtwork["slug"]) => saliency[slug];
