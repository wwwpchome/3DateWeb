import * as THREE from "three";

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Sculpted head. Neck base sits near y=0, the face points +Z, and the portrait maps onto the front. */
export function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const src = new THREE.SphereGeometry(1, 48, 36);
  const pos = src.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);
    let x = ox * 0.94;
    let y = oy * 1.1;
    let z = oz * 1.02;

    const jaw = smoothstep(0.12, -0.92, oy);
    x *= 1 - 0.4 * jaw;
    z *= 1 - 0.16 * jaw;
    y -= 0.1 * jaw;

    const chin = Math.exp(-((oy + 0.62) ** 2) / 0.05) * Math.exp(-(ox ** 2) / 0.04);
    z += 0.07 * chin * Math.max(oz, 0);

    const nose = Math.exp(-((oy - 0.02) ** 2) / 0.014) * Math.exp(-(ox ** 2) / 0.004);
    z += 0.2 * nose * Math.max(oz, 0);

    const brow = Math.exp(-((oy - 0.32) ** 2) / 0.01) * Math.exp(-(ox ** 2) / 0.05);
    z += 0.055 * brow * Math.max(oz, 0);

    const lips = Math.exp(-((oy + 0.34) ** 2) / 0.004) * Math.exp(-(ox ** 2) / 0.012);
    z += 0.05 * lips * Math.max(oz, 0);

    const socket = (cx: number) => Math.exp(-((oy - 0.14) ** 2) / 0.004) * Math.exp(-((ox - cx) ** 2) / 0.0032);
    z -= 0.02 * (socket(-0.3) + socket(0.3)) * Math.max(oz, 0);

    const cheek = Math.exp(-((oy + 0.02) ** 2) / 0.06) * Math.exp(-((Math.abs(ox) - 0.38) ** 2) / 0.03);
    x += Math.sign(ox || 1) * 0.045 * cheek;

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
    const front = sz / 3 > 0.12;
    for (let k = 0; k < 3; k += 1) {
      const x = p.getX(t + k);
      const y = p.getY(t + k);
      if (!front) {
        uvs[(t + k) * 2] = sx >= 0 ? 0.9 : 0.1;
        uvs[(t + k) * 2 + 1] = 0.56;
      } else {
        uvs[(t + k) * 2] = THREE.MathUtils.clamp(0.5 + x * 0.36, 0.14, 0.86);
        uvs[(t + k) * 2 + 1] = THREE.MathUtils.clamp(0.5 + y * 0.34, 0.08, 0.94);
      }
    }
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.scale(0.122, 0.122, 0.122);
  geo.computeBoundingBox();
  const minY = geo.boundingBox?.min.y ?? 0;
  geo.translate(0, -minY + 0.01, 0);
  geo.computeVertexNormals();
  return geo;
}

export function createEarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.045);
  shape.bezierCurveTo(0.038, -0.02, 0.05, 0.03, 0.012, 0.06);
  shape.bezierCurveTo(-0.01, 0.078, -0.046, 0.04, -0.034, 0);
  shape.bezierCurveTo(-0.046, -0.03, -0.02, -0.055, 0, -0.045);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
}
