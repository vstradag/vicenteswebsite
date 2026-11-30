import { lazy, Suspense, useEffect, useRef, useState } from "react";

const Scene = lazy(() => import("./Scene"));

function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

const Placeholder = ({ innerRef }: { innerRef?: React.Ref<HTMLDivElement> }) => (
  <div className="character-container" ref={innerRef} aria-hidden="true">
    <div className="character-model" />
  </div>
);

/**
 * The 3D character plays a supporting role: the portrait is the first thing
 * people see, so three.js (~150 kB gzip) and the model (~1.5 MB) are only
 * fetched after the hero has painted (desktop) or when the visitor scrolls
 * near the character (phones and tablets). Devices without WebGL simply keep
 * the portrait.
 */
const CharacterModel = () => {
  const placeholderRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (!webglAvailable()) return;

    if (window.matchMedia("(min-width: 1025px)").matches) {
      const start = () => setMounted(true);
      if (typeof window.requestIdleCallback === "function") {
        const idle = window.requestIdleCallback(start, { timeout: 2500 });
        return () => window.cancelIdleCallback(idle);
      }
      const timer = setTimeout(start, 1200);
      return () => clearTimeout(timer);
    }

    const el = placeholderRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setMounted(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (!mounted) return <Placeholder innerRef={placeholderRef} />;
  return (
    <Suspense fallback={<Placeholder />}>
      <Scene />
    </Suspense>
  );
};

export default CharacterModel;
