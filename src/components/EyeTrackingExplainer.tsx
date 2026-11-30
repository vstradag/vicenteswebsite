import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import params from "../data/gazeParams.json";
import { lenis } from "./Navbar";
import "./styles/EyeTrackingExplainer.css";

export const CHARACTER_FIRST_SHOW = "character:first-show";
const SEEN_KEY = "et_explainer_seen";
const STEP_MS = 4200;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Step illustrations (SVG + SMIL/CSS animation) ---------- */

const Eye = ({ children }: { children?: React.ReactNode }) => (
  <g>
    <path className="etx-eye-white" d="M58 70 Q120 22 182 70 Q120 118 58 70Z" />
    {children}
  </g>
);

const IrLight = () => {
  const leds = [
    [42, 70],
    [64, 34],
    [176, 34],
    [198, 70],
    [176, 106],
    [64, 106],
  ];
  return (
    <svg viewBox="0 0 240 140" role="img" aria-label="Infrared lights around the eye">
      <ellipse className="etx-rim" cx="120" cy="70" rx="80" ry="47" />
      <Eye>
        <circle className="etx-iris" cx="120" cy="70" r="21" />
        <circle className="etx-pupil" cx="120" cy="70" r="9" />
      </Eye>
      {leds.map(([x, y], i) => (
        <g key={i} style={{ animationDelay: `${i * 0.25}s` }} className="etx-led">
          <line className="etx-ray" x1={x} y1={y} x2={120 + (x - 120) * 0.3} y2={70 + (y - 70) * 0.3} />
          <circle className="etx-led-wave" cx={x} cy={y} r="5" />
          <circle className="etx-led-dot" cx={x} cy={y} r="3.2" />
        </g>
      ))}
    </svg>
  );
};

const EyeCameras = () => (
  <svg viewBox="0 0 240 140" role="img" aria-label="Eye camera tracking the pupil and the corneal reflection">
    <Eye>
      <circle className="etx-iris" cx="120" cy="70" r="21">
        <animate attributeName="cx" values="104;136;120;104" keyTimes="0;0.4;0.7;1" dur="3.6s" repeatCount="indefinite" />
      </circle>
      <circle className="etx-pupil" cx="120" cy="70" r="9">
        <animate attributeName="cx" values="104;136;120;104" keyTimes="0;0.4;0.7;1" dur="3.6s" repeatCount="indefinite" />
      </circle>
      <line className="etx-vector" x1="126" y1="64" x2="120" y2="70">
        <animate attributeName="x2" values="104;136;120;104" keyTimes="0;0.4;0.7;1" dur="3.6s" repeatCount="indefinite" />
      </line>
      <circle className="etx-glint" cx="126" cy="64" r="3.2" />
    </Eye>
    <g className="etx-cam" transform="translate(22 108)">
      <rect x="0" y="-9" width="26" height="18" rx="4" />
      <circle cx="26" cy="0" r="5" />
      <line className="etx-cam-beam" x1="30" y1="-2" x2="98" y2="-34" />
    </g>
    <text className="etx-label" x="140" y="132">pupil ↔ reflection = gaze</text>
  </svg>
);

const SceneCamera = () => {
  const pts = [
    [70, 58],
    [158, 44],
    [128, 96],
    [62, 102],
  ];
  const kt = "0;0.22;0.25;0.47;0.5;0.72;0.75;0.97;1";
  const xs = [pts[0][0], pts[0][0], pts[1][0], pts[1][0], pts[2][0], pts[2][0], pts[3][0], pts[3][0], pts[0][0]].join(";");
  const ys = [pts[0][1], pts[0][1], pts[1][1], pts[1][1], pts[2][1], pts[2][1], pts[3][1], pts[3][1], pts[0][1]].join(";");
  return (
    <svg viewBox="0 0 240 140" role="img" aria-label="Scene camera view with a moving gaze point">
      <rect className="etx-frame" x="20" y="14" width="200" height="116" rx="8" />
      <circle className="etx-art-sun" cx="176" cy="40" r="12" />
      <path className="etx-art-hill" d="M20 118 L84 62 L128 100 L164 74 L220 118 Z" />
      <rect className="etx-art-figure" x="58" y="84" width="10" height="26" rx="5" />
      <circle className="etx-art-figure" cx="63" cy="79" r="6" />
      <polyline className="etx-scanpath" points={pts.map((p) => p.join(",")).join(" ")} />
      {pts.map(([x, y], i) => (
        <circle key={i} className="etx-fixdot" cx={x} cy={y} r="6" style={{ animationDelay: `${i * 0.9}s` }} />
      ))}
      <circle className="etx-gaze" cx={pts[0][0]} cy={pts[0][1]} r="9">
        <animate attributeName="cx" values={xs} keyTimes={kt} dur="3.6s" repeatCount="indefinite" />
        <animate attributeName="cy" values={ys} keyTimes={kt} dur="3.6s" repeatCount="indefinite" />
      </circle>
      <text className="etx-rec" x="30" y="30">● REC</text>
      <text className="etx-label" x="96" y="70">fixation</text>
      <text className="etx-label" x="108" y="34">saccade →</text>
    </svg>
  );
};

const Uses = () => (
  <svg viewBox="0 0 240 140" role="img" aria-label="Uses of eye tracking">
    <g className="etx-use" transform="translate(16 12)">
      <rect x="0" y="0" width="44" height="34" rx="3" />
      <path d="M6 28 L18 14 L26 22 L32 16 L40 28 Z" />
      <text x="22" y="50">Museums</text>
    </g>
    <g className="etx-use" transform="translate(70 8)" style={{ animationDelay: "0.3s" }}>
      <rect x="2" y="6" width="40" height="32" />
      <rect x="10" y="14" width="24" height="16" className="etx-use-mural" />
      <text x="22" y="54">Murals</text>
    </g>
    <g className="etx-use" transform="translate(124 12)" style={{ animationDelay: "0.6s" }}>
      <path d="M0 17 Q22 -4 44 17 Q22 38 0 17Z" />
      <circle cx="22" cy="17" r="5" className="etx-use-pupil" />
      <text x="22" y="50">Pupil size</text>
    </g>
    <g className="etx-use" transform="translate(180 10)" style={{ animationDelay: "0.9s" }}>
      <circle cx="22" cy="18" r="16" />
      <circle cx="22" cy="18" r="4" className="etx-use-target" />
      <text x="22" y="52">Attention</text>
    </g>
    <text className="etx-label etx-label--center" x="120" y="100">where · how long · in what order</text>
    <text className="etx-label etx-label--center" x="120" y="118">+ effort and arousal from the pupil</text>
  </svg>
);

const STEPS = [
  {
    title: "Invisible light",
    text: "The glasses shine harmless near-infrared light at each eye. You can't see it, but the cameras can.",
    Figure: IrLight,
  },
  {
    title: "Cameras on the eyes",
    text: "Tiny cameras film the pupil and the light's reflection on the cornea. The offset between the two tells where the eye is pointing.",
    Figure: EyeCameras,
  },
  {
    title: "What you see, and where you look",
    text: `A front camera records the scene and the gaze is drawn on top: pauses are fixations (about ${Math.round(params.fixationDurationMs.median / 10) * 10} ms each), jumps between them are saccades.`,
    Figure: SceneCamera,
  },
  {
    title: "What it reveals",
    text: "Where people look, for how long and in what order, plus effort and arousal from pupil size. I use it to study art in museums and on city walls, slow looking, and low-cost attention screening.",
    Figure: Uses,
  },
];

/** Phones and tablets: the character is in the page flow, so the card goes under it. */
function useInline() {
  const query = "(max-width: 1024px)";
  const [inline, setInline] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const sync = () => setInline(mq.matches);
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return inline;
}

/** Is the 3D character on screen and the focus of the page? */
function characterInView() {
  const el = document.querySelector<HTMLElement>(".character-model");
  if (!el) return false;
  const r = el.getBoundingClientRect();
  const vh = window.innerHeight;
  const visible = r.bottom > vh * 0.25 && r.top < vh * 0.75 && Number.parseFloat(getComputedStyle(el).opacity || "1") > 0.3;
  if (!visible) return false;
  // Desktop: the canvas is fixed; keep the explainer to the "About" part.
  if (window.matchMedia("(min-width: 1025px)").matches) return window.scrollY < vh * 1.6;
  return true;
}

/**
 * A short, story-style explanation of eye tracking that plays the first time
 * the 3D character (wearing eye-tracking glasses) appears in a visit. It can be
 * skipped, paused (hover/focus) and replayed from a small button.
 */
const EyeTrackingExplainer = () => {
  const [phase, setPhase] = useState<"waiting" | "playing" | "done">("waiting");
  const [step, setStep] = useState(0);
  const [onScreen, setOnScreen] = useState(false);
  const [paused, setPaused] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const auto = !reducedMotion();
  const inline = useInline();
  const [host, setHost] = useState<HTMLElement | null>(null);

  // Start on the character's first appearance (once per visit).
  useEffect(() => {
    const onFirstShow = () => {
      let seen = false;
      try {
        seen = sessionStorage.getItem(SEEN_KEY) === "1";
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* storage unavailable: just play */
      }
      setStep(0);
      setPhase(seen ? "done" : "playing");
      setHost(document.querySelector<HTMLElement>(".character-container"));
    };
    window.addEventListener(CHARACTER_FIRST_SHOW, onFirstShow);
    return () => window.removeEventListener(CHARACTER_FIRST_SHOW, onFirstShow);
  }, []);

  // Follow the character: hide while it is off screen, resume when it returns.
  useEffect(() => {
    if (phase === "waiting") return;
    let frame = 0;
    const check = () => {
      frame = 0;
      setOnScreen(characterInView());
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const poll = window.setInterval(schedule, 500); // canvas fades are scroll-scrubbed
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.clearInterval(poll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [phase]);

  const inPage = inline && !!host;
  // In the page flow the card stays put (no layout jumps) and simply pauses
  // while scrolled away; as a floating card it hides with the character.
  const showCard = phase === "playing" && (inPage || onScreen);
  const showPill = phase === "done" && (inPage || onScreen);
  const isPaused = paused || (inPage && !onScreen);

  const next = () => {
    if (step >= STEPS.length - 1) setPhase("done");
    else setStep(step + 1);
  };

  const goToLab = () => {
    setPhase("done");
    const target = document.getElementById("eyelab");
    if (!target) return;
    if (lenis) lenis.scrollTo(target, { offset: window.innerWidth <= 768 ? -64 : 0, duration: 1.6 });
    else target.scrollIntoView({ behavior: "smooth" });
  };

  const { title, text, Figure } = STEPS[step];
  const last = step === STEPS.length - 1;

  const content = (
    <>
      <aside
        ref={cardRef}
        className={`etx${inPage ? " etx--inline" : ""}${showCard ? " is-visible" : ""}${isPaused ? " is-paused" : ""}`}
        aria-label="How eye tracking works"
        aria-hidden={!showCard}
        {...(!showCard ? { inert: "" } : {})}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={(e) => {
          if (!cardRef.current?.contains(e.relatedTarget as Node)) setPaused(false);
        }}
      >
        <div className="etx-progress" aria-hidden="true">
          {STEPS.map((_, i) => (
            <span key={i} className={i < step ? "is-full" : ""}>
              {i === step && showCard && (
                <i
                  key={`${step}-${phase}`}
                  className={auto ? "is-running" : "is-static"}
                  style={{ animationDuration: `${STEP_MS}ms` }}
                  onAnimationEnd={auto ? next : undefined}
                />
              )}
            </span>
          ))}
        </div>
        <div className="etx-head">
          <span className="etx-kicker">
            How eye tracking works · {step + 1}/{STEPS.length}
          </span>
          <button type="button" className="etx-close" onClick={() => setPhase("done")} aria-label="Close the explanation" data-cursor="disable">
            ×
          </button>
        </div>
        <div className="etx-figure" key={step}>
          <Figure />
        </div>
        <h3 className="etx-title" aria-live="polite">
          {title}
        </h3>
        <p className="etx-text">{text}</p>
        <div className="etx-nav">
          <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} data-cursor="disable">
            Back
          </button>
          {last ? (
            <button type="button" className="etx-cta" onClick={goToLab} data-cursor="disable">
              Try it in the Eye lab ↓
            </button>
          ) : (
            <button type="button" className="etx-cta" onClick={next} data-cursor="disable">
              Next
            </button>
          )}
        </div>
      </aside>

      <button
        type="button"
        className={`etx-pill${inPage ? " etx-pill--inline" : ""}${showPill ? " is-visible" : ""}`}
        aria-hidden={!showPill}
        tabIndex={showPill ? 0 : -1}
        onClick={() => {
          setStep(0);
          setPhase("playing");
        }}
        data-cursor="disable"
      >
        <span aria-hidden="true">◉</span> How does eye tracking work?
      </button>
    </>
  );

  return inPage && host ? createPortal(content, host) : content;
};

export default EyeTrackingExplainer;
