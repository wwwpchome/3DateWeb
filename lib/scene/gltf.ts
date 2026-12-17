import * as THREE from "three";

const PIXEL = "data:image/gif;base64,R0lGODlhAQABAAAAACwAAAAAAQABAAA=";

function safeManager(): THREE.LoadingManager {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (url.startsWith("data:") || url.startsWith("blob:")) return url;
    try {
      const parsed = new URL(url, "http://localhost");
      if (parsed.pathname.startsWith("/draco/")) return url;
    } catch {
      return PIXEL;
    }
    return PIXEL;
  });
  return manager;
}

export async function parseGltf(buffer: ArrayBuffer): Promise<THREE.Group> {
  const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([
    import("three/examples/jsm/loaders/GLTFLoader.js"),
    import("three/examples/jsm/loaders/DRACOLoader.js"),
  ]);
  const manager = safeManager();
  const loader = new GLTFLoader(manager);
  const draco = new DRACOLoader(manager);
  draco.setDecoderPath("/draco/");
  loader.setDRACOLoader(draco);
  try {
    const gltf = await loader.parseAsync(buffer, "");
    return gltf.scene;
  } finally {
    draco.dispose();
  }
}

export function stripUtilityNodes(root: THREE.Object3D) {
  const remove: THREE.Object3D[] = [];
  root.traverse((obj) => {
    const light = obj as THREE.Light;
    const camera = obj as THREE.Camera;
    if (light.isLight || camera.isCamera) remove.push(obj);
  });
  for (const obj of remove) obj.removeFromParent();
}

export function enableShadows(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
}

export function disposeObject(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (!mesh.material) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) materials.add(material);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value && typeof value === "object" && (value as THREE.Texture).isTexture) textures.add(value as THREE.Texture);
    }
    material.dispose();
  }
  for (const texture of textures) texture.dispose();
  for (const geometry of geometries) geometry.dispose();
}
