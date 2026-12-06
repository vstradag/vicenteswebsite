import { useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, MouseEvent } from "react";
import { Link } from "react-router-dom";
import "./styles/About.css";
import { config } from "../config";
import { ABOUT_QUESTIONS } from "../data/aboutQuestions";
import type { AboutLink } from "../data/aboutQuestions";
import { scrollToSection } from "./Navbar";
import FocusText from "./FocusText";

const finePointer = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

function AnswerLink({ link }: { link: AboutLink }) {
  if (link.href.startsWith("#")) {
    const onClick = (e: MouseEvent) => {
      e.preventDefault();
      scrollToSection(link.href.slice(1));
    };
    return (
      <a href={link.href} onClick={onClick} data-cursor="disable">
        {link.label}
      </a>
    );
  }
  if (link.href.startsWith("/")) {
    return (
      <Link to={link.href} data-cursor="disable">
        {link.label}
      </Link>
    );
  }
  return (
    <a href={link.href} target="_blank" rel="noopener noreferrer" data-cursor="disable">
      {link.label} <span aria-hidden="true">↗</span>
    </a>
  );
}

/**
 * About as questions. Choosing one (click, tap, or resting the pointer on it
 * like a gaze dwell) opens its answer, which a gaze ring reads into focus.
 * One answer is open at a time, so the section keeps its height on desktop.
 */
const About = () => {
  const [open, setOpen] = useState<string | null>(null);
  const [dwelling, setDwelling] = useState<string | null>(null);
  const [entered, setEntered] = useState(false);
  const listRef = useRef<HTMLOListElement>(null);
  const lastPointer = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setEntered(true);
        io.disconnect();
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onListKey = (e: KeyboardEvent<HTMLOListElement>) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const buttons = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>(".about-q__btn") ?? []);
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    buttons[(i + (e.key === "ArrowDown" ? 1 : buttons.length - 1)) % buttons.length].focus();
  };

  return (
    <div className="about-section" id="about">
      <div className="about-me">
        <div className="about-title-row">
          <h3 className="title">{config.about.title}</h3>
          <p className="about-hint">
            <span className="about-hint--fine">Click a question, or rest the pointer on it</span>
            <span className="about-hint--touch">Tap a question</span>
          </p>
        </div>
        <p className="about-lead">{config.about.lead}</p>
        <ol ref={listRef} className={`about-qs${entered ? " is-in" : ""}`} onKeyDown={onListKey}>
          {ABOUT_QUESTIONS.map((q, i) => {
            const isOpen = open === q.id;
            const cls = [
              "about-q",
              isOpen && "is-open",
              open && !isOpen && "is-dim",
              dwelling === q.id && !isOpen && "is-dwelling",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <li key={q.id} className={cls} style={{ "--i": i } as CSSProperties}>
                <button
                  type="button"
                  id={`about-q-${q.id}`}
                  className="about-q__btn"
                  aria-expanded={isOpen}
                  aria-controls={`about-a-${q.id}`}
                  data-cursor="disable"
                  onClick={() => {
                    setDwelling(null);
                    setOpen(isOpen ? null : q.id);
                  }}
                  onPointerMove={(e) => {
                    // Only a pointer that moved counts: content scrolling under a
                    // still mouse must not start a dwell.
                    const last = lastPointer.current;
                    lastPointer.current = { x: e.clientX, y: e.clientY };
                    const moved = last && (last.x !== e.clientX || last.y !== e.clientY);
                    if (!isOpen && moved && finePointer()) setDwelling(q.id);
                  }}
                  onPointerLeave={() => {
                    lastPointer.current = null;
                    setDwelling((d) => (d === q.id ? null : d));
                  }}
                  onAnimationEnd={(e) => {
                    if (e.animationName !== "about-dwell") return;
                    setDwelling(null);
                    setOpen(q.id);
                  }}
                >
                  <span className="about-q__num" aria-hidden="true">
                    <svg className="about-q__ring" viewBox="0 0 36 36">
                      <circle className="about-q__ring-track" cx="18" cy="18" r="16" />
                      <circle className="about-q__ring-fill" cx="18" cy="18" r="16" pathLength={100} />
                    </svg>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="about-q__text">
                    <span className="about-q__question">{q.question}</span>
                    <span className="about-q__intro-wrap">
                      <span className="about-q__intro">{q.intro}</span>
                    </span>
                  </span>
                  <span className="about-q__sign" aria-hidden="true" />
                </button>
                <div className="about-q__panel" id={`about-a-${q.id}`} role="region" aria-labelledby={`about-q-${q.id}`}>
                  <div className="about-q__panel-inner">
                    <FocusText className="about-q__answer" text={q.answer} active={isOpen} />
                    {q.video && (
                      <figure className="about-q__media">
                        <video src={q.video.src} poster={q.video.poster} controls playsInline preload="none" />
                        <figcaption>{q.video.caption}</figcaption>
                      </figure>
                    )}
                    {q.links.length > 0 && (
                      <ul className="about-q__links">
                        {q.links.map((link) => (
                          <li key={link.href}>
                            <AnswerLink link={link} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <p className="about-closing">{config.about.closing}</p>
      </div>
    </div>
  );
};

export default About;
