import { PropsWithChildren, useEffect, useRef, useState } from "react";
import "./styles/Landing.css";
import { config } from "../config";
import { ScholarStats } from "./ScholarStats";
import { ENTRY_FILM, shotAt } from "../lib/entryFilm";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Plays the film muted, only while it is on screen, and keeps its line in
 * step: the shot's line fades in after each cut and out before the next.
 * Until the film plays, and for visitors who ask for reduced motion, the
 * poster stands with its own line.
 */
function useEntryFilm(still: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const lineRef = useRef<HTMLParagraphElement>(null);
  const [index, setIndex] = useState(ENTRY_FILM.posterShot);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || still) return;
    video.muted = true; // iOS only autoplays a video it knows is muted

    let frame = 0;
    let shown = -1;
    const follow = () => {
      const now = shotAt(ENTRY_FILM.shots, video.currentTime);
      if (now.index !== shown) {
        shown = now.index;
        setIndex(now.index);
      }
      if (lineRef.current) lineRef.current.style.opacity = String(now.opacity);
      frame = requestAnimationFrame(follow);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(follow);
    };
    const stop = () => cancelAnimationFrame(frame);
    video.addEventListener("playing", start);
    video.addEventListener("pause", stop);

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) video.play().catch(() => {});
      else video.pause();
    });
    observer.observe(video);
    return () => {
      observer.disconnect();
      stop();
      video.removeEventListener("playing", start);
      video.removeEventListener("pause", stop);
    };
  }, [still]);

  return { videoRef, lineRef, shot: ENTRY_FILM.shots[index] };
}

/**
 * Entry. A quiet film of the research fills the screen, under the name and
 * the cities Vicente works in. It opens on him; each shot after it carries
 * one line of his research along the foot. The 3D character (passed in as
 * children) waits off-stage and takes over once the visitor scrolls into
 * "About".
 */
const Landing = ({ children }: PropsWithChildren) => {
  const [still] = useState(prefersReducedMotion);
  const { videoRef, lineRef, shot } = useEntryFilm(still);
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
        <video
          ref={videoRef}
          className="entry-film"
          poster={ENTRY_FILM.poster}
          muted
          loop
          playsInline
          preload={still ? "none" : "auto"}
          aria-hidden="true"
        >
          <source src={ENTRY_FILM.portrait} type="video/mp4" media="(orientation: portrait) and (max-width: 900px)" />
          <source src={ENTRY_FILM.landscape} type="video/mp4" />
        </video>

        <header className="entry-head">
          <h1 className="entry-name">{config.developer.fullName.toUpperCase()}</h1>
          <p className="entry-cities">{config.social.cities.join(" | ")}</p>
        </header>

        <div className="entry-foot">
          <p ref={lineRef} className="entry-line" aria-hidden="true">
            {shot.line}
            {shot.isNew && <span className="entry-line-tag">New</span>}
          </p>
          <ul className="entry-lines" aria-label="Research">
            {ENTRY_FILM.shots.map((s) => (
              <li key={s.clip}>{s.line}</li>
            ))}
          </ul>
          <ScholarStats />
        </div>
      </div>
      {children}
    </section>
  );
};

export default Landing;
