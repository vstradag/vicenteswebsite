/**
 * The About section as questions. Each question opens onto its answer and
 * links to the published work (DOIs from publications.js) or to the parts
 * of this site that show it.
 *
 * Facts come from vicenteKnowledge.js (the CV) and publications.js; keep
 * them in step when either changes.
 *
 * To add a video to a question, put the file in public/videos/about/ and set
 * `video: { src: "/videos/about/<file>.mp4", poster: "/videos/about/<file>.jpg", caption: "…" }`.
 */
export type AboutLink = { label: string; href: string };

export type AboutQuestion = {
  id: string;
  question: string;
  /** The introductory chunk, always visible under the question. */
  intro: string;
  /** What opens when the question is chosen. */
  answer: string;
  links: AboutLink[];
  video?: { src: string; poster?: string; caption: string };
};

export const ABOUT_QUESTIONS: AboutQuestion[] = [
  {
    id: "art",
    question: "What happens to us when we look at art?",
    intro: "I study how aesthetic experiences shape cognition, wellbeing and health.",
    answer:
      "Aesthetic experience is more than liking or beauty. With colleagues at the Penn Center for Neuroaesthetics I map its other impacts, such as immersion, being moved, or seeing something in a new way, and people agree on beauty far more than on these deeper effects. Time matters too: guided slow looking at museum objects deepened compassion, enrapturement and beauty.",
    links: [
      { label: "Slow-looking enhances aesthetic experience (2025)", href: "https://doi.org/10.1080/17439760.2025.2552793" },
      { label: "Art in museums and through digital media (2025)", href: "https://doi.org/10.1038/s41598-025-93630-0" },
    ],
  },
  {
    id: "eyes",
    question: "What do your eyes give away?",
    intro: "My technical expertise is eye tracking and the cognitive mechanisms that drive gaze behaviour.",
    answer:
      "Where we look, and for how long, shows what holds our attention. I take eye trackers out of the lab and into galleries such as the Barnes Foundation and the State Library of New South Wales, where a crowded salon hang turned looking into quick glances. At the desk I model gaze as a time series and predict where people will look in an artwork.",
    links: [
      { label: "The embodied gaze (2020)", href: "https://doi.org/10.1080/10645578.2020.1750271" },
      { label: "The return of the salon hang (2026)", href: "https://doi.org/10.1080/09647775.2025.2609543" },
      { label: "Try the Eye lab", href: "#eyelab" },
    ],
  },
  {
    id: "health",
    question: "Can a screen make us healthier?",
    intro: "I'm interested in how digital and interactive technologies can promote healthier habits at scale.",
    answer:
      "I lead a two-year SECIHTI project (2026–2027) that uses augmented reality to share evidence-based information on preventing diet-related illness in Villa Victoria, Mexico. With an Annenberg and Penn Medicine grant, we piloted AR messages for vaccine communication in underserved communities. And art is part of wellbeing: public murals in Philadelphia moved people differently by neighbourhood.",
    links: [
      { label: "Murals and neighborhoods (2025)", href: "https://doi.org/10.2139/ssrn.5177490" },
      { label: "Art therapy masks and PTSS (2024)", href: "https://doi.org/10.1038/s41598-024-57128-5" },
    ],
  },
  {
    id: "build",
    question: "What do you build with AI?",
    intro: "Alongside my research, I design AI-powered tools that turn these insights into practical, engaging applications.",
    answer:
      "I fine-tune language models to read sentiment in behavioural data and train models that predict where people look. This site is my testbed: the chat assistant answers from my CV, the Eye lab simulates how a viewer's gaze moves over a painting, and the artworks respond to your eyes and your camera.",
    links: [
      { label: "Open the Eye lab", href: "#eyelab" },
      { label: "See the artworks", href: "/artwork" },
    ],
  },
];
