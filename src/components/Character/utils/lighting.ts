import * as THREE from "three";
import { gsap } from "gsap";
import { PALETTE } from "../../../lib/palette";

const setLighting = (scene: THREE.Scene) => {
  const directionalLight = new THREE.DirectionalLight(PALETTE.cream, 0);
  directionalLight.intensity = 0;
  directionalLight.position.set(-0.47, -0.32, -1);
  directionalLight.castShadow = true;
  directionalLight.shadow.mapSize.width = 1024;
  directionalLight.shadow.mapSize.height = 1024;
  directionalLight.shadow.camera.near = 0.5;
  directionalLight.shadow.camera.far = 50;
  scene.add(directionalLight);

  // Soft studio fill in the palette: cream from above, camel from below.
  // It replaces the HDR environment the model shipped with, whose magenta
  // highlights clashed with the paper palette.
  const fill = new THREE.HemisphereLight(PALETTE.cream, PALETTE.camel, 0);
  scene.add(fill);

  const pointLight = new THREE.PointLight(PALETTE.camel, 0, 24, 3);
  pointLight.position.set(3, 12, 4);
  pointLight.castShadow = true;
  scene.add(pointLight);
  const screenWorldPos = new THREE.Vector3();
  const screenWorldQuat = new THREE.Quaternion();
  const screenGlowOffset = new THREE.Vector3(0, 0.12, 0.55);
  const screenGlowPos = new THREE.Vector3();

  function setPointLight(screenLight: THREE.Object3D | null) {
    const material = (screenLight as THREE.Mesh | null)?.material as
      | THREE.MeshStandardMaterial
      | undefined;
    if (screenLight && material && material.opacity > 0.9) {
      screenLight.getWorldPosition(screenWorldPos);
      screenLight.getWorldQuaternion(screenWorldQuat);
      screenGlowPos.copy(screenGlowOffset).applyQuaternion(screenWorldQuat);
      pointLight.position.copy(screenWorldPos).add(screenGlowPos);
      pointLight.intensity = material.emissiveIntensity * 11;
    } else {
      pointLight.intensity = 0;
    }
  }
  const duration = 2;
  const ease = "power2.inOut";
  function turnOnLights() {
    gsap.to(fill, {
      intensity: 1.8,
      duration: duration,
      ease: ease,
    });
    gsap.to(directionalLight, {
      intensity: 1,
      duration: duration,
      ease: ease,
    });
    gsap.to(".character-rim", {
      y: "55%",
      opacity: 1,
      delay: 0.2,
      duration: 2,
    });
  }

  return { setPointLight, turnOnLights };
};

export default setLighting;
