import { PropsWithChildren } from "react";
import "./styles/Landing.css";
import { config } from "../config";
import { ScholarStats } from "./ScholarStats";
import { getDeveloperNameLines } from "../lib/developerName";

const PORTRAIT_SRCSET = [
  "/images/portrait/vicente-480.webp 480w",
  "/images/portrait/vicente-800.webp 800w",
  "/images/portrait/vicente-973.webp 973w",
].join(", ");

/**
 * Hero. The portrait is the first thing visitors see on every screen size;
 * the 3D character (passed in as children) waits off-stage and takes over
 * once the visitor scrolls into "About".
 */
const Landing = ({ children }: PropsWithChildren) => {
  const { firstLine, secondLine } = getDeveloperNameLines(
    config.developer.fullName,
    config.developer.name
  );

  return (
    <section className="landing-section" id="landingDiv" aria-label="Introduction">
      <div className="landing-container">
        <div className="landing-intro">
          <h1 className="landing-name">
            <span className="landing-name-line">{firstLine.toUpperCase()}</span>
            <span className="landing-name-line">{secondLine.toUpperCase()}</span>
          </h1>
          <p className="landing-title landing-title--mobile">
            <span className="landing-h2-line landing-h2-line--accent">Behavioral and</span>{" "}
            <span className="landing-h2-line">Vision Scientist</span>
          </p>
          <ScholarStats />
        </div>

        <figure className="hero-photo">
          <div className="hero-photo-glow" aria-hidden="true" />
          <img
            src="/images/portrait/vicente-800.webp"
            srcSet={PORTRAIT_SRCSET}
            sizes="(max-width: 768px) 100vw, (max-width: 1400px) 60vw, 973px"
            width={973}
            height={889}
            alt={`Portrait of ${config.developer.fullName}`}
            decoding="async"
            draggable={false}
          />
        </figure>

        <div className="landing-info">
          <h2 className="landing-info-h2 landing-h2-1">
            <span className="landing-h2-line landing-h2-line--accent">Behavioral and</span>
            <span className="landing-h2-line">Vision Scientist</span>
          </h2>
        </div>

        <a className="landing-scroll-cue" href="#about" aria-label="Scroll to About">
          <span />
        </a>
      </div>
      {children}
    </section>
  );
};

export default Landing;
