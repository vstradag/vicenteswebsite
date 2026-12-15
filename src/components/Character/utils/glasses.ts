import * as THREE from "three";
import { LED_COUNT } from "../../../lib/eyeCameraFeed";
import type { TrackerVisuals } from "../../../lib/eyeTrackerState";
import { PALETTE } from "../../../lib/palette";

/**
 * A wearable eye tracker for the character, built in the character's
 * bind-pose coordinates (head ~3 units wide, eyes around y = 13.25, face
 * front around z = 1). Attach `group` to the head bone with
 * `headBone.attach(group)` right after the model loads.
 *
 * Hardware (always visible once worn): frame, scene camera, two eye
 * cameras under the lenses, infrared LEDs around each lens, cable.
 * Visualisation (faded in by `apply`): IR rays, eye-camera view cones,
 * corneal glints, fitted pupil outlines and the gaze ray.
 */

const EYE_Y = 13.33;
const FRONT = 1.06;
const EYE_X = 0.46;
const RIM_R = 0.38;
const RIM_SCALE = new THREE.Vector3(1.0, 0.78, 1);
/** Where the painted pupils sit on the eye mesh. */
const PUPIL = { x: 0.44, y: 13.29, z: 1.075 };
const IR = 0xff3344;

type Fade = { material: THREE.Material & { opacity: number }; max: number; key: "led" | "irRays" | "cameraCones" | "glints" | "detection" | "gazeRay" };

export type EyeTracker = {
  group: THREE.Group;
  /** Pivot for the put-on animation (at the glasses' centre). */
  rig: THREE.Group;
  restPosition: THREE.Vector3;
  /** Update the tracker's look; `viewer` is the camera position in world space. */
  apply: (v: TrackerVisuals, timeMs: number, viewer: THREE.Vector3) => void;
};

const glow = (color: THREE.ColorRepresentation) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });

export function createEyeTrackingGlasses(): EyeTracker {
  const group = new THREE.Group();
  group.name = "eyeTrackingGlasses";
  // The rig pivots around the glasses' centre; parts keep bind-pose coordinates.
  const rig = new THREE.Group();
  const restPosition = new THREE.Vector3(0, EYE_Y, 0.9);
  rig.position.copy(restPosition);
  const parts = new THREE.Group();
  parts.position.copy(restPosition).multiplyScalar(-1);
  rig.add(parts);
  group.add(rig);

  const frame = new THREE.MeshStandardMaterial({ color: 0x0e1210, roughness: 0.4, metalness: 0.35 });
  const lens = new THREE.MeshStandardMaterial({ color: 0xcfeedd, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.2, depthWrite: false });
  const glass = new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 0.08, metalness: 0.8 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x2a0606, emissive: IR, emissiveIntensity: 0 });
  const status = new THREE.MeshStandardMaterial({ color: 0x2a1f12, emissive: PALETTE.detection, emissiveIntensity: 0 });
  const fades: Fade[] = [];
  const fading = (key: Fade["key"], color: THREE.ColorRepresentation, max: number) => {
    const m = glow(color);
    fades.push({ material: m, max, key });
    return m;
  };

  const tube = (points: THREE.Vector3[], radius: number, material: THREE.Material, segments = 40) =>
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 10, false), material);

  const leds: THREE.Mesh[] = [];
  const halos: THREE.Mesh[] = [];
  const haloMat = fading("led", IR, 0.4);
  const rayMat = fading("irRays", IR, 0.4);
  const coneMat = fading("cameraCones", 0xff5566, 0.16);
  const glintMat = fading("glints", 0xffffff, 1);
  const detectMat = fading("detection", PALETTE.detection, 0.95);
  // The cartoon eyes sit in front of any lens-plane overlay, so the pupil
  // outline and glints draw on top; `apply` fades them out unless we see
  // the eyes from the front, so they never show through the head.
  detectMat.depthTest = false;
  glintMat.depthTest = false;
  const gazeMat = fading("gazeRay", 0xff3b3b, 0.75);

  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(RIM_R, 0.034, 10, 48), frame);
    rim.scale.copy(RIM_SCALE);
    rim.position.set(side * EYE_X, EYE_Y, FRONT);
    rim.rotation.y = side * 0.14;
    parts.add(rim);

    const pane = new THREE.Mesh(new THREE.CircleGeometry(RIM_R, 40), lens);
    pane.scale.copy(rim.scale);
    pane.position.copy(rim.position).add(new THREE.Vector3(0, 0, -0.01));
    pane.rotation.copy(rim.rotation);
    parts.add(pane);

    const pupil = new THREE.Vector3(side * PUPIL.x, PUPIL.y, PUPIL.z);

    // Infrared LEDs ringing the lens, each with a halo and a ray to the eye.
    for (let i = 0; i < LED_COUNT; i++) {
      const a = (i / LED_COUNT) * Math.PI * 2 + Math.PI / LED_COUNT;
      const p = new THREE.Vector3(Math.cos(a) * RIM_R * RIM_SCALE.x, Math.sin(a) * RIM_R * RIM_SCALE.y, 0.03)
        .applyEuler(rim.rotation)
        .add(rim.position);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 10), ledMat.clone());
      led.position.copy(p);
      parts.add(led);
      leds.push(led);
      const halo = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), haloMat);
      halo.position.copy(p).add(new THREE.Vector3(0, 0, 0.012));
      parts.add(halo);
      halos.push(halo);
      const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.012, p.distanceTo(pupil), 6), rayMat);
      ray.position.copy(p).add(pupil).multiplyScalar(0.5);
      ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pupil.clone().sub(p).normalize());
      parts.add(ray);

      // Corneal reflection of this LED (a glint), close around the pupil.
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), glintMat);
      glint.position.set(pupil.x + Math.cos(a) * 0.075, pupil.y + Math.sin(a) * 0.055, pupil.z + 0.005);
      parts.add(glint);
    }

    // Eye camera under the lens, near the nose, looking up at the eye.
    const camPos = new THREE.Vector3(side * 0.22, EYE_Y - 0.3, FRONT + 0.03);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.09), frame);
    body.position.copy(camPos);
    body.lookAt(pupil.x, pupil.y, pupil.z + 0.3);
    parts.add(body);
    const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 16), glass);
    camLens.position.copy(camPos).add(new THREE.Vector3(side * 0.02, 0.03, 0.06));
    camLens.lookAt(pupil);
    camLens.rotateX(Math.PI / 2);
    parts.add(camLens);
    const camLed = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), ledMat.clone());
    camLed.position.copy(camPos).add(new THREE.Vector3(side * -0.05, 0.05, 0.06));
    parts.add(camLed);
    leds.push(camLed);

    // What the eye camera films: a view cone from its lens to the eye.
    const coneLen = camLens.position.distanceTo(pupil);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.3, coneLen, 28, 1, true), coneMat);
    cone.position.copy(camLens.position).add(pupil).multiplyScalar(0.5);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), pupil.clone().sub(camLens.position).normalize());
    parts.add(cone);

    // The tracker's fitted pupil outline and crosshair.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.009, 6, 40), detectMat);
    ring.scale.set(1, 0.8, 1);
    ring.position.set(pupil.x, pupil.y, pupil.z + 0.012);
    parts.add(ring);
    for (const [w, h] of [
      [0.34, 0.008],
      [0.008, 0.28],
    ]) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(w, h), detectMat);
      bar.position.copy(ring.position);
      parts.add(bar);
    }

    // Arm: from the hinge, along the side of the head, hooking behind the ear.
    parts.add(
      tube(
        [
          new THREE.Vector3(side * 0.86, EYE_Y + 0.16, FRONT - 0.1),
          new THREE.Vector3(side * 1.14, EYE_Y + 0.14, 0.72),
          new THREE.Vector3(side * 1.34, EYE_Y + 0.1, 0.3),
          new THREE.Vector3(side * 1.42, EYE_Y, 0.0),
          new THREE.Vector3(side * 1.36, EYE_Y - 0.28, -0.16),
        ],
        0.04,
        frame
      )
    );
  }

  // Brow bar and nose bridge.
  parts.add(
    tube(
      [
        new THREE.Vector3(-0.88, EYE_Y + 0.18, FRONT - 0.12),
        new THREE.Vector3(-0.46, EYE_Y + 0.27, FRONT + 0.02),
        new THREE.Vector3(0, EYE_Y + 0.25, FRONT + 0.05),
        new THREE.Vector3(0.46, EYE_Y + 0.27, FRONT + 0.02),
        new THREE.Vector3(0.88, EYE_Y + 0.18, FRONT - 0.12),
      ],
      0.05,
      frame
    )
  );
  parts.add(tube([new THREE.Vector3(-0.1, EYE_Y + 0.02, FRONT), new THREE.Vector3(0, EYE_Y + 0.08, FRONT + 0.04), new THREE.Vector3(0.1, EYE_Y + 0.02, FRONT)], 0.03, frame, 12));

  // Scene camera: records what he sees. The gaze ray leaves from it.
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.14), frame);
  housing.position.set(0, EYE_Y + 0.25, FRONT + 0.11);
  parts.add(housing);
  const sceneLens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 24), glass);
  sceneLens.rotation.x = Math.PI / 2;
  sceneLens.position.set(0, EYE_Y + 0.25, FRONT + 0.19);
  parts.add(sceneLens);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), status);
  light.position.set(0.12, EYE_Y + 0.3, FRONT + 0.18);
  parts.add(light);
  const rayLen = 9;
  const gazeRay = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, rayLen, 8), gazeMat);
  gazeRay.rotation.x = Math.PI / 2;
  gazeRay.position.set(0, EYE_Y + 0.05, FRONT + rayLen / 2 + 0.1);
  parts.add(gazeRay);
  const gazeEnd = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 32), gazeMat);
  gazeEnd.position.set(0, EYE_Y + 0.05, FRONT + rayLen + 0.1);
  parts.add(gazeEnd);

  // Cable from the right arm down to the (off-screen) recording unit.
  parts.add(
    tube(
      [
        new THREE.Vector3(1.36, EYE_Y - 0.28, -0.16),
        new THREE.Vector3(1.3, EYE_Y - 0.75, -0.3),
        new THREE.Vector3(1.12, EYE_Y - 1.3, -0.32),
        new THREE.Vector3(0.9, EYE_Y - 1.9, -0.2),
      ],
      0.026,
      frame
    )
  );

  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.renderOrder = (mesh.material as THREE.Material).blending === THREE.AdditiveBlending ? 2 : 0;
    }
  });
  rig.visible = false;

  const forward = new THREE.Vector3();
  const toViewer = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const worldQuat = new THREE.Quaternion();

  /** 1 when we look at his face from the front, 0 from about 30° to the side. */
  const frontality = (viewer: THREE.Vector3) => {
    rig.getWorldPosition(centre);
    rig.getWorldQuaternion(worldQuat);
    forward.set(0, 0, 1).applyQuaternion(worldQuat);
    toViewer.copy(viewer).sub(centre).normalize();
    return THREE.MathUtils.smoothstep(forward.dot(toViewer), 0.86, 0.96);
  };

  const apply = (v: TrackerVisuals, timeMs: number, viewer: THREE.Vector3) => {
    rig.visible = v.glasses;
    if (!v.glasses) return;
    const front = frontality(viewer);
    const flicker = 0.82 + 0.18 * Math.sin(timeMs / 180);
    leds.forEach((led, i) => {
      const m = led.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = v.led * (1.6 + 0.6 * Math.sin(timeMs / 240 + i * 0.7));
    });
    halos.forEach((h) => h.scale.setScalar(0.85 + 0.25 * flicker));
    status.emissiveIntensity = 0.6 + v.led * (1.2 + Math.sin(timeMs / 260) * 1.0);
    for (const f of fades) {
      const pulse = f.key === "irRays" || f.key === "cameraCones" ? flicker : 1;
      const onTop = f.key === "detection" || f.key === "glints" ? front : 1;
      f.material.opacity = v[f.key] * f.max * pulse * onTop;
    }
  };

  return { group, rig, restPosition, apply };
}
