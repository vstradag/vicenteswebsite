import { useEffect, useRef } from "react";
import * as THREE from "three";
import setCharacter from "./utils/character";
import setLighting from "./utils/lighting";
import handleResize from "./utils/resizeUtils";
import {
  handleMouseMove,
  handleTouchEnd,
  handleHeadRotation,
  handleTouchMove,
} from "./utils/mouseUtils";
import setAnimations from "./utils/animationUtils";
import { setCharTimeline, killCharTimeline } from "../utils/GsapScroll";
import { createEyeTrackingGlasses } from "./utils/glasses";
import gazeParams from "../../data/gazeParams.json";
import { CHARACTER_FIRST_SHOW } from "../EyeTrackingExplainer";

/** Sample a fixation duration (ms) from the fitted real-data distribution. */
function sampleFixationMs() {
  const { mu, sigma } = gazeParams.fixationDurationMs.lognormal;
  const g = Math.sqrt(-2 * Math.log(Math.max(Math.random(), 1e-9))) * Math.cos(2 * Math.PI * Math.random());
  return Math.min(3000, Math.max(120, Math.exp(mu + sigma * g)));
}

/** Avoid a 0×0 canvas on mobile when layout has not run yet. */
function readCharacterContainerSize(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  let w = r.width;
  let h = r.height;
  if (w < 2) w = el.clientWidth || window.innerWidth;
  if (h < 2) h = el.clientHeight || Math.max(280, Math.round(window.innerHeight * 0.42));
  return { width: Math.max(2, Math.floor(w)), height: Math.max(2, Math.floor(h)) };
}

const Scene = () => {
  const canvasDiv = useRef<HTMLDivElement | null>(null);
  const hoverDivRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = canvasDiv.current;
    if (!el) return;

    const isDesktop = window.matchMedia("(min-width: 1025px)").matches;
    const scene = new THREE.Scene();
    let container = readCharacterContainerSize(el);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: window.devicePixelRatio < 2,
        powerPreference: isDesktop ? "high-performance" : "default",
      });
    } catch {
      return; // No WebGL context: the portrait carries the page on its own.
    }
    renderer.setSize(container.width, container.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isDesktop ? 2 : 1.5));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    el.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(14.5, container.width / container.height, 0.1, 1000);
    camera.position.set(0, 13.1, 24.7);
    camera.zoom = 1.1;
    camera.updateProjectionMatrix();

    let disposed = false;
    let frameId = 0;
    let headBone: THREE.Object3D | null = null;
    let screenLight: THREE.Object3D | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    let character: THREE.Object3D | null = null;
    let startIntro: (() => void) | null = null;
    let statusLight: THREE.MeshStandardMaterial | null = null;
    let introPlayed = false;
    let inView = isDesktop;

    const clock = new THREE.Clock();
    const light = setLighting(scene);
    const { loadCharacter } = setCharacter(renderer, scene, camera);

    // Phones/tablets: only render while the canvas is on screen.
    const visibility = new IntersectionObserver(
      (entries) => {
        inView = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > 0.25);
      },
      { threshold: [0, 0.25, 0.5] }
    );
    if (!isDesktop) visibility.observe(el);

    /** Desktop: the canvas is fixed full-screen and faded in by GsapScroll. */
    const isShown = () =>
      isDesktop ? Number.parseFloat(getComputedStyle(el).opacity || "1") > 0.04 : inView;

    /** Head follows the pointer only while the character is the focus. */
    const isInteractive = () =>
      isDesktop ? window.scrollY < window.innerHeight * 1.05 : inView;

    const onResize = () => {
      if (character) handleResize(renderer, camera, canvasDiv, character);
    };

    loadCharacter()
      .then((gltf) => {
        if (!gltf || disposed) return;
        const animations = setAnimations(gltf);
        if (hoverDivRef.current) animations.hover(gltf, hoverDivRef.current);
        mixer = animations.mixer;
        startIntro = animations.startIntro;
        character = gltf.scene;
        headBone = character.getObjectByName("spine006") || null;
        // Equip the eye-tracking glasses (built in bind-pose coordinates).
        if (headBone) {
          character.updateMatrixWorld(true);
          const glasses = createEyeTrackingGlasses();
          headBone.attach(glasses.group);
          statusLight = glasses.statusMaterial;
        }
        scene.add(character);
        screenLight = character.getObjectByName("screenlight") || null;
        setCharTimeline(character, camera);
        window.addEventListener("resize", onResize);
      })
      .catch(() => {
        // Model failed to download/decode: keep the page as it is.
      });

    const resizeObserver = new ResizeObserver(() => {
      if (!canvasDiv.current) return;
      const size = readCharacterContainerSize(canvasDiv.current);
      if (size.width === container.width && size.height === container.height) return;
      container = size;
      renderer.setSize(size.width, size.height);
      camera.aspect = size.width / size.height;
      camera.updateProjectionMatrix();
    });
    resizeObserver.observe(el);

    let mouse = { x: 0, y: 0 };
    let interpolation = { x: 0.15, y: 0.25 };
    // When the visitor stops moving the pointer, the character keeps looking
    // around on its own: short head "fixations" timed with real fixation data.
    let lastPointer = performance.now();
    let nextLook = 0;
    let idleTarget = { x: 0, y: 0 };
    let touchTimer: number | null = null;
    const landingDiv = document.getElementById("landingDiv");

    const onMouseMove = (event: MouseEvent) => {
      lastPointer = performance.now();
      handleMouseMove(event, (x, y) => (mouse = { x, y }));
    };
    const onTouchMove = (e: TouchEvent) => {
      lastPointer = performance.now();
      handleTouchMove(e, (x, y) => (mouse = { x, y }));
    };
    const onTouchStart = () => {
      if (touchTimer !== null) window.clearTimeout(touchTimer);
      touchTimer = window.setTimeout(() => {
        touchTimer = null;
        landingDiv?.addEventListener("touchmove", onTouchMove, { passive: true });
      }, 200);
    };
    const onTouchEnd = () => {
      if (touchTimer !== null) window.clearTimeout(touchTimer);
      touchTimer = null;
      landingDiv?.removeEventListener("touchmove", onTouchMove);
      handleTouchEnd((x, y, ix, iy) => {
        mouse = { x, y };
        interpolation = { x: ix, y: iy };
      });
    };

    document.addEventListener("mousemove", onMouseMove, { passive: true });
    landingDiv?.addEventListener("touchstart", onTouchStart, { passive: true });
    landingDiv?.addEventListener("touchend", onTouchEnd, { passive: true });

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();
      if (mixer) mixer.update(delta);
      if (!character || !isShown()) return;

      // First time the character comes on stage: lights up and say hello.
      if (!introPlayed && startIntro) {
        introPlayed = true;
        // Let the explainer know the character (with its glasses) is on stage.
        window.setTimeout(() => window.dispatchEvent(new Event(CHARACTER_FIRST_SHOW)), 900);
        light.turnOnLights();
        startIntro();
      }
      if (headBone) {
        const now = performance.now();
        let target = mouse;
        let lerp = interpolation;
        if (now - lastPointer > 2500) {
          if (now > nextLook) {
            idleTarget = { x: (Math.random() - 0.5) * 1.2, y: 0.05 + (Math.random() - 0.5) * 0.4 };
            nextLook = now + sampleFixationMs() * 2.5;
          }
          target = idleTarget;
          lerp = { x: 0.12, y: 0.12 };
        }
        if (statusLight) statusLight.emissiveIntensity = 1.4 + Math.sin(now / 260) * 1.1;
        handleHeadRotation(
          headBone,
          target.x,
          target.y,
          lerp.x,
          lerp.y,
          THREE.MathUtils.lerp,
          isInteractive()
        );
        light.setPointLight(screenLight);
      }
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      killCharTimeline();
      visibility.disconnect();
      resizeObserver.disconnect();
      if (touchTimer !== null) window.clearTimeout(touchTimer);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("mousemove", onMouseMove);
      landingDiv?.removeEventListener("touchstart", onTouchStart);
      landingDiv?.removeEventListener("touchend", onTouchEnd);
      landingDiv?.removeEventListener("touchmove", onTouchMove);
      scene.clear();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div className="character-container">
      <div className="character-model" ref={canvasDiv}>
        <div className="character-rim"></div>
        <div className="character-hover" ref={hoverDivRef}></div>
      </div>
    </div>
  );
};

export default Scene;
