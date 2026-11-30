import * as THREE from "three";
import { setCharTimeline } from "../../utils/GsapScroll";

export default function handleResize(
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  canvasDiv: React.RefObject<HTMLDivElement>,
  character: THREE.Object3D
) {
  if (!canvasDiv.current) return;
  const { width, height } = canvasDiv.current.getBoundingClientRect();
  if (width < 2 || height < 2) return;
  renderer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  // Only rebuild the character's own scroll timelines; other sections'
  // ScrollTriggers (Work, Contact, text reveals) must survive a resize.
  setCharTimeline(character, camera);
}
