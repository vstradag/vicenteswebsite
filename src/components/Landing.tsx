import { PropsWithChildren, useEffect, useRef, useState } from "react";
import "./styles/Landing.css";
import { config } from "../config";
import { ScholarStats } from "./ScholarStats";
import { ENTRY_FILM, STRANDS, StrandId, dateLine, strandAt } from "../lib/entryFilm";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * The film plays muted, only while the entry is on screen. Visitors who ask
 * for reduced motion get the poster alone.
 */
function EntryFilm({ onStrand }: { onStrand: (strand: StrandId | null) => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [still] = useState(prefersReducedMotion);

  useEffect(() => {
    const video = ref.current;
    if (!video || still) return;
    video.muted = true; // iOS only autoplays a video it knows is muted
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    });
    observer.observe(video);
    return () => observer.disconnect();
  }, [still]);

  return (
    <video
      ref={ref}
      className="entry-film"
      poster={ENTRY_FILM.poster}
      muted
      loop
      playsInline
      preload={still ? "none" : "auto"}
      aria-hidden="true"
      onTimeUpdate={(e) => onStrand(strandAt(ENTRY_FILM.shots, e.currentTarget.currentTime))}
    >
      <source src={ENTRY_FILM.portrait} type="video/mp4" media="(orientation: portrait) and (max-width: 900px)" />
      <source src={ENTRY_FILM.landscape} type="video/mp4" />
    </video>
  );
}

/**
 * Entry. A quiet film of the research fills the screen, under the name, the
 * place and today's date there; the strand index along the foot follows the
 * film. The 3D character (passed in as children) waits off-stage and takes
 * over once the visitor scrolls into "About".
 */
const Landing = ({ children }: PropsWithChildren) => {
  const [strand, setStrand] = useState<StrandId | null>(() => strandAt(ENTRY_FILM.shots, 0));
  const filmBoxRef = useRef<HTMLDivElement>(null);

  // While the film sits under the header, the fixed chrome turns cream
  // (html.over-film); below it, the page is ink on paper.
  useEffect(() => {
    const filmBox = filmBoxRef.current;
    if (!filmBox) return;
    const root = document.documentElement;
    const observer = new IntersectionObserver(
      ([entry]) => root.classList.toggle("over-film", entry.isIntersecting),
      { rootMargin: "0px 0px -88% 0px" }
    );
    observer.observe(filmBox);
    return () => {
      observer.disconnect();
      root.classList.remove("over-film");
    };
  }, []);

  return (
    <section className="landing-section" id="landingDiv" aria-label="Introduction">
      <div ref={filmBoxRef} className="landing-container">
        <EntryFilm onStrand={setStrand} />

        <header className="entry-head">
          <h1 className="entry-name">{config.developer.fullName.toUpperCase()}</h1>
          <p className="entry-date">{dateLine(new Date(), config.social.location, config.social.timeZone)}</p>
        </header>

        <div className="entry-foot">
          <div className="entry-who">
            <p className="entry-title">{config.developer.title}</p>
            <ScholarStats />
          </div>
          <ol className="entry-strands" aria-label="Research strands">
            {STRANDS.map((s) => (
              <li
                key={s.id}
                className={`entry-strand${s.isNew ? " entry-strand--new" : ""}`}
                aria-current={s.id === strand ? "true" : undefined}
              >
                {s.label}
                {s.isNew && <span className="entry-strand-tag">New</span>}
              </li>
            ))}
          </ol>
        </div>
      </div>
      {children}
    </section>
  );
};

export default Landing;
