import * as THREE from "three";

/**
 * A wearable eye tracker for the character: brow bar, two lens rims ringed
 * with infrared illuminators, a forward-facing scene camera with a status
 * light, arms over the ears and the cable to the recording unit. A generic
 * design in the style of research eye-tracking glasses.
 *
 * Built in the character's bind-pose coordinates (the head is ~3 units wide,
 * eyes around y = 13.25, face front around z = 1); attach it to the head bone
 * with `headBone.attach(glasses)` right after the model loads.
 */
export function createEyeTrackingGlasses() {
  const group = new THREE.Group();
  group.name = "eyeTrackingGlasses";

  const frame = new THREE.MeshStandardMaterial({ color: 0x0e1210, roughness: 0.4, metalness: 0.35 });
  const lens = new THREE.MeshStandardMaterial({
    color: 0xcfeedd,
    transparent: true,
    opacity: 0.14,
    roughness: 0.05,
    metalness: 0.2,
    depthWrite: false,
  });
  const ir = new THREE.MeshStandardMaterial({ color: 0x1a0505, emissive: 0x8a1212, emissiveIntensity: 0.9 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 0.08, metalness: 0.8 });
  const status = new THREE.MeshStandardMaterial({ color: 0x0a3015, emissive: 0x61f08b, emissiveIntensity: 2.2 });
  status.name = "eyeTrackerStatus";

  const eyeY = 13.33;
  const front = 1.06;
  const eyeX = 0.46;
  const rimR = 0.38;
  const rimScale = new THREE.Vector3(1.0, 0.78, 1);
  const tube = (points: THREE.Vector3[], radius: number, material: THREE.Material, segments = 40) =>
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 10, false), material);

  // Lens rims (elliptical) with a faint lens, tilted to follow the face.
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.034, 10, 48), frame);
    rim.scale.copy(rimScale);
    rim.position.set(side * eyeX, eyeY, front);
    rim.rotation.y = side * 0.14;
    group.add(rim);

    const pane = new THREE.Mesh(new THREE.CircleGeometry(rimR, 40), lens);
    pane.scale.copy(rim.scale);
    pane.position.copy(rim.position).add(new THREE.Vector3(0, 0, -0.01));
    pane.rotation.copy(rim.rotation);
    group.add(pane);

    // Infrared illuminators around the rim (what lets the eye cameras see the pupils).
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), ir);
      led.position.set(Math.cos(a) * rimR * rimScale.x, Math.sin(a) * rimR * rimScale.y, 0.03);
      led.position.applyEuler(rim.rotation).add(rim.position);
      group.add(led);
    }

    // Arm: from the hinge, along the side of the head, hooking behind the ear.
    group.add(
      tube(
        [
          new THREE.Vector3(side * 0.86, eyeY + 0.16, front - 0.1),
          new THREE.Vector3(side * 1.14, eyeY + 0.14, 0.72),
          new THREE.Vector3(side * 1.34, eyeY + 0.1, 0.3),
          new THREE.Vector3(side * 1.42, eyeY, 0.0),
          new THREE.Vector3(side * 1.36, eyeY - 0.28, -0.16),
        ],
        0.04,
        frame
      )
    );
  }

  // Brow bar across the top of both lenses.
  group.add(
    tube(
      [
        new THREE.Vector3(-0.88, eyeY + 0.18, front - 0.12),
        new THREE.Vector3(-0.46, eyeY + 0.27, front + 0.02),
        new THREE.Vector3(0, eyeY + 0.25, front + 0.05),
        new THREE.Vector3(0.46, eyeY + 0.27, front + 0.02),
        new THREE.Vector3(0.88, eyeY + 0.18, front - 0.12),
      ],
      0.05,
      frame
    )
  );

  // Nose bridge.
  group.add(
    tube(
      [new THREE.Vector3(-0.1, eyeY + 0.02, front), new THREE.Vector3(0, eyeY + 0.08, front + 0.04), new THREE.Vector3(0.1, eyeY + 0.02, front)],
      0.03,
      frame,
      12
    )
  );

  // Scene camera above the bridge: records what the wearer sees.
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.14), frame);
  housing.position.set(0, eyeY + 0.25, front + 0.11);
  group.add(housing);
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 24), glass);
  camLens.rotation.x = Math.PI / 2;
  camLens.position.set(0, eyeY + 0.25, front + 0.19);
  group.add(camLens);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), status);
  light.position.set(0.12, eyeY + 0.3, front + 0.18);
  group.add(light);

  // Cable from the right arm down to the (off-screen) recording unit.
  group.add(
    tube(
      [
        new THREE.Vector3(1.36, eyeY - 0.28, -0.16),
        new THREE.Vector3(1.3, eyeY - 0.75, -0.3),
        new THREE.Vector3(1.12, eyeY - 1.3, -0.32),
        new THREE.Vector3(0.9, eyeY - 1.9, -0.2),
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
    }
  });

  return { group, statusMaterial: status };
}
