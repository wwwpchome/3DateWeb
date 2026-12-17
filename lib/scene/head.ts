import * as THREE from "three";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Anatomical sculpted head: skull, jaw, nose, ears seat, soft neck flare. Face +Z, neck base near y=0. */
export function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const src = new THREE.SphereGeometry(1, 64, 48);
  const pos = src.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);
    let x = ox * 0.93;
    let y = oy * 1.12;
    let z = oz * 1.04;

    // Cranial vault: slightly flatter crown, fuller occiput.
    const crown = smoothstep(0.35, 1.05, oy);
    x *= 1 - 0.06 * crown;
    z *= 1 - 0.04 * crown;
    y += 0.02 * crown;

    const occiput = Math.exp(-((oy - 0.15) ** 2) / 0.18) * Math.exp(-(ox ** 2) / 0.35) * Math.max(-oz, 0);
    z -= 0.08 * occiput;

    // Mandible taper + chin pad.
    const jaw = smoothstep(0.18, -0.95, oy);
    x *= 1 - 0.46 * jaw;
    z *= 1 - 0.18 * jaw;
    y -= 0.12 * jaw;

    const chin = Math.exp(-((oy + 0.68) ** 2) / 0.04) * Math.exp(-(ox ** 2) / 0.035);
    z += 0.09 * chin * Math.max(oz, 0);
    y -= 0.02 * chin;

    // Nose bridge + tip.
    const bridge = Math.exp(-((oy - 0.08) ** 2) / 0.02) * Math.exp(-(ox ** 2) / 0.0035);
    const tip = Math.exp(-((oy + 0.02) ** 2) / 0.008) * Math.exp(-(ox ** 2) / 0.003);
    z += (0.14 * bridge + 0.18 * tip) * Math.max(oz, 0);

    // Brow ridge and orbital sockets.
    const brow = Math.exp(-((oy - 0.34) ** 2) / 0.008) * Math.exp(-(ox ** 2) / 0.045);
    z += 0.07 * brow * Math.max(oz, 0);
    const socket = (cx: number) => Math.exp(-((oy - 0.16) ** 2) / 0.0035) * Math.exp(-((ox - cx) ** 2) / 0.0028);
    z -= 0.035 * (socket(-0.28) + socket(0.28)) * Math.max(oz, 0);

    // Soft lips and philtrum.
    const lips = Math.exp(-((oy + 0.36) ** 2) / 0.0035) * Math.exp(-(ox ** 2) / 0.012);
    z += 0.055 * lips * Math.max(oz, 0);
    const philtrum = Math.exp(-((oy + 0.22) ** 2) / 0.004) * Math.exp(-(ox ** 2) / 0.0018);
    z += 0.012 * philtrum * Math.max(oz, 0);

    // Cheekbones.
    const cheek = Math.exp(-((oy + 0.02) ** 2) / 0.055) * Math.exp(-((Math.abs(ox) - 0.4) ** 2) / 0.028);
    x += Math.sign(ox || 1) * 0.055 * cheek;
    z += 0.02 * cheek * Math.max(oz, 0);

    // Ear seats (slight indent where ears attach).
    const earSeat = Math.exp(-((oy - 0.05) ** 2) / 0.03) * Math.exp(-((Math.abs(ox) - 0.88) ** 2) / 0.01);
    x -= Math.sign(ox || 1) * 0.03 * earSeat;

    // Neck flare at the bottom of the skull.
    const neck = smoothstep(-0.55, -1.05, oy);
    x *= 1 - 0.22 * neck;
    z *= 1 - 0.28 * neck;
    y -= 0.04 * neck;

    pos.setXYZ(i, x, y, z);
  }
  src.computeVertexNormals();

  const geo = src.toNonIndexed();
  src.dispose();
  const p = geo.attributes.position;
  const uvs = new Float32Array(p.count * 2);
  for (let t = 0; t < p.count; t += 3) {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let k = 0; k < 3; k += 1) {
      sx += p.getX(t + k);
      sy += p.getY(t + k);
      sz += p.getZ(t + k);
    }
    const front = sz / 3 > 0.1;
    for (let k = 0; k < 3; k += 1) {
      const x = p.getX(t + k);
      const y = p.getY(t + k);
      if (!front) {
        // Soft side/back UVs sample skin fill rather than stretched portrait.
        uvs[(t + k) * 2] = sx >= 0 ? 0.92 : 0.08;
        uvs[(t + k) * 2 + 1] = THREE.MathUtils.clamp(0.52 + y * 0.2, 0.12, 0.88);
      } else {
        uvs[(t + k) * 2] = THREE.MathUtils.clamp(0.5 + x * 0.34, 0.12, 0.88);
        uvs[(t + k) * 2 + 1] = THREE.MathUtils.clamp(0.5 + y * 0.32, 0.06, 0.94);
      }
    }
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.scale(0.124, 0.124, 0.124);
  geo.computeBoundingBox();
  const minY = geo.boundingBox?.min.y ?? 0;
  geo.translate(0, -minY + 0.008, 0);
  geo.computeVertexNormals();
  return geo;
}

/** Soft anatomical ear with helix / lobe silhouette. */
export function createEarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.05);
  shape.bezierCurveTo(0.042, -0.028, 0.055, 0.02, 0.03, 0.055);
  shape.bezierCurveTo(0.01, 0.078, -0.02, 0.07, -0.028, 0.035);
  shape.bezierCurveTo(-0.04, 0.01, -0.048, -0.02, -0.03, -0.04);
  shape.bezierCurveTo(-0.012, -0.055, 0.0, -0.05, 0, -0.05);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
}

/** Soft neck cylinder that flares into collarbones. */
export function createNeckGeometry(height: number, topR: number, bottomR: number): THREE.CylinderGeometry {
  return new THREE.CylinderGeometry(topR, bottomR, height, 20, 4);
}
