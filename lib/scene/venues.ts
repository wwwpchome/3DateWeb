import * as THREE from "three";
import type { VenueId } from "../types";
import { makeLookAnchor } from "./anchors";
import {
  applyPbr,
  cityNightTexture,
  clothPbr,
  grassPbr,
  plasterPbr,
  stonePbr,
  streetGlowTexture,
  woodPbr,
} from "./textures";

export type VenueLights = {
  exposure: number;
  env: number;
  background: string;
  fog: [string, number, number];
  hemi: [string, string, number];
  key: { color: string; intensity: number; position: [number, number, number] };
  fill: { color: string; intensity: number; position: [number, number, number] };
  rim: { color: string; intensity: number; position: [number, number, number] };
  shadow: number;
};

export type VenueBundle = {
  id: VenueId;
  group: THREE.Group;
  update: (time: number) => void;
  lights: VenueLights;
};

function mat(color: string, roughness = 0.72, metalness = 0.02): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function pbrMat(color: string, pbr: ReturnType<typeof woodPbr>, roughness = 0.72, metalness = 0.02, normalScale = 0.45) {
  const material = mat(color, roughness, metalness);
  applyPbr(material, pbr, normalScale);
  return material;
}

function box(parent: THREE.Object3D, material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, shadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function seat(name: string, position: THREE.Vector3, target: THREE.Vector3) {
  return makeLookAnchor(name, position, target);
}

function addChair(anchor: THREE.Object3D, cushionHex: string, woodHex: string) {
  const group = new THREE.Group();
  const timber = pbrMat(woodHex, woodPbr(woodHex, "#3d2416"), 0.55, 0.04, 0.55);
  const cushion = pbrMat(cushionHex, clothPbr(cushionHex), 0.78, 0.0, 0.7);
  const seatPad = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.08, 0.48), cushion);
  seatPad.position.set(0, -0.04, 0.02);
  seatPad.castShadow = true;
  seatPad.receiveShadow = true;
  const seatSoft = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), cushion);
  seatSoft.scale.set(1.05, 0.28, 1.05);
  seatSoft.position.set(0, 0.01, 0.02);
  seatSoft.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.05), timber);
  back.position.set(0, 0.22, 0.23);
  back.castShadow = true;
  const backPad = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.36, 0.04), cushion);
  backPad.position.set(0, 0.24, 0.2);
  backPad.castShadow = true;
  group.add(seatPad, seatSoft, back, backPad);
  for (const [x, z] of [[-0.17, -0.14], [0.17, -0.14], [-0.17, 0.16], [0.17, 0.16]] as const) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.44, 10), timber);
    leg.position.set(x, -0.28, z);
    leg.castShadow = true;
    group.add(leg);
  }
  anchor.add(group);
}

function pendant(parent: THREE.Object3D, x: number, z: number, color: string) {
  const brass = mat("#c9a46a", 0.35, 0.55);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.72, 8), mat("#2a221c", 0.7, 0.15));
  cord.position.set(x, 2.36, z);
  const shade = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.18, 24, 1, true),
    new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.08, side: THREE.DoubleSide }),
  );
  shade.position.set(x, 1.94, z);
  shade.castShadow = true;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.008, 8, 24), brass);
  ring.position.set(x, 2.02, z);
  ring.rotation.x = Math.PI / 2;
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 16, 12),
    new THREE.MeshStandardMaterial({
      color: "#ffd7a8",
      emissive: "#ffb978",
      emissiveIntensity: 1.4,
      roughness: 0.35,
    }),
  );
  bulb.position.set(x, 1.86, z);
  const light = new THREE.PointLight("#ffb16a", 2.55, 4.8, 2);
  light.position.set(x, 1.82, z);
  light.castShadow = false;
  parent.add(cord, shade, ring, bulb, light);
  return light;
}

function motes(parent: THREE.Object3D, count: number, color: string, size: number, boxSize: THREE.Vector3, origin: THREE.Vector3) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = origin.x + (Math.random() - 0.5) * boxSize.x;
    positions[i * 3 + 1] = origin.y + Math.random() * boxSize.y;
    positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * boxSize.z;
    seeds[i] = Math.random() * 8;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const dot = document.createElement("canvas");
  dot.width = 64;
  dot.height = 64;
  const ctx = dot.getContext("2d");
  if (ctx) {
    const glow = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,255,255,0.95)");
    glow.addColorStop(0.45, "rgba(255,255,255,0.35)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);
  }
  const map = new THREE.CanvasTexture(dot);
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color,
      map,
      size: size * 2.1,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }),
  );
  parent.add(points);
  return (time: number) => {
    const attr = geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < count; i += 1) {
      const seed = seeds[i] ?? 0;
      attr.setY(i, origin.y + ((time * 0.18 + seed) % boxSize.y));
      attr.setX(i, (positions[i * 3] ?? origin.x) + Math.sin(time * 0.4 + seed) * 0.04);
    }
    attr.needsUpdate = true;
  };
}

function foliageCluster(parent: THREE.Object3D, x: number, y: number, z: number, scale: number, hue: string) {
  const leaf = mat(hue, 0.82, 0.0);
  for (const [dx, dy, dz, s] of [
    [0, 0, 0, 0.55],
    [-0.32, -0.12, 0.14, 0.4],
    [0.3, -0.08, -0.16, 0.38],
    [0.08, 0.22, 0.1, 0.34],
    [-0.12, 0.18, -0.2, 0.3],
  ] as const) {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(s * scale, 1), leaf);
    crown.position.set(x + dx * scale, y + dy * scale, z + dz * scale);
    crown.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
    crown.castShadow = true;
    crown.receiveShadow = true;
    parent.add(crown);
  }
}

function tree(parent: THREE.Object3D, x: number, z: number, scale: number) {
  const bark = pbrMat("#5a3a28", woodPbr("#5a3a28", "#2f1a10"), 0.88, 0.02, 0.7);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * scale, 0.13 * scale, 1.15 * scale, 10), bark);
  trunk.position.set(x, 0.55 * scale, z);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  parent.add(trunk);
  const leafHue = scale > 1.1 ? "#3f6b34" : "#6d8f3c";
  foliageCluster(parent, x, 1.35 * scale, z, scale, leafHue);
}

function porcelainCup(parent: THREE.Object3D, x: number, z: number, glaze: string) {
  const china = new THREE.MeshStandardMaterial({ color: glaze, roughness: 0.22, metalness: 0.05 });
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.075, 0.012, 24), china);
  saucer.position.set(x, 0.785, z);
  saucer.castShadow = true;
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.065, 20), china);
  cup.position.set(x, 0.83, z);
  cup.castShadow = true;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.038, 0.004, 8, 24),
    new THREE.MeshStandardMaterial({ color: "#f8f4ef", roughness: 0.18, metalness: 0.08 }),
  );
  rim.position.set(x, 0.86, z);
  rim.rotation.x = Math.PI / 2;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 8, 16, Math.PI), china);
  handle.position.set(x + 0.042, 0.83, z);
  handle.rotation.z = -Math.PI / 2;
  const coffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.03, 20),
    new THREE.MeshStandardMaterial({ color: "#3b241c", roughness: 0.35, metalness: 0.05 }),
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.set(x, 0.86, z);
  parent.add(saucer, cup, rim, handle, coffee);
}

function framedArt(parent: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, tone: string) {
  const frame = pbrMat("#5c4030", woodPbr("#6b4632", "#3a2416"), 0.5, 0.08, 0.4);
  box(parent, frame, w + 0.08, h + 0.08, 0.04, x, y, z, false);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createLinearGradient(0, 0, 256, 192);
    g.addColorStop(0, tone);
    g.addColorStop(0.55, "#f0d2b0");
    g.addColorStop(1, "#8a5a48");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 192);
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.ellipse(170, 70, 46, 28, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(60,40,30,0.25)";
    ctx.fillRect(20, 120, 210, 40);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const art = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map, roughness: 0.65, metalness: 0.02 }),
  );
  art.position.set(x, y, z + 0.025);
  parent.add(art);
}

function wineStemGlass(x: number, z: number): THREE.Group {
  const glass = new THREE.MeshPhysicalMaterial({
    color: "#f4fbff",
    roughness: 0.05,
    metalness: 0,
    transmission: 0.92,
    thickness: 0.35,
    ior: 1.5,
    transparent: true,
    opacity: 1,
    attenuationColor: "#e8f4ff",
    attenuationDistance: 1.2,
  });
  const wine = new THREE.MeshStandardMaterial({
    color: "#6e1830",
    roughness: 0.22,
    metalness: 0.05,
    transparent: true,
    opacity: 0.92,
  });
  const group = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.045, 24, 18), glass);
  bowl.scale.set(1, 0.85, 1);
  bowl.position.y = 0.11;
  bowl.castShadow = true;
  const liquid = new THREE.Mesh(new THREE.SphereGeometry(0.032, 18, 12), wine);
  liquid.scale.set(1, 0.55, 1);
  liquid.position.y = 0.1;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.006, 0.075, 12), glass);
  stem.position.y = 0.042;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.006, 20), glass);
  foot.position.y = 0.003;
  group.add(bowl, liquid, stem, foot);
  group.position.set(x, 0.79, z);
  return group;
}

export function buildCafe(): VenueBundle {
  const group = new THREE.Group();
  const floorMat = pbrMat("#8d5b38", woodPbr("#8d5b38", "#5c341c"), 0.72, 0.04, 0.55);
  floorMat.map?.repeat.set(3.2, 3.2);
  floorMat.roughnessMap?.repeat.set(3.2, 3.2);
  floorMat.normalMap?.repeat.set(3.2, 3.2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const wallMat = pbrMat("#f6e7d6", plasterPbr("#f6e7d6"), 0.9, 0.0, 0.35);
  box(group, wallMat, 8, 3.1, 0.12, 0, 1.55, -2.55, false);
  box(group, wallMat, 0.12, 3.1, 6, -3.4, 1.55, 0.2, false);
  const trim = pbrMat("#a15d49", woodPbr("#a15d49", "#6a3224"), 0.7, 0.05, 0.4);
  box(group, trim, 0.18, 2.4, 2.2, -3.28, 1.35, -0.4, false);

  const windowTex = streetGlowTexture();
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 1.4),
    new THREE.MeshStandardMaterial({
      map: windowTex,
      emissive: "#ffc089",
      emissiveMap: windowTex,
      emissiveIntensity: 0.85,
      roughness: 0.55,
    }),
  );
  glow.position.set(0.2, 1.55, -2.46);
  group.add(glow);
  const mullion = pbrMat("#6b422c", woodPbr("#6b422c", "#3d2418"), 0.5, 0.08, 0.45);
  box(group, mullion, 2.55, 0.08, 0.08, 0.2, 2.24, -2.4);
  box(group, mullion, 2.55, 0.08, 0.08, 0.2, 0.88, -2.4);
  box(group, mullion, 0.08, 1.44, 0.08, -1.05, 1.55, -2.4);
  box(group, mullion, 0.08, 1.44, 0.08, 1.45, 1.55, -2.4);
  box(group, mullion, 0.06, 1.44, 0.06, 0.2, 1.55, -2.4);

  const rug = new THREE.Mesh(
    new THREE.CircleGeometry(1.2, 36),
    pbrMat("#8c3f36", clothPbr("#8c3f36"), 0.92, 0.0, 0.55),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.012;
  rug.receiveShadow = true;
  group.add(rug);

  const tableWood = pbrMat("#c9854a", woodPbr("#c9854a", "#8a5a32"), 0.42, 0.05, 0.7);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.055, 36), tableWood);
  top.position.y = 0.74;
  top.castShadow = true;
  top.receiveShadow = true;
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.13, 0.7, 16),
    pbrMat("#6b422c", woodPbr("#6b422c", "#3d2418"), 0.5, 0.06, 0.5),
  );
  pedestal.position.y = 0.36;
  pedestal.castShadow = true;
  group.add(top, pedestal);

  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.15, 0.16, 0.018, 24),
    new THREE.MeshStandardMaterial({ color: "#f7f1ea", roughness: 0.28, metalness: 0.04 }),
  );
  plate.position.set(0.05, 0.78, -0.08);
  plate.castShadow = true;
  const pastry = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 16, 12),
    new THREE.MeshStandardMaterial({ color: "#e0b15a", roughness: 0.55 }),
  );
  pastry.scale.y = 0.55;
  pastry.position.set(0.05, 0.82, -0.08);
  pastry.castShadow = true;
  group.add(plate, pastry);
  porcelainCup(group, -0.18, 0.1, "#f4efe8");
  porcelainCup(group, 0.2, 0.08, "#e8f2ee");

  box(group, pbrMat("#5c4638", woodPbr("#5c4638", "#2f2118"), 0.6, 0.05, 0.45), 1.4, 0.9, 0.5, -2.55, 0.5, -1.5);
  box(group, mat("#3d3430", 0.4, 0.2), 0.7, 0.45, 0.35, -2.55, 1.15, -1.55);

  const plantPot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.11, 0.18, 16),
    new THREE.MeshStandardMaterial({ color: "#c46a45", roughness: 0.55, metalness: 0.05 }),
  );
  plantPot.position.set(1.55, 0.72, -1.7);
  plantPot.castShadow = true;
  group.add(plantPot);
  foliageCluster(group, 1.55, 1.05, -1.7, 0.55, "#2f6b45");
  foliageCluster(group, -2.2, 1.35, -1.35, 0.35, "#3a7a4a");
  framedArt(group, 2.15, 1.55, -2.42, 0.78, 0.58, "#d98a58");
  framedArt(group, -1.6, 1.7, -2.42, 0.55, 0.7, "#8eb8a0");

  const lights = [
    pendant(group, -0.3, 0.05, "#e7c27a"),
    pendant(group, 0.3, -0.05, "#f0d7a2"),
    pendant(group, 0, 0.24, "#e8b86a"),
  ];
  const steam = motes(group, 16, "#fff4ea", 0.026, new THREE.Vector3(0.45, 0.36, 0.3), new THREE.Vector3(0, 0.9, 0.04));
  const dust = motes(group, 22, "#ffe8c8", 0.04, new THREE.Vector3(3.5, 1.8, 2.5), new THREE.Vector3(0, 0.6, 0));

  const a = seat("seat_A", new THREE.Vector3(-0.62, 0.5, 0.05), new THREE.Vector3(0.02, 0.5, 0.72));
  const b = seat("seat_B", new THREE.Vector3(0.62, 0.5, 0.05), new THREE.Vector3(-0.02, 0.5, 0.72));
  addChair(a, "#7d3b32", "#6b4632");
  addChair(b, "#35584a", "#6b4632");
  const wide = seat("camera_wide", new THREE.Vector3(0.15, 1.42, 2.55), new THREE.Vector3(0, 1.02, 0.05));
  const camA = seat("camera_A", new THREE.Vector3(-1.15, 1.22, 1.15), new THREE.Vector3(-0.45, 1.12, 0.2));
  const camB = seat("camera_B", new THREE.Vector3(1.15, 1.22, 1.15), new THREE.Vector3(0.45, 1.12, 0.2));
  group.add(a, b, wide, camA, camB);

  return {
    id: "cafe",
    group,
    update(time) {
      steam(time);
      dust(time);
      lights.forEach((light, index) => {
        light.intensity = 2.35 + Math.sin(time * 1.7 + index) * 0.18;
      });
    },
    lights: {
      exposure: 1.16,
      env: 0.58,
      background: "#e7d3c2",
      fog: ["#e7d3c2", 7, 16],
      hemi: ["#fff1e4", "#c4a48a", 0.64],
      key: { color: "#ffe0c2", intensity: 2.4, position: [1.4, 3.4, 2.2] },
      fill: { color: "#ffd0a8", intensity: 0.72, position: [-1.6, 1.8, 1.5] },
      rim: { color: "#ffb15a", intensity: 1.2, position: [-0.4, 2.2, -2.4] },
      shadow: 4.2,
    },
  };
}

export function buildPark(): VenueBundle {
  const group = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 48), pbrMat("#6f8f4a", grassPbr(), 0.95, 0.0, 0.85));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const pathMat = pbrMat("#9a9488", stonePbr("#9a9488"), 0.88, 0.04, 0.9);
  pathMat.map?.repeat.set(2.5, 6);
  pathMat.roughnessMap?.repeat.set(2.5, 6);
  pathMat.normalMap?.repeat.set(2.5, 6);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 6.2), pathMat);
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.02, 1.5);
  path.receiveShadow = true;
  group.add(path);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(28, 32, 20), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
  const colors: number[] = [];
  const pos = sky.geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i) / 28;
    const color = new THREE.Color();
    if (y < 0) color.set("#ffbf86");
    else if (y < 0.25) color.lerpColors(new THREE.Color("#ffbf86"), new THREE.Color("#f07a4a"), y / 0.25);
    else color.lerpColors(new THREE.Color("#f07a4a"), new THREE.Color("#35507a"), (y - 0.25) / 0.75);
    colors.push(color.r, color.g, color.b);
  }
  sky.geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  group.add(sky);

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: "#3e8ea0",
    roughness: 0.08,
    metalness: 0.15,
    transmission: 0.35,
    thickness: 0.8,
    ior: 1.33,
    transparent: true,
    opacity: 0.92,
    attenuationColor: "#2a7088",
    attenuationDistance: 2,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(10, 12, 24, 24), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(-1.7, 0.03, 1.25);
  water.scale.set(0.32, 0.2, 1);
  water.receiveShadow = true;
  group.add(water);

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(0.6, 20, 16),
    new THREE.MeshBasicMaterial({ color: "#ffe1a8" }),
  );
  sun.position.set(-6.5, 3.4, -7);
  const sunGlow = new THREE.PointLight("#ff9a4a", 2.2, 28, 2);
  sunGlow.position.copy(sun.position);
  group.add(sun, sunGlow);

  for (const [x, z, s] of [
    [-2.5, 2.5, 0.85],
    [2.7, -1.4, 1.05],
    [2.4, 2.3, 0.95],
    [-3.5, -1.2, 1.2],
    [1.5, -3.2, 1.2],
    [-4.8, 2.6, 1.3],
    [4.2, 1.1, 0.9],
  ] as const) {
    tree(group, x, z, s);
  }

  const hill = new THREE.Mesh(
    new THREE.SphereGeometry(3.2, 22, 14),
    pbrMat("#8a5a68", stonePbr("#8a5a68"), 0.9, 0.02, 0.5),
  );
  hill.scale.y = 0.38;
  hill.position.set(4.5, -0.4, -6);
  group.add(hill);

  const timber = pbrMat("#6a4632", woodPbr("#6a4632", "#3a2416"), 0.58, 0.05, 0.55);
  const iron = mat("#3a3a3a", 0.35, 0.55);
  const cushion = pbrMat("#5a4a3a", clothPbr("#6a5240"), 0.82, 0.0, 0.65);
  const bench = new THREE.Group();
  bench.position.set(0, 0, -0.08);
  box(bench, timber, 1.58, 0.06, 0.5, 0, 0.42, 0);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 0.44), cushion);
  pad.position.set(0, 0.48, 0.01);
  pad.castShadow = true;
  pad.receiveShadow = true;
  bench.add(pad);
  box(bench, timber, 1.55, 0.42, 0.06, 0, 0.72, -0.22);
  const backPad = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.3, 0.04), cushion);
  backPad.position.set(0, 0.7, -0.18);
  backPad.castShadow = true;
  bench.add(backPad);
  for (const x of [-0.62, 0.62]) {
    box(bench, iron, 0.06, 0.46, 0.42, x, 0.23, 0);
  }
  group.add(bench);

  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.7, 10), iron);
  lamp.position.set(1.35, 0.85, 0.4);
  lamp.castShadow = true;
  const lampHead = new THREE.PointLight("#ffd2a2", 1.55, 5.5, 2);
  lampHead.position.set(1.35, 1.75, 0.4);
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 16, 12),
    new THREE.MeshStandardMaterial({ color: "#ffe1b8", emissive: "#ffc889", emissiveIntensity: 1.1, roughness: 0.35 }),
  );
  globe.position.copy(lampHead.position);
  group.add(lamp, lampHead, globe);

  const godray = new THREE.DirectionalLight("#ffc078", 0.55);
  godray.position.set(-5, 4.5, -3);
  group.add(godray);

  const drift = motes(group, 48, "#ffe7b8", 0.065, new THREE.Vector3(6.5, 1.8, 5.5), new THREE.Vector3(0, 0.35, 0));
  const a = seat("seat_A", new THREE.Vector3(-0.34, 0.5, 0), new THREE.Vector3(-0.02, 0.5, 1.35));
  const b = seat("seat_B", new THREE.Vector3(0.34, 0.5, 0), new THREE.Vector3(0.02, 0.5, 1.35));
  const wide = seat("camera_wide", new THREE.Vector3(0.85, 1.4, 2.55), new THREE.Vector3(0, 1.02, 0.05));
  const camA = seat("camera_A", new THREE.Vector3(-0.9, 1.2, 1.15), new THREE.Vector3(-0.28, 1.12, 0.1));
  const camB = seat("camera_B", new THREE.Vector3(0.95, 1.2, 1.15), new THREE.Vector3(0.28, 1.12, 0.1));
  group.add(a, b, wide, camA, camB);

  const waterPos = water.geometry.attributes.position as THREE.BufferAttribute;
  return {
    id: "park",
    group,
    update(time) {
      drift(time);
      water.position.y = 0.03 + Math.sin(time * 0.8) * 0.004;
      sun.position.y = 3.35 + Math.sin(time * 0.3) * 0.04;
      sunGlow.intensity = 2.0 + Math.sin(time * 0.5) * 0.15;
      // PlaneGeometry is XY; after rotation.x = -PI/2, local Z becomes world height.
      for (let i = 0; i < waterPos.count; i += 1) {
        const x = waterPos.getX(i);
        const y = waterPos.getY(i);
        waterPos.setZ(i, Math.sin(x * 2.2 + time * 1.4) * 0.012 + Math.cos(y * 1.8 + time * 1.1) * 0.01);
      }
      waterPos.needsUpdate = true;
      water.geometry.computeVertexNormals();
    },
    lights: {
      exposure: 1.1,
      env: 0.74,
      background: "#ffbf86",
      fog: ["#f0b48a", 10, 28],
      hemi: ["#ffd7b0", "#6e8a48", 0.72],
      key: { color: "#ffd0a0", intensity: 2.15, position: [2.2, 3.6, 2.4] },
      fill: { color: "#ffc48a", intensity: 0.58, position: [-1.2, 1.6, 2] },
      rim: { color: "#ff8a3d", intensity: 1.85, position: [-4, 2.8, -4] },
      shadow: 7,
    },
  };
}

export function buildRestaurant(): VenueBundle {
  const group = new THREE.Group();
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    pbrMat("#4a3028", woodPbr("#4a3028", "#2a1814"), 0.68, 0.05, 0.5),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const wall = pbrMat("#241418", plasterPbr("#241418"), 0.86, 0.02, 0.3);
  box(group, wall, 8, 3.2, 0.14, 0, 1.6, -2.7, false);
  box(group, wall, 0.14, 3.2, 6.2, -3.3, 1.6, 0, false);
  box(group, wall, 0.14, 3.2, 6.2, 3.3, 1.6, 0, false);

  const night = cityNightTexture();
  const city = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 1.75),
    new THREE.MeshStandardMaterial({
      map: night,
      emissive: "#ffd0a2",
      emissiveMap: night,
      emissiveIntensity: 0.72,
      roughness: 0.85,
    }),
  );
  city.position.set(0, 1.55, -2.6);
  group.add(city);
  const drape = pbrMat("#6a3040", clothPbr("#6a3040"), 0.78, 0.0, 0.5);
  box(group, drape, 0.38, 1.95, 0.08, -1.75, 1.5, -2.5, false);
  box(group, drape, 0.38, 1.95, 0.08, 1.75, 1.5, -2.5, false);

  const cloth = pbrMat("#f6efe6", clothPbr("#f6efe6"), 0.78, 0.0, 0.55);
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.07, 36), cloth);
  table.position.y = 0.74;
  table.castShadow = true;
  table.receiveShadow = true;
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.11, 0.7, 14),
    pbrMat("#2a211c", woodPbr("#2a211c", "#120c0a"), 0.5, 0.06, 0.4),
  );
  stem.position.y = 0.35;
  stem.castShadow = true;
  group.add(table, stem);

  const candleLights: THREE.PointLight[] = [];
  const flames: THREE.Mesh[] = [];
  for (const x of [-0.16, 0.16]) {
    const holder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.032, 0.02, 14),
      new THREE.MeshStandardMaterial({ color: "#c9b089", roughness: 0.35, metalness: 0.45 }),
    );
    holder.position.set(x, 0.79, -0.02);
    const stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.014, 0.09, 10),
      new THREE.MeshStandardMaterial({ color: "#f3efe4", roughness: 0.55 }),
    );
    stick.position.set(x, 0.84, -0.02);
    stick.castShadow = true;
    const flame = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 10, 10),
      new THREE.MeshStandardMaterial({
        color: "#ffd29a",
        emissive: "#ff9a40",
        emissiveIntensity: 2.2,
        roughness: 0.4,
      }),
    );
    flame.position.set(x, 0.9, -0.02);
    flame.scale.y = 1.7;
    flames.push(flame);
    const light = new THREE.PointLight("#ffb15e", 1.55, 2.6, 2);
    light.position.set(x, 0.97, -0.02);
    candleLights.push(light);
    group.add(holder, stick, flame, light);
  }

  const bottle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.03, 0.2, 14),
    new THREE.MeshPhysicalMaterial({
      color: "#1c3a28",
      roughness: 0.2,
      metalness: 0.05,
      transmission: 0.25,
      thickness: 0.15,
      ior: 1.5,
      transparent: true,
    }),
  );
  bottle.position.set(0.02, 0.9, -0.16);
  bottle.castShadow = true;
  const vase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.025, 0.09, 14),
    new THREE.MeshPhysicalMaterial({
      color: "#d7e4ea",
      roughness: 0.08,
      metalness: 0,
      transmission: 0.85,
      thickness: 0.2,
      ior: 1.45,
      transparent: true,
    }),
  );
  vase.position.set(-0.02, 0.84, 0.16);
  const rose = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 14, 10),
    new THREE.MeshStandardMaterial({ color: "#a83248", roughness: 0.4 }),
  );
  rose.position.set(-0.02, 0.94, 0.16);
  rose.castShadow = true;
  group.add(bottle, vase, rose);

  group.add(wineStemGlass(-0.22, 0.04), wineStemGlass(0.24, 0.05));
  for (const x of [-0.24, 0.26]) {
    const plateMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.12, 0.014, 24),
      new THREE.MeshStandardMaterial({ color: "#f7f3ee", roughness: 0.28, metalness: 0.04 }),
    );
    plateMesh.position.set(x, 0.79, 0.14);
    plateMesh.castShadow = true;
    group.add(plateMesh);
  }

  const a = seat("seat_A", new THREE.Vector3(-0.58, 0.5, 0.02), new THREE.Vector3(0.02, 0.5, 0.7));
  const b = seat("seat_B", new THREE.Vector3(0.58, 0.5, 0.02), new THREE.Vector3(-0.02, 0.5, 0.7));
  addChair(a, "#3a2428", "#2a211c");
  addChair(b, "#3a2428", "#2a211c");
  const wide = seat("camera_wide", new THREE.Vector3(0.05, 1.32, 2.25), new THREE.Vector3(0, 1.0, 0.04));
  const camA = seat("camera_A", new THREE.Vector3(-1.05, 1.18, 1.05), new THREE.Vector3(-0.4, 1.1, 0.15));
  const camB = seat("camera_B", new THREE.Vector3(1.05, 1.18, 1.05), new THREE.Vector3(0.4, 1.1, 0.15));
  group.add(a, b, wide, camA, camB);
  const dust = motes(group, 22, "#ffd8b0", 0.032, new THREE.Vector3(1.4, 0.9, 1.1), new THREE.Vector3(0, 0.95, 0));

  return {
    id: "restaurant",
    group,
    update(time) {
      dust(time);
      candleLights.forEach((light, index) => {
        light.intensity = 1.2 + Math.sin(time * 7 + index * 1.7) * 0.38 + Math.sin(time * 13 + index) * 0.14;
      });
      flames.forEach((flame, index) => {
        const flicker = 1.55 + Math.sin(time * 11 + index * 2.1) * 0.18 + Math.sin(time * 19 + index) * 0.08;
        flame.scale.set(0.9 + Math.sin(time * 9 + index) * 0.08, flicker, 0.9);
        const matFlame = flame.material as THREE.MeshStandardMaterial;
        matFlame.emissiveIntensity = 1.8 + Math.sin(time * 14 + index) * 0.45;
      });
    },
    lights: {
      exposure: 1.0,
      env: 0.26,
      background: "#120c10",
      fog: ["#1a1014", 6, 14],
      hemi: ["#3a2a38", "#140c10", 0.36],
      key: { color: "#ffc9a0", intensity: 1.5, position: [0.8, 2.6, 2.1] },
      fill: { color: "#ffb48a", intensity: 0.32, position: [-1.4, 1.4, 1.2] },
      rim: { color: "#ff8a4a", intensity: 0.75, position: [0, 1.8, -2.2] },
      shadow: 4,
    },
  };
}

export function buildVenue(id: VenueId): VenueBundle {
  if (id === "park") return buildPark();
  if (id === "restaurant") return buildRestaurant();
  return buildCafe();
}
