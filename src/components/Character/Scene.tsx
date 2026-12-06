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
import gsap from "gsap";
import { createEyeTrackingGlasses, type EyeTracker } from "./utils/glasses";
import {
  approach,
  TRACKER_MODE_EVENT,
  visualsFor,
  type TrackerMode,
  type TrackerVisuals,
} from "../../lib/eyeTrackerState";
import { liveGaze } from "../../lib/gazeState";
import { characterBounds } from "../../lib/characterBounds";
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
    let tracker: EyeTracker | null = null;
    // Eye tracker: off until he puts the glasses on; the explainer then asks
    // for modes (ir → cameras → scene → idle).
    let trackerMode: TrackerMode = "off";
    let requestedMode: TrackerMode = "idle";
    let trackerReady = false;
    const shown: TrackerVisuals = { ...visualsFor("off") };
    // Parent of the character: turns him toward the viewer during "focus".
    const stage = new THREE.Group();
    const headWorld = new THREE.Vector3();
    let exploreTarget = { x: 0.85, y: 0.1 };
    let nextExplore = 0;
    const onTrackerMode = (e: Event) => {
      requestedMode = (e as CustomEvent<TrackerMode>).detail;
      if (trackerReady) trackerMode = requestedMode;
    };
    window.addEventListener(TRACKER_MODE_EVENT, onTrackerMode);

    /** He puts the glasses on, then the tracker powers up. */
    const putOnGlasses = () => {
      if (!tracker) {
        window.dispatchEvent(new Event(CHARACTER_FIRST_SHOW));
        return;
      }
      const { rig, restPosition: rest } = tracker;
      trackerMode = "wearing";
      gsap.fromTo(rig.position, { x: rest.x, y: rest.y + 2.6, z: rest.z + 1.8 }, { x: rest.x, y: rest.y, z: rest.z, duration: 1.5, ease: "power3.out" });
      gsap.fromTo(
        rig.rotation,
        { x: -0.9 },
        {
          x: 0,
          duration: 1.5,
          ease: "power3.out",
          onComplete: () => {
            trackerMode = "booting";
            window.setTimeout(() => {
              trackerReady = true;
              trackerMode = requestedMode;
              // The explainer starts once the tracker is running.
              window.dispatchEvent(new Event(CHARACTER_FIRST_SHOW));
            }, 1300);
          },
        }
      );
    };

    const updateTracker = (delta: number, now: number) => {
      if (!tracker) return;
      const target = visualsFor(trackerMode);
      for (const key of ["focus", "led", "irRays", "cameraCones", "glints", "detection", "gazeRay"] as const) {
        shown[key] = approach(shown[key], target[key], delta, trackerMode === "booting" ? 2.5 : 5);
      }
      shown.glasses = target.glasses;
      shown.look = target.look;
      tracker.apply(shown, now, camera.position);
    };

    /**
     * Focus: he turns to face the viewer and the camera moves in on his head
     * (a view-offset zoom around the head, so the scroll timelines that move
     * the camera keep working).
     */
    const applyFocus = () => {
      if (!character || !headBone) return;
      const f = shown.focus;
      stage.rotation.y = -character.rotation.y * f;
      if (f < 0.01) {
        if (camera.view?.enabled) camera.clearViewOffset();
        return;
      }
      const w = container.width;
      const h = container.height;
      camera.clearViewOffset();
      headBone.getWorldPosition(headWorld);
      headWorld.project(camera);
      const px = (headWorld.x * 0.5 + 0.5) * w;
      const py = (-headWorld.y * 0.5 + 0.5) * h;
      const zoom = 1 + f * (isDesktop ? 0.3 : 1.15);
      // Desktop: zoom around the head where it is; phones: bring it to the
      // centre (the head bone sits at the jaw, so aim it below the middle).
      const tx = isDesktop ? px : w * 0.5;
      const ty = isDesktop ? py : h * 0.64;
      const k = isDesktop ? 1 : f;
      const ax = px + (tx - px) * k;
      const ay = py + (ty - py) * k;
      camera.setViewOffset(w, h, px - ax / zoom, py - ay / zoom, w / zoom, h / zoom);
    };

    // Corners of a box around his head and upper body, relative to the head
    // bone (which sits at the jaw), in world units.
    const BODY_BOX = { left: -2.1, right: 2.1, top: 2.6, bottom: -7.5, near: 1.6, far: -1.6 };
    const corner = new THREE.Vector3();

    /** Publish where he is on screen, so floating UI can keep clear of him. */
    const publishBounds = () => {
      if (!headBone) return;
      headBone.getWorldPosition(headWorld);
      const canvasRect = renderer.domElement.getBoundingClientRect();
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const dx of [BODY_BOX.left, BODY_BOX.right])
        for (const dy of [BODY_BOX.top, BODY_BOX.bottom])
          for (const dz of [BODY_BOX.near, BODY_BOX.far]) {
            corner.set(headWorld.x + dx, headWorld.y + dy, headWorld.z + dz).project(camera);
            const sx = canvasRect.left + (corner.x * 0.5 + 0.5) * canvasRect.width;
            const sy = canvasRect.top + (-corner.y * 0.5 + 0.5) * canvasRect.height;
            minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
            minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
          }
      const x = Math.max(canvasRect.left, minX);
      const y = Math.max(canvasRect.top, minY);
      characterBounds.rect = {
        x,
        y,
        w: Math.max(0, Math.min(canvasRect.right, maxX) - x),
        h: Math.max(0, Math.min(canvasRect.bottom, maxY) - y),
      };
      characterBounds.visible = true;
    };

    /** Where his head points, depending on what the tracker is showing. */
    const headTarget = (now: number, pointer: { x: number; y: number }) => {
      if (shown.look === "viewer") {
        return { x: Math.sin(now / 1700) * 0.12, y: 0.12 + Math.sin(now / 2300) * 0.06 };
      }
      if (shown.look === "explore") {
        if (now > nextExplore) {
          exploreTarget = { x: 0.55 + Math.random() * 0.45, y: -0.1 + Math.random() * 0.35 };
          nextExplore = now + sampleFixationMs() * 2.2;
        }
        return exploreTarget;
      }
      return pointer;
    };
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
          tracker = createEyeTrackingGlasses();
          headBone.attach(tracker.group);
        }
        stage.add(character);
        scene.add(stage);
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
      if (!character || !isShown()) {
        characterBounds.visible = false;
        return;
      }

      // First time the character comes on stage: lights up and say hello.
      if (!introPlayed && startIntro) {
        introPlayed = true;
        light.turnOnLights();
        startIntro();
        window.setTimeout(putOnGlasses, 700);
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
        updateTracker(delta, now);
        if (shown.look !== "pointer") {
          target = headTarget(now, target);
          lerp = { x: 0.1, y: 0.1 };
        }
        liveGaze.x = target.x;
        liveGaze.y = target.y;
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
        applyFocus();
      }
      renderer.render(scene, camera);
      publishBounds();
    };
    animate();

    return () => {
      disposed = true;
      characterBounds.visible = false;
      cancelAnimationFrame(frameId);
      window.removeEventListener(TRACKER_MODE_EVENT, onTrackerMode);
      if (tracker) gsap.killTweensOf([tracker.rig.position, tracker.rig.rotation]);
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
