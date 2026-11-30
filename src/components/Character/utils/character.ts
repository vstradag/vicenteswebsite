import * as THREE from "three";
import { DRACOLoader, GLTF, GLTFLoader } from "three-stdlib";
import { decryptFile } from "./decrypt";

const setCharacter = (
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera
) => {
  const loader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath("/draco/");
  loader.setDRACOLoader(dracoLoader);

  const loadCharacter = async (): Promise<GLTF> => {
    const decrypted = await decryptFile("/models/character.enc", "Character3D#@");
    const blobUrl = URL.createObjectURL(new Blob([decrypted]));
    try {
      const gltf = await loader.loadAsync(blobUrl);
      const character = gltf.scene;
      await renderer.compileAsync(character, camera, scene);

      character.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        mesh.frustumCulled = true;
        if (!mesh.material || Array.isArray(mesh.material)) return;

        const material = mesh.material as THREE.MeshStandardMaterial;
        material.precision = "mediump";

        // The GLB ships with a reflective HDR setup and an internal
        // "screenlight" emissive mesh. Re-tint both in code so the character
        // follows the site's green palette instead of the original magenta.
        if ("envMapIntensity" in material) material.envMapIntensity = 0.08;

        const materialName = material.name?.toLowerCase() ?? "";
        const meshName = mesh.name?.toLowerCase() ?? "";
        const isScreenLight =
          materialName.includes("screenlight") ||
          meshName.includes("glass") ||
          meshName.includes("screenlight");
        if (isScreenLight) {
          // Keep this mesh as an invisible anchor for lighting; the geometry
          // itself renders as a stray white square.
          mesh.visible = false;
          material.color = new THREE.Color(0x61f08b);
          material.emissive = new THREE.Color(0x61f08b);
          material.emissiveIntensity = 2.4;
          material.map = null;
          material.emissiveMap = null;
          material.needsUpdate = true;
        }
      });

      const footR = character.getObjectByName("footR");
      const footL = character.getObjectByName("footL");
      if (footR) footR.position.y = 3.36;
      if (footL) footL.position.y = 3.36;
      return gltf;
    } finally {
      URL.revokeObjectURL(blobUrl);
      dracoLoader.dispose();
    }
  };

  return { loadCharacter };
};

export default setCharacter;
