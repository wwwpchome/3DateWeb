import * as THREE from "three";
import type { PropKind } from "../types";

function lathe(points: THREE.Vector2[], material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(points, 20), material);
  mesh.castShadow = true;
  return mesh;
}

export function createDrink(kind: PropKind): THREE.Group {
  const group = new THREE.Group();
  if (kind === "glass") {
    const glass = new THREE.MeshPhysicalMaterial({
      color: "#fff4ee",
      roughness: 0.08,
      metalness: 0,
      transmission: 0.86,
      thickness: 0.2,
      transparent: true,
      ior: 1.45,
    });
    const bowl = lathe(
      [
        new THREE.Vector2(0.004, 0.045),
        new THREE.Vector2(0.028, 0.05),
        new THREE.Vector2(0.034, 0.09),
        new THREE.Vector2(0.02, 0.12),
      ],
      glass,
    );
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 8), glass);
    stem.position.y = 0.025;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 12), glass);
    const wine = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 16, 12),
      new THREE.MeshStandardMaterial({ color: "#7a1c34", roughness: 0.25 }),
    );
    wine.scale.y = 0.7;
    wine.position.y = 0.078;
    group.add(bowl, stem, foot, wine);
  } else if (kind === "cup") {
    const paper = new THREE.MeshStandardMaterial({ color: "#f4efe6", roughness: 0.72 });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.07, 16), paper);
    cup.position.y = 0.04;
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.029, 0.029, 0.012, 16),
      new THREE.MeshStandardMaterial({ color: "#c65b4a", roughness: 0.6 }),
    );
    band.position.y = 0.05;
    group.add(cup, band);
  } else {
    const ceramic = new THREE.MeshStandardMaterial({ color: "#f7f1ea", roughness: 0.45 });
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
      new THREE.TorusGeometry(0.016, 0.004, 8, 14, Math.PI),
      ceramic,
    );
    handle.position.set(0.032, 0.04, 0);
    handle.rotation.z = -Math.PI / 2;
    const coffee = new THREE.Mesh(
      new THREE.CircleGeometry(0.026, 16),
      new THREE.MeshStandardMaterial({ color: "#4a2c22", roughness: 0.4 }),
    );
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.055;
    group.add(mug, handle, coffee);
  }
  group.scale.setScalar(0.92);
  return group;
}

export function createFlower(): THREE.Group {
  const group = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.005, 0.12, 6),
    new THREE.MeshStandardMaterial({ color: "#2f6a3a", roughness: 0.7 }),
  );
  stem.position.y = 0.06;
  const petal = new THREE.MeshStandardMaterial({ color: "#c4374e", roughness: 0.45 });
  for (let i = 0; i < 5; i += 1) {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), petal);
    const a = (i / 5) * Math.PI * 2;
    mesh.position.set(Math.cos(a) * 0.016, 0.125, Math.sin(a) * 0.016);
    mesh.scale.set(1, 0.7, 0.8);
    group.add(mesh);
  }
  const heart = new THREE.Mesh(
    new THREE.SphereGeometry(0.01, 8, 8),
    new THREE.MeshStandardMaterial({ color: "#f2d16b", roughness: 0.4 }),
  );
  heart.position.y = 0.128;
  group.add(stem, heart);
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
