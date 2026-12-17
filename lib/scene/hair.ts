import * as THREE from "three";
import type { HairStyle } from "../types";

/** Hair sits on the crown and falls behind the cheeks. The sculpted face occupies y 0.14–0.22, z > 0. */
export function createHair(style: HairStyle, material: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  if (style === "none") return group;

  const add = (mesh: THREE.Mesh, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    group.add(mesh);
  };

  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), material);
  if (style === "short") {
    cap.scale.set(0.92, 0.4, 0.9);
    add(cap, 0, 0.31, -0.07, -0.75);
  } else {
    cap.scale.set(1.05, 0.5, 1);
    add(cap, 0, 0.27, -0.04, -0.28);
  }

  if (style !== "short") {
    const fringe = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 8), material);
    fringe.scale.set(1.9, 0.16, 0.28);
    add(fringe, 0, 0.228, 0.03, -0.1);
  }

  if (style === "bob" || style === "long" || style === "wavy") {
    const length = style === "long" ? 0.22 : style === "wavy" ? 0.16 : 0.1;
    const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, length, 4, 10), material);
    add(back, 0, 0.16 - length * 0.35, -0.07, -0.25);
    const lockL = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, length * 0.9, 3, 8), material);
    const lockR = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, length * 0.9, 3, 8), material);
    add(lockL, -0.105, 0.14 - length * 0.2, -0.02, -0.08, 0, 0.08);
    add(lockR, 0.105, 0.14 - length * 0.2, -0.02, -0.08, 0, -0.08);
  }

  if (style === "wavy") {
    const wave = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 16, Math.PI), material);
    add(wave, -0.11, 0.08, -0.03, 0.2, 0.5, 0.8);
    const waveR = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 8, 16, Math.PI), material);
    add(waveR, 0.11, 0.07, -0.03, 0.2, -0.5, -0.8);
  }

  if (style === "bun") {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), material);
    add(bun, 0, 0.305, -0.03);
  }

  return group;
}
