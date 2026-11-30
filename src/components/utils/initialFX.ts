import gsap from "gsap";
import { lenis } from "../Navbar";

/** Entrance animation for the hero. Runs once, right after the first paint. */
export function initialFX() {
  document.body.style.overflowY = "auto";
  lenis?.start();
  document.querySelector("main")?.classList.add("main-active");

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  gsap.fromTo(
    ".landing-name-line",
    { opacity: 0, y: 60, filter: "blur(5px)" },
    { opacity: 1, y: 0, filter: "blur(0px)", duration: 1.1, ease: "power3.inOut", stagger: 0.12, delay: 0.15 }
  );
  gsap.fromTo(
    ".landing-h2-line",
    { opacity: 0, y: 36, filter: "blur(5px)" },
    { opacity: 1, y: 0, filter: "blur(0px)", duration: 1.05, ease: "power3.inOut", stagger: 0.12, delay: 0.3 }
  );
  gsap.fromTo(
    ".scholar-stats-wrapper",
    { opacity: 0, y: 20 },
    { opacity: 1, y: 0, duration: 0.9, ease: "power2.out", delay: 0.55 }
  );
  gsap.fromTo(
    [".header", ".icons-section", ".nav-fade"],
    { opacity: 0 },
    { opacity: 1, duration: 1.2, ease: "power1.inOut", delay: 0.1 }
  );
}
