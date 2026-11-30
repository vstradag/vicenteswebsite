import type * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

let timelines: gsap.core.Timeline[] = [];
let screenFlicker: gsap.core.Timeline | null = null;
let flickerIntensity = 0;
let flickerTimer: number | null = null;

/** Tear down only the character's own scroll timelines. */
export function killCharTimeline() {
  timelines.forEach((tl) => {
    tl.scrollTrigger?.kill();
    tl.kill();
  });
  timelines = [];
  screenFlicker?.kill();
  screenFlicker = null;
  if (flickerTimer !== null) {
    window.clearInterval(flickerTimer);
    flickerTimer = null;
  }
}

/**
 * Scroll choreography for the 3D character (desktop only).
 *
 * Hero:  the portrait is the star; the character canvas is invisible.
 * About: the portrait and hero text fade out while the character fades in,
 *        turns towards the text and follows the pointer.
 * What I do: the camera pulls back to the desk scene, then it scrolls away.
 */
export function setCharTimeline(character: THREE.Object3D | null, camera: THREE.PerspectiveCamera) {
  killCharTimeline();
  if (!character) return;

  flickerTimer = window.setInterval(() => {
    flickerIntensity = Math.random();
  }, 200);

  let screenLight: THREE.Mesh | null = null;
  let monitor: THREE.Mesh | null = null;
  character.children.forEach((object) => {
    if (object.name === "Plane004") {
      object.children.forEach((child) => {
        const mesh = child as THREE.Mesh;
        const material = mesh.material as THREE.MeshStandardMaterial | undefined;
        if (!material) return;
        material.transparent = true;
        material.opacity = 0;
        if (material.name === "Material.027") {
          monitor = mesh;
          material.color.set("#FFFFFF");
        }
      });
    }
    if (object.name === "screenlight") {
      const mesh = object as THREE.Mesh;
      const material = mesh.material as THREE.MeshStandardMaterial;
      material.transparent = true;
      material.opacity = 0;
      material.emissive.set("#C8BFFF");
      screenFlicker = gsap.timeline({ repeat: -1, repeatRefresh: true }).to(material, {
        emissiveIntensity: () => flickerIntensity * 8,
        duration: () => Math.random() * 0.6,
        delay: () => Math.random() * 0.1,
      });
      screenLight = mesh;
    }
  });
  const neckBone = character.getObjectByName("spine005");

  if (window.innerWidth <= 1024) {
    const tM2 = gsap.timeline({
      scrollTrigger: { trigger: ".what-box-in", start: "top 70%", end: "bottom top" },
    });
    tM2.to(".what-box-in", { display: "flex", duration: 0.1, delay: 0 }, 0);
    timelines.push(tM2);
    return;
  }

  const tl1 = gsap.timeline({
    scrollTrigger: {
      trigger: ".landing-section",
      start: "top top",
      end: "bottom top",
      scrub: true,
      invalidateOnRefresh: true,
    },
  });
  tl1
    .fromTo(character.rotation, { y: 0 }, { y: 0.7, duration: 1 }, 0)
    .to(camera.position, { z: 22 }, 0)
    .fromTo(".character-model", { x: 0 }, { x: "-25%", duration: 1 }, 0)
    // Portrait out, character in.
    .fromTo(".character-model", { opacity: 0 }, { opacity: 1, duration: 0.45, ease: "none" }, 0.25)
    .to(".landing-container", { opacity: 0, duration: 0.4 }, 0)
    .to(".landing-container", { y: "40%", duration: 0.8 }, 0)
    .fromTo(".about-me", { y: "-50%" }, { y: "0%" }, 0);

  const tl2 = gsap.timeline({
    scrollTrigger: {
      trigger: ".about-section",
      start: "center 55%",
      end: "bottom top",
      scrub: true,
      invalidateOnRefresh: true,
    },
  });
  tl2
    .to(camera.position, { z: 75, y: 8.4, duration: 6, delay: 2, ease: "power3.inOut" }, 0)
    .to(".about-section", { y: "30%", duration: 6 }, 0)
    .to(".about-section", { opacity: 0, delay: 3, duration: 2 }, 0)
    .to(".character-model", { x: "-12%", delay: 2, duration: 5 }, 0)
    .to(character.rotation, { y: 0.92, x: 0.12, delay: 3, duration: 3 }, 0)
    .fromTo(".what-box-in", { display: "none" }, { display: "flex", duration: 0.1, delay: 6 }, 0)
    .fromTo(".character-rim", { opacity: 1, scaleX: 1.4 }, { opacity: 0, scale: 0, y: "-70%", duration: 5, delay: 2 }, 0.3);
  if (neckBone) tl2.to(neckBone.rotation, { x: 0.6, delay: 2, duration: 3 }, 0);
  if (monitor) {
    const m = monitor as THREE.Mesh;
    tl2
      .to(m.material, { opacity: 1, duration: 0.8, delay: 3.2 }, 0)
      .fromTo(m.position, { y: -10, z: 2 }, { y: 0, z: 0, delay: 1.5, duration: 3 }, 0);
  }
  if (screenLight) {
    tl2.to((screenLight as THREE.Mesh).material, { opacity: 1, duration: 0.8, delay: 4.5 }, 0);
  }

  const tl3 = gsap.timeline({
    scrollTrigger: {
      trigger: ".whatIDO",
      start: "top top",
      end: "bottom top",
      scrub: true,
      invalidateOnRefresh: true,
    },
  });
  tl3
    .fromTo(".character-model", { y: "0%" }, { y: "-100%", duration: 4, ease: "none", delay: 1 }, 0)
    .fromTo(".whatIDO", { y: 0 }, { y: "15%", duration: 2 }, 0)
    .to(character.rotation, { x: -0.04, duration: 2, delay: 1 }, 0);

  timelines.push(tl1, tl2, tl3);
}
