import * as THREE from "three";
import type { HairStyle } from "../types";

function strandMaterial(base: THREE.Color, roughness: number, metalness = 0.08): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: base.clone().offsetHSL(0, 0.02, (Math.random() - 0.5) * 0.06),
    roughness,
    metalness,
  });
}

/** Layered sculpted 3D hair with roughness / color variation instead of a flat grey cap. */
export function createHair(style: HairStyle, material: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  if (style === "none") return group;

  const baseColor =
    material instanceof THREE.MeshStandardMaterial
      ? material.color.clone()
      : new THREE.Color("#3a2a24");

  const add = (mesh: THREE.Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  const scalp = strandMaterial(baseColor, 0.62, 0.04);
  const mid = strandMaterial(baseColor.clone().offsetHSL(0, 0.04, 0.04), 0.55, 0.06);
  const tip = strandMaterial(baseColor.clone().offsetHSL(0.01, -0.02, -0.05), 0.72, 0.03);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), scalp);
  if (style === "short") {
    cap.scale.set(0.95, 0.42, 0.94);
    add(cap, 0, 0.31, -0.055, -0.7);
    for (const [x, z, s] of [[-0.05, -0.02, 0.9], [0.05, -0.02, 0.9], [0, -0.07, 1]] as const) {
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.04 * s, 12, 10), mid);
      tuft.scale.set(1.1, 0.45, 0.9);
      add(tuft, x, 0.27, z, -0.55);
    }
  } else {
    cap.scale.set(1.08, 0.55, 1.05);
    add(cap, 0, 0.265, -0.03, -0.22);
  }

  if (style !== "short") {
    const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.058, 16, 10), mid);
    fringe.scale.set(2.05, 0.18, 0.35);
    add(fringe, 0, 0.225, 0.035, -0.12);
    for (const x of [-0.06, 0.06]) {
      const bang = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.04, 3, 8), tip);
      add(bang, x, 0.2, 0.055, 0.35);
    }
  }

  if (style === "bob" || style === "long" || style === "wavy") {
    const length = style === "long" ? 0.26 : style === "wavy" ? 0.18 : 0.12;
    const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, length, 5, 12), mid);
    add(back, 0, 0.15 - length * 0.32, -0.075, -0.22);
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, length * 0.95, 4, 10), tip);
      add(lock, side * 0.11, 0.13 - length * 0.22, -0.01, -0.1, 0, side * 0.12);
      const under = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, length * 0.7, 3, 8), scalp);
      add(under, side * 0.08, 0.1 - length * 0.15, -0.05, -0.2, 0, side * 0.05);
    }
  }

  if (style === "wavy") {
    for (const side of [-1, 1]) {
      const wave = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.013, 8, 18, Math.PI), mid);
      add(wave, side * 0.115, 0.075, -0.02, 0.25, side * 0.55, side * 0.85);
      const wave2 = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.01, 8, 14, Math.PI), tip);
      add(wave2, side * 0.1, 0.04, -0.03, 0.1, side * 0.4, side * 0.6);
    }
  }

  if (style === "bun") {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.052, 18, 14), mid);
    add(bun, 0, 0.315, -0.04);
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.01, 8, 16), tip);
    add(wrap, 0, 0.3, -0.04, Math.PI / 2, 0, 0.2);
  }

  if (style === "long") {
    for (const side of [-1, 1]) {
      const cascade = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.2, 4, 8), tip);
      add(cascade, side * 0.09, 0.02, -0.04, 0.15, 0, side * 0.08);
    }
  }

  return group;
}
