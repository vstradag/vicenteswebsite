import { useEffect, useRef } from "react";
import { planFixations } from "../lib/fixations";

const FIXATION_MS = 110;
const OPEN_DELAY_MS = 220; // let the panel open before the eye starts reading

/**
 * Text that comes into focus as a gaze ring reads it, fixation by fixation.
 * All of the text is in the page from the start (for screen readers and
 * layout); only its focus is animated. A click finishes it at once.
 */
const FocusText = ({ text, active, className }: { text: string; active: boolean; className?: string }) => {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = text.split(" ");

  useEffect(() => {
    const p = ref.current;
    if (!p) return;
    const spans = Array.from(p.querySelectorAll<HTMLElement>(".ft-word"));
    const dot = p.querySelector<HTMLElement>(".ft-dot");
    const timers: number[] = [];
    const show = (on: boolean) => spans.forEach((s) => s.classList.toggle("is-seen", on));
    const finish = () => {
      timers.forEach(clearTimeout);
      show(true);
      dot?.classList.remove("is-on");
    };

    if (!active) {
      show(false);
      dot?.classList.remove("is-on");
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !dot) {
      finish();
      return;
    }

    show(false);
    const plan = planFixations(
      spans.map((s) => (s.textContent ?? "").length),
      { fixationMs: FIXATION_MS },
    );
    let seen = 0;
    plan.forEach(({ upTo, at }, n) => {
      timers.push(
        window.setTimeout(() => {
          for (; seen <= upTo; seen++) spans[seen].classList.add("is-seen");
          const w = spans[upTo];
          dot.style.transition = n === 0 ? "none" : "";
          dot.style.transform = `translate(${w.offsetLeft + w.offsetWidth / 2}px, ${w.offsetTop + w.offsetHeight / 2}px)`;
          dot.classList.add("is-on");
        }, OPEN_DELAY_MS + at),
      );
    });
    timers.push(window.setTimeout(() => dot.classList.remove("is-on"), OPEN_DELAY_MS + plan.length * FIXATION_MS + 250));
    p.addEventListener("click", finish);
    return () => {
      timers.forEach(clearTimeout);
      p.removeEventListener("click", finish);
    };
  }, [active, text]);

  return (
    <p ref={ref} className={`ft ${className ?? ""}`}>
      {words.map((w, i) => (
        <span key={i}>
          <span className="ft-word">{w}</span>
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
      <span className="ft-dot" aria-hidden="true" />
    </p>
  );
};

export default FocusText;
