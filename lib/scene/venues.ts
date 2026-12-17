import * as THREE from "three";
import type { VenueId } from "../types";
import { makeLookAnchor } from "./anchors";
import { cityNightTexture, clothTexture, grassTexture, plasterTexture, streetGlowTexture, woodTexture } from "./textures";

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

function addChair(anchor: THREE.Object3D, cushion: string, wood: string) {
  const group = new THREE.Group();
  const pad = mat(cushion, 0.62);
  const timber = mat(wood, 0.58);
  const seatMesh = box(group, pad, 0.46, 0.07, 0.46, 0, -0.06, 0.02);
  seatMesh.castShadow = true;
  box(group, timber, 0.46, 0.46, 0.045, 0, 0.2, 0.22);
  for (const [x, z] of [[-0.16, -0.12], [0.16, -0.12], [-0.16, 0.16], [0.16, 0.16]] as const) {
    box(group, timber, 0.045, 0.42, 0.045, x, -0.28, z);
  }
  anchor.add(group);
}

function pendant(parent: THREE.Object3D, x: number, z: number, color: string) {
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.7, 6), mat("#d7c4a4", 0.5, 0.2));
  cord.position.set(x, 2.35, z);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.16, 16, 1, true), mat(color, 0.45, 0.05));
  shade.position.set(x, 1.92, z);
  shade.castShadow = true;
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 12, 10),
    new THREE.MeshBasicMaterial({ color: "#ffd7a8" }),
  );
  bulb.position.set(x, 1.84, z);
  const light = new THREE.PointLight("#ffb16a", 2.4, 4.5, 2);
  light.position.set(x, 1.8, z);
  parent.add(cord, shade, bulb, light);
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
      const y = origin.y + ((time * 0.18 + (seeds[i] ?? 0)) % boxSize.y);
      attr.setY(i, y);
    }
    attr.needsUpdate = true;
  };
}

function tree(parent: THREE.Object3D, x: number, z: number, scale: number) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08 * scale, 0.12 * scale, 1.1 * scale, 8), mat("#5a3a28", 0.86));
  trunk.position.set(x, 0.55 * scale, z);
  trunk.castShadow = true;
  const leaf = mat(scale > 1.1 ? "#3f6b34" : "#6d8f3c", 0.85);
  for (const [dx, dy, dz, s] of [[0, 1.35, 0, 0.55], [-0.28, 1.15, 0.1, 0.38], [0.26, 1.2, -0.12, 0.36]] as const) {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(s * scale, 14, 12), leaf);
    crown.position.set(x + dx * scale, dy * scale, z + dz * scale);
    crown.castShadow = true;
    parent.add(crown);
  }
  parent.add(trunk);
}

export function buildCafe(): VenueBundle {
  const group = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.78 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({ map: plasterTexture("#f6e7d6"), roughness: 0.9 });
  box(group, wallMat, 8, 3.1, 0.12, 0, 1.55, -2.55, false);
  box(group, wallMat, 0.12, 3.1, 6, -3.4, 1.55, 0.2, false);
  box(group, mat("#a15d49", 0.8), 0.18, 2.4, 2.2, -3.28, 1.35, -0.4, false);
  const windowTex = streetGlowTexture();
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.35), new THREE.MeshBasicMaterial({ map: windowTex }));
  glow.position.set(0.2, 1.55, -2.46);
  group.add(glow);
  box(group, mat("#6b422c", 0.55), 2.5, 0.08, 0.08, 0.2, 2.22, -2.4);
  box(group, mat("#6b422c", 0.55), 2.5, 0.08, 0.08, 0.2, 0.9, -2.4);
  box(group, mat("#6b422c", 0.55), 0.08, 1.4, 0.08, -1.05, 1.55, -2.4);
  box(group, mat("#6b422c", 0.55), 0.08, 1.4, 0.08, 1.45, 1.55, -2.4);

  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24), mat("#8c3f36", 0.9));
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.012;
  rug.receiveShadow = true;
  group.add(rug);

  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 24), new THREE.MeshStandardMaterial({ map: woodTexture("#c9854a", "#8a5a32"), roughness: 0.55 }));
  top.position.y = 0.74;
  top.castShadow = true;
  top.receiveShadow = true;
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.7, 12), mat("#6b422c", 0.5));
  pedestal.position.y = 0.36;
  pedestal.castShadow = true;
  group.add(top, pedestal);

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 16), mat("#f7f1ea", 0.4));
  plate.position.set(0.05, 0.78, -0.05);
  const pastry = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), mat("#e0b15a", 0.45));
  pastry.scale.y = 0.55;
  pastry.position.set(0.05, 0.82, -0.05);
  group.add(plate, pastry);
  const mugMatA = mat("#f4efe8", 0.4);
  const mugMatB = mat("#d7ebe3", 0.4);
  const mugA = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.07, 12), mugMatA);
  mugA.position.set(-0.18, 0.8, 0.08);
  const mugB = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.07, 12), mugMatB);
  mugB.position.set(0.2, 0.8, 0.08);
  const handleA = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 14), mugMatA);
  handleA.position.set(-0.23, 0.8, 0.08);
  handleA.rotation.y = Math.PI / 2;
  const handleB = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 8, 14), mugMatB);
  handleB.position.set(0.25, 0.8, 0.08);
  handleB.rotation.y = Math.PI / 2;
  group.add(mugA, mugB, handleA, handleB);

  box(group, mat("#5c4638", 0.6), 1.4, 0.9, 0.5, -2.55, 0.5, -1.5);
  box(group, mat("#3d3430", 0.45, 0.15), 0.7, 0.45, 0.35, -2.55, 1.15, -1.55);
  const plantPot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.16, 12), mat("#c46a45", 0.55));
  plantPot.position.set(1.55, 0.7, -1.7);
  const plant = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat("#2f6b45", 0.8));
  plant.position.set(1.55, 0.98, -1.7);
  group.add(plantPot, plant);
  box(group, mat("#2a211c", 0.7), 0.7, 0.5, 0.04, 2.2, 1.5, -2.2, false);

  const lights = [pendant(group, -0.28, 0.05, "#e7c27a"), pendant(group, 0.28, -0.05, "#f0d7a2"), pendant(group, 0, 0.22, "#e8b86a")];
  const steam = motes(group, 12, "#fff4ea", 0.028, new THREE.Vector3(0.42, 0.32, 0.28), new THREE.Vector3(0, 0.88, 0.02));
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
      lights.forEach((light, index) => {
        light.intensity = 2.2 + Math.sin(time * 1.7 + index) * 0.15;
      });
    },
    lights: {
      exposure: 1.14,
      env: 0.55,
      background: "#e7d3c2",
      fog: ["#e7d3c2", 7, 16],
      hemi: ["#fff1e4", "#c4a48a", 0.62],
      key: { color: "#ffe0c2", intensity: 2.35, position: [1.4, 3.4, 2.2] },
      fill: { color: "#ffd0a8", intensity: 0.7, position: [-1.6, 1.8, 1.5] },
      rim: { color: "#ffb15a", intensity: 1.15, position: [-0.4, 2.2, -2.4] },
      shadow: 4.2,
    },
  };
}

export function buildPark(): VenueBundle {
  const group = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.CircleGeometry(16, 40), new THREE.MeshStandardMaterial({ map: grassTexture(), roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 6), mat("#cbb48f", 0.92));
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.02, 1.5);
  path.receiveShadow = true;
  group.add(path);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(28, 28, 18), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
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

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 12),
    new THREE.MeshStandardMaterial({ color: "#3e8ea0", roughness: 0.12, metalness: 0.45, transparent: true, opacity: 0.9 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(-1.7, 0.03, 1.25);
  water.scale.set(0.32, 0.2, 1);
  water.receiveShadow = true;
  group.add(water);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: "#ffe1a8" }));
  sun.position.set(-6.5, 3.4, -7);
  group.add(sun);
  for (const [x, z, s] of [[-2.5, 2.5, 0.85], [2.7, -1.4, 1.05], [2.4, 2.3, 0.95], [-3.5, -1.2, 1.2], [1.5, -3.2, 1.2], [-4.8, 2.6, 1.3]] as const) {
    tree(group, x, z, s);
  }
  const hill = new THREE.Mesh(new THREE.SphereGeometry(3.2, 18, 12), mat("#8a5a68", 0.9));
  hill.scale.y = 0.38;
  hill.position.set(4.5, -0.4, -6);
  group.add(hill);

  const timber = mat("#6a4632", 0.62);
  const iron = mat("#3a3a3a", 0.4, 0.4);
  const bench = new THREE.Group();
  bench.position.set(0, 0, -0.08);
  box(bench, timber, 1.55, 0.08, 0.48, 0, 0.46, 0);
  box(bench, timber, 1.55, 0.42, 0.06, 0, 0.72, -0.22);
  for (const x of [-0.62, 0.62]) {
    box(bench, iron, 0.06, 0.46, 0.42, x, 0.23, 0);
  }
  group.add(bench);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.7, 8), iron);
  lamp.position.set(1.35, 0.85, 0.4);
  const lampHead = new THREE.PointLight("#ffd2a2", 1.4, 5, 2);
  lampHead.position.set(1.35, 1.75, 0.4);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshBasicMaterial({ color: "#ffe1b8" }));
  globe.position.copy(lampHead.position);
  group.add(lamp, lampHead, globe);

  const drift = motes(group, 40, "#ffe7b8", 0.07, new THREE.Vector3(6, 1.6, 5), new THREE.Vector3(0, 0.4, 0));
  const a = seat("seat_A", new THREE.Vector3(-0.34, 0.5, 0), new THREE.Vector3(-0.02, 0.5, 1.35));
  const b = seat("seat_B", new THREE.Vector3(0.34, 0.5, 0), new THREE.Vector3(0.02, 0.5, 1.35));
  const wide = seat("camera_wide", new THREE.Vector3(0.85, 1.4, 2.55), new THREE.Vector3(0, 1.02, 0.05));
  const camA = seat("camera_A", new THREE.Vector3(-0.9, 1.2, 1.15), new THREE.Vector3(-0.28, 1.12, 0.1));
  const camB = seat("camera_B", new THREE.Vector3(0.95, 1.2, 1.15), new THREE.Vector3(0.28, 1.12, 0.1));
  group.add(a, b, wide, camA, camB);

  return {
    id: "park",
    group,
    update(time) {
      drift(time);
      water.position.y = 0.03 + Math.sin(time * 0.8) * 0.004;
      sun.position.y = 3.35 + Math.sin(time * 0.3) * 0.04;
    },
    lights: {
      exposure: 1.08,
      env: 0.72,
      background: "#ffbf86",
      fog: ["#f0b48a", 10, 28],
      hemi: ["#ffd7b0", "#6e8a48", 0.7],
      key: { color: "#ffd0a0", intensity: 2.1, position: [2.2, 3.6, 2.4] },
      fill: { color: "#ffc48a", intensity: 0.55, position: [-1.2, 1.6, 2] },
      rim: { color: "#ff8a3d", intensity: 1.8, position: [-4, 2.8, -4] },
      shadow: 7,
    },
  };
}

export function buildRestaurant(): VenueBundle {
  const group = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ map: woodTexture("#4a3028", "#2a1814"), roughness: 0.7 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  const wall = mat("#241418", 0.84);
  box(group, wall, 8, 3.2, 0.14, 0, 1.6, -2.7, false);
  box(group, wall, 0.14, 3.2, 6.2, -3.3, 1.6, 0, false);
  box(group, wall, 0.14, 3.2, 6.2, 3.3, 1.6, 0, false);
  const night = cityNightTexture();
  const city = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.7), new THREE.MeshStandardMaterial({
    map: night,
    emissive: "#ffd0a2",
    emissiveMap: night,
    emissiveIntensity: 0.55,
    roughness: 0.9,
  }));
  city.position.set(0, 1.55, -2.6);
  group.add(city);
  box(group, mat("#6a3040", 0.7), 0.35, 1.9, 0.08, -1.7, 1.5, -2.5, false);
  box(group, mat("#6a3040", 0.7), 0.35, 1.9, 0.08, 1.7, 1.5, -2.5, false);

  const cloth = new THREE.MeshStandardMaterial({ map: clothTexture("#f6efe6"), roughness: 0.8 });
  const table = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.08, 28), cloth);
  table.position.y = 0.74;
  table.castShadow = true;
  table.receiveShadow = true;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.7, 12), mat("#2a211c", 0.5));
  stem.position.y = 0.35;
  group.add(table, stem);

  const candleLights: THREE.PointLight[] = [];
  for (const x of [-0.16, 0.16]) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.08, 8), mat("#f3efe4", 0.5));
    stick.position.set(x, 0.82, -0.02);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), new THREE.MeshBasicMaterial({ color: "#ffd29a" }));
    flame.position.set(x, 0.88, -0.02);
    flame.scale.y = 1.6;
    const light = new THREE.PointLight("#ffb15e", 1.5, 2.4, 2);
    light.position.set(x, 0.95, -0.02);
    candleLights.push(light);
    group.add(stick, flame, light);
  }
  const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.18, 10), new THREE.MeshStandardMaterial({ color: "#1c3a28", roughness: 0.35, metalness: 0.1 }));
  bottle.position.set(0.02, 0.88, -0.16);
  const rose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mat("#a83248", 0.45));
  rose.position.set(-0.02, 0.92, 0.16);
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.08, 10), new THREE.MeshStandardMaterial({ color: "#d7e4ea", roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.7 }));
  vase.position.set(-0.02, 0.84, 0.16);
  group.add(bottle, rose, vase);
  const glassMat = new THREE.MeshStandardMaterial({ color: "#f7fbff", roughness: 0.08, metalness: 0.08, transparent: true, opacity: 0.42 });
  const wineMat = new THREE.MeshStandardMaterial({ color: "#7a2038", roughness: 0.28, transparent: true, opacity: 0.88 });
  for (const [x, z] of [[-0.2, 0.02], [0.22, 0.04]] as const) {
    const glass = new THREE.Group();
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 12), glassMat);
    bowl.scale.y = 0.8;
    bowl.position.y = 0.1;
    const wine = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), wineMat);
    wine.scale.y = 0.55;
    wine.position.y = 0.09;
    const stemMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.07, 8), glassMat);
    stemMesh.position.y = 0.04;
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.006, 12), glassMat);
    glass.add(bowl, wine, stemMesh, foot);
    glass.position.set(x, 0.79, z);
    group.add(glass);
  }
  for (const x of [-0.22, 0.24]) {
    const plateMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.015, 16), mat("#f7f3ee", 0.35));
    plateMesh.position.set(x, 0.79, 0.12);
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
  const dust = motes(group, 18, "#ffd8b0", 0.035, new THREE.Vector3(1.2, 0.8, 1), new THREE.Vector3(0, 0.9, 0));

  return {
    id: "restaurant",
    group,
    update(time) {
      dust(time);
      candleLights.forEach((light, index) => {
        light.intensity = 1.15 + Math.sin(time * 7 + index * 1.7) * 0.35 + Math.sin(time * 13 + index) * 0.12;
      });
    },
    lights: {
      exposure: 1.02,
      env: 0.28,
      background: "#120c10",
      fog: ["#1a1014", 6, 14],
      hemi: ["#3a2a38", "#140c10", 0.38],
      key: { color: "#ffc9a0", intensity: 1.55, position: [0.8, 2.6, 2.1] },
      fill: { color: "#ffb48a", intensity: 0.35, position: [-1.4, 1.4, 1.2] },
      rim: { color: "#ff8a4a", intensity: 0.7, position: [0, 1.8, -2.2] },
      shadow: 4,
    },
  };
}

export function buildVenue(id: VenueId): VenueBundle {
  if (id === "park") return buildPark();
  if (id === "restaurant") return buildRestaurant();
  return buildCafe();
}
