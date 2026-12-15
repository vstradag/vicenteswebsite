import gsap from "gsap";
import { lenis } from "../Navbar";

/** Entrance animation for the hero. Runs once, right after the first paint. */
export function initialFX() {
  document.body.style.overflowY = "auto";
  lenis?.start();
  document.querySelector("main")?.classList.add("main-active");

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // The entry fades in quietly: name and cities first, then the foot.
  gsap.fromTo(
    [".entry-name", ".entry-cities"],
    { opacity: 0, y: 8 },
    { opacity: 1, y: 0, duration: 1.4, ease: "power2.out", stagger: 0.2, delay: 0.2 }
  );
  gsap.fromTo(".entry-foot", { opacity: 0 }, { opacity: 1, duration: 1.4, ease: "power1.inOut", delay: 0.7 });
  gsap.fromTo(
    [".header", ".icons-section", ".nav-fade"],
    { opacity: 0 },
    { opacity: 1, duration: 1.2, ease: "power1.inOut", delay: 0.1 }
  );
}
