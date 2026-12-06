import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ARTWORK_SLUGS, getArtworkTitle } from "../data/artworks";
import type { ArtworkSlug } from "../data/artworks";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import HoverLinks from "./HoverLinks";
import { gsap } from "gsap";
import Lenis from "lenis";
import { config } from "../config";
import "./styles/Navbar.css";

gsap.registerPlugin(ScrollTrigger);
export let lenis: Lenis | null = null;

const SECTIONS = [
  { id: "about", label: "About" },
  { id: "whatIDo", label: "What I do" },
  { id: "eyelab", label: "Eye lab" },
  { id: "work", label: "Work" },
  { id: "contact", label: "Contact" },
];

function useCoarsePointer() {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(hover: none)");
    const sync = () => setCoarse(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return coarse;
}

/** Smooth-scroll to a section of the home page (Lenis when it runs). */
export function scrollToSection(id: string) {
  const target = document.getElementById(id);
  if (!target) return;
  const offset = window.innerWidth <= 768 ? -64 : 0;
  if (lenis) lenis.scrollTo(target, { offset, duration: 1.4 });
  else target.scrollIntoView({ behavior: "smooth" });
}

const Navbar = () => {
  const [artworkMenuOpen, setArtworkMenuOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const coarsePointer = useCoarsePointer();

  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    lenis = new Lenis({
      duration: reduceMotion ? 0.01 : 1.7,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: !reduceMotion,
      wheelMultiplier: 1.7,
      touchMultiplier: 2,
      infinite: false,
    });
    lenis.on("scroll", ScrollTrigger.update);
    lenis.stop(); // started by initialFX once the hero has rendered

    let frame = 0;
    const raf = (time: number) => {
      lenis?.raf(time);
      frame = requestAnimationFrame(raf);
    };
    frame = requestAnimationFrame(raf);

    const onResize = () => lenis?.resize();
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      lenis?.destroy();
      lenis = null;
    };
  }, []);

  // Mobile menu: lock scrolling and close with Escape.
  useEffect(() => {
    if (!menuOpen) return;
    lenis?.stop();
    document.body.classList.add("menu-open");
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      lenis?.start();
      document.body.classList.remove("menu-open");
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const onSectionClick = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    setMenuOpen(false);
    // Let the menu close (and scroll unlock) before scrolling.
    window.setTimeout(() => scrollToSection(id), menuOpen ? 80 : 0);
  };

  return (
    <>
      <header className="header">
        <a
          href="#landingDiv"
          className="header-brand"
          aria-label={`${config.developer.fullName}, back to top`}
          onClick={(e) => onSectionClick(e, "landingDiv")}
          data-cursor="disable"
        >
          V<span>E</span>G
        </a>

        <nav aria-label="Main">
          <ul className="header-links">
            {SECTIONS.slice(0, 4).map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} onClick={(e) => onSectionClick(e, s.id)}>
                  <HoverLinks text={s.label.toUpperCase()} />
                </a>
              </li>
            ))}
            <li
              className={`nav-artwork-dropdown${artworkMenuOpen ? " nav-artwork-dropdown--open" : ""}`}
              onMouseLeave={() => {
                if (!coarsePointer) setArtworkMenuOpen(false);
              }}
            >
              <button
                type="button"
                className="nav-artwork-trigger"
                aria-haspopup="true"
                aria-expanded={artworkMenuOpen}
                onClick={() => setArtworkMenuOpen((o) => !o)}
              >
                <HoverLinks text="ARTWORK" />
              </button>
              <ul className="nav-artwork-submenu">
                {ARTWORK_SLUGS.map((slug: ArtworkSlug) => (
                  <li key={slug}>
                    <Link to={`/artwork/${slug}`} data-cursor="disable" onClick={() => setArtworkMenuOpen(false)}>
                      {getArtworkTitle(slug)}
                    </Link>
                  </li>
                ))}
              </ul>
            </li>
            <li>
              <a href="#contact" onClick={(e) => onSectionClick(e, "contact")}>
                <HoverLinks text="CONTACT" />
              </a>
            </li>
          </ul>
        </nav>

        <button
          type="button"
          className={`header-menu-btn${menuOpen ? " is-open" : ""}`}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMenuOpen((o) => !o)}
        >
          <span />
          <span />
        </button>
      </header>

      <div
        id="mobile-menu"
        className={`mobile-menu${menuOpen ? " is-open" : ""}`}
        aria-hidden={!menuOpen}
        {...(!menuOpen ? { inert: "" } : {})}
      >
        <nav aria-label="Mobile">
          <ol>
            {SECTIONS.map((s, i) => (
              <li key={s.id} style={{ transitionDelay: `${menuOpen ? 80 + i * 50 : 0}ms` }}>
                <a href={`#${s.id}`} onClick={(e) => onSectionClick(e, s.id)}>
                  <small>0{i + 1}</small>
                  {s.label}
                </a>
              </li>
            ))}
            {ARTWORK_SLUGS.map((slug: ArtworkSlug, i) => (
              <li key={slug} style={{ transitionDelay: `${menuOpen ? 80 + (SECTIONS.length + i) * 50 : 0}ms` }}>
                <Link to={`/artwork/${slug}`} onClick={() => setMenuOpen(false)}>
                  <small>Art</small>
                  {getArtworkTitle(slug)}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
        <div className="mobile-menu-foot">
          <a href={`mailto:${config.contact.email}`}>{config.contact.email}</a>
          <div>
            {config.contact.linkedin && (
              <a href={config.contact.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
            )}
            {config.contact.github && (
              <a href={config.contact.github} target="_blank" rel="noopener noreferrer">GitHub</a>
            )}
            <a href={config.scholar.url} target="_blank" rel="noopener noreferrer">Scholar</a>
          </div>
        </div>
      </div>

      <div className="landing-circle1" aria-hidden="true"></div>
      <div className="landing-circle2" aria-hidden="true"></div>
      <div className="nav-fade" aria-hidden="true"></div>
    </>
  );
};

export default Navbar;
