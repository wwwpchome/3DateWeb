import * as THREE from "three";
import type { PropKind } from "../types";

function lathe(points: THREE.Vector2[], material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(points, 24), material);
  mesh.castShadow = true;
  return mesh;
}

function glassMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: "#fff8f2",
    roughness: 0.04,
    metalness: 0,
    transmission: 0.92,
    thickness: 0.28,
    ior: 1.5,
    transparent: true,
    opacity: 1,
    attenuationColor: "#ffe8d8",
    attenuationDistance: 1.4,
  });
}

export function createDrink(kind: PropKind): THREE.Group {
  const group = new THREE.Group();
  if (kind === "glass") {
    const glass = glassMaterial();
    const bowl = lathe(
      [
        new THREE.Vector2(0.004, 0.045),
        new THREE.Vector2(0.028, 0.05),
        new THREE.Vector2(0.036, 0.092),
        new THREE.Vector2(0.02, 0.125),
      ],
      glass,
    );
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.052, 12), glass);
    stem.position.y = 0.025;
    stem.castShadow = true;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 16), glass);
    foot.castShadow = true;
    const wine = new THREE.Mesh(
      new THREE.SphereGeometry(0.023, 18, 14),
      new THREE.MeshStandardMaterial({
        color: "#6e1830",
        roughness: 0.2,
        metalness: 0.05,
        transparent: true,
        opacity: 0.94,
      }),
    );
    wine.scale.y = 0.68;
    wine.position.y = 0.08;
    group.add(bowl, stem, foot, wine);
  } else if (kind === "cup") {
    const paper = new THREE.MeshStandardMaterial({ color: "#f4efe6", roughness: 0.68 });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.07, 18), paper);
    cup.position.y = 0.04;
    cup.castShadow = true;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0295, 0.0295, 0.014, 18),
      new THREE.MeshStandardMaterial({ color: "#c65b4a", roughness: 0.55 }),
    );
    band.position.y = 0.05;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.027, 0.027, 0.008, 16),
      new THREE.MeshStandardMaterial({ color: "#ece4da", roughness: 0.5 }),
    );
    lid.position.y = 0.078;
    group.add(cup, band, lid);
  } else {
    const ceramic = new THREE.MeshStandardMaterial({ color: "#f7f1ea", roughness: 0.28, metalness: 0.04 });
    const mug = lathe(
      [
        new THREE.Vector2(0.004, 0),
        new THREE.Vector2(0.032, 0.004),
        new THREE.Vector2(0.036, 0.05),
        new THREE.Vector2(0.03, 0.072),
      ],
      ceramic,
    );
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.016, 0.004, 10, 18, Math.PI),
      ceramic,
    );
    handle.position.set(0.032, 0.04, 0);
    handle.rotation.z = -Math.PI / 2;
    handle.castShadow = true;
    const coffee = new THREE.Mesh(
      new THREE.CircleGeometry(0.026, 18),
      new THREE.MeshStandardMaterial({ color: "#4a2c22", roughness: 0.35 }),
    );
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.055;
    const saucer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.048, 0.006, 20),
      ceramic,
    );
    saucer.position.y = 0.002;
    group.add(saucer, mug, handle, coffee);
  }
  group.scale.setScalar(0.92);
  return group;
}

export function createFlower(): THREE.Group {
  const group = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0035, 0.005, 0.13, 8),
    new THREE.MeshStandardMaterial({ color: "#2f6a3a", roughness: 0.65 }),
  );
  stem.position.y = 0.065;
  stem.castShadow = true;
  const petal = new THREE.MeshStandardMaterial({ color: "#c4374e", roughness: 0.38, metalness: 0.02 });
  for (let i = 0; i < 6; i += 1) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), petal);
    const a = (i / 6) * Math.PI * 2;
    mesh.position.set(Math.cos(a) * 0.015, 0.13, Math.sin(a) * 0.015);
    mesh.scale.set(1.05, 0.65, 0.85);
    mesh.castShadow = true;
    group.add(mesh);
  }
  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.02, 10, 8),
    new THREE.MeshStandardMaterial({ color: "#3a7a42", roughness: 0.7 }),
  );
  leaf.scale.set(0.55, 0.18, 1.1);
  leaf.position.set(0.02, 0.07, 0);
  leaf.rotation.z = 0.5;
  const heart = new THREE.Mesh(
    new THREE.SphereGeometry(0.01, 10, 8),
    new THREE.MeshStandardMaterial({ color: "#f2d16b", roughness: 0.35, emissive: "#6a4a10", emissiveIntensity: 0.15 }),
  );
  heart.position.y = 0.132;
  group.add(stem, leaf, heart);
  return group;
}

export function createHeartTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new THREE.CanvasTexture(canvas);
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = "#e2556a";
  ctx.beginPath();
  ctx.moveTo(32, 54);
  ctx.bezierCurveTo(4, 36, 6, 16, 20, 14);
  ctx.bezierCurveTo(28, 12, 32, 20, 32, 20);
  ctx.bezierCurveTo(32, 20, 36, 12, 44, 14);
  ctx.bezierCurveTo(58, 16, 60, 36, 32, 54);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
