import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { SMAAPass } from "three/examples/jsm/postprocessing/SMAAPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { ActionId, Crop, PropKind, VenueId } from "../types";
import { venueInteraction } from "../types";
import { anchorForward, cameraPoseFromAnchor, findNamed, makeLookAnchor, yawForForward } from "./anchors";
import { createCharacter, type Appearance, type Character } from "./character";
import { disposeObject, enableShadows, parseGltf } from "./gltf";
import { createHeartTexture } from "./props";
import { radialShadowTexture } from "./textures";
import { buildVenue, type VenueBundle, type VenueLights } from "./venues";

export type BubblePoint = { x: number; y: number; visible: boolean };
export type CameraPreset = "wide" | "A" | "B" | "orbit";
type Slot = "A" | "B";

type Profile = {
  appearance: Appearance;
  image: CanvasImageSource | null;
  crop: Crop;
};

const NEUTRAL_LIGHTS: VenueLights = {
  exposure: 1.05,
  env: 0.45,
  background: "#d9c7b8",
  fog: ["#d9c7b8", 8, 22],
  hemi: ["#fff0e4", "#b89a86", 0.55],
  key: { color: "#ffe0c4", intensity: 2, position: [1.5, 3.4, 2.4] },
  fill: { color: "#ffd0aa", intensity: 0.55, position: [-1.5, 1.8, 1.4] },
  rim: { color: "#ffb56a", intensity: 0.8, position: [0, 2, -2.5] },
  shadow: 5,
};

export type World = {
  canvas: HTMLCanvasElement;
  setVenue(id: VenueId): void;
  loadVenueGlb(buffer: ArrayBuffer): Promise<string[]>;
  setPerson(slot: Slot, appearance: Appearance, image: CanvasImageSource | null, crop: Crop): void;
  setCustomHead(slot: Slot, object: THREE.Object3D | null): void;
  setCustomBody(slot: Slot, object: THREE.Object3D | null): void;
  clearCustom(slot: Slot): void;
  setSpeaking(slot: Slot | null): void;
  playAction(slot: Slot, action: ActionId): void;
  setCamera(preset: CameraPreset): void;
  resize(): void;
  renderFrame(): void;
  bubbles(): { A: BubblePoint; B: BubblePoint };
  onFrame: (() => void) | null;
  onUserCamera: (() => void) | null;
  dispose(): void;
};

function paintEnvScene(sky: string, ground: string, mid?: string): THREE.Scene {
  const envScene = new THREE.Scene();
  const sphere = new THREE.SphereGeometry(6, 24, 16);
  const colors: number[] = [];
  const positions = sphere.attributes.position;
  const top = new THREE.Color(sky);
  const bottom = new THREE.Color(ground);
  const middle = new THREE.Color(mid ?? sky).lerp(bottom, 0.35);
  for (let i = 0; i < positions.count; i += 1) {
    const y = positions.getY(i) / 6;
    const color = new THREE.Color();
    if (y > 0.2) color.copy(top);
    else if (y > -0.15) color.lerpColors(middle, top, (y + 0.15) / 0.35);
    else color.lerpColors(bottom, middle, (y + 1) / 0.85);
    colors.push(color.r, color.g, color.b);
  }
  sphere.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  envScene.add(new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  return envScene;
}

export function createWorld(canvas: HTMLCanvasElement): World {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.08, 90);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 0.7;
  controls.maxDistance = 9;
  controls.target.set(0, 1.02, 0.05);
  camera.position.set(0.15, 1.42, 2.55);

  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTexture: THREE.Texture | null = null;

  function rebuildEnvironment(lights: VenueLights) {
    try {
      const previous = envTexture;
      const envScene = paintEnvScene(lights.hemi[0], lights.hemi[1], lights.background);
      envTexture = pmrem.fromScene(envScene, 0.04).texture;
      scene.environment = envTexture;
      disposeObject(envScene);
      previous?.dispose();
    } catch {
      // Keep prior environment if PMREM fails on a venue switch.
    }
  }

  try {
    rebuildEnvironment(NEUTRAL_LIGHTS);
  } catch {
    envTexture = null;
  }

  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.18, 0.45, 0.88);
    composer.addPass(bloomPass);
    const smaa = new SMAAPass(1, 1);
    composer.addPass(smaa);
    composer.addPass(new OutputPass());
  } catch {
    composer = null;
    bloomPass = null;
  }

  const hemi = new THREE.HemisphereLight("#fff1e4", "#c4a48a", 0.6);
  const key = new THREE.DirectionalLight("#ffe0c2", 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.00025;
  key.shadow.normalBias = 0.035;
  const fill = new THREE.DirectionalLight("#ffd0a8", 0.6);
  const rim = new THREE.DirectionalLight("#ffb15a", 1);
  scene.add(hemi, key, key.target, fill, rim);

  const people = new THREE.Group();
  scene.add(people);
  const charA = createCharacter();
  const charB = createCharacter();
  people.add(charA.root, charB.root);
  const chars: Record<Slot, Character> = { A: charA, B: charB };

  const shadowMap = radialShadowTexture();
  const blobs = (["A", "B"] as const).map(() => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 0.46),
      new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.02;
    scene.add(mesh);
    return mesh;
  });

  const heartMap = createHeartTexture();
  const hearts: { sprite: THREE.Sprite; velocity: THREE.Vector3; life: number }[] = [];

  let venue: VenueBundle | null = null;
  let venueId: VenueId = "cafe";
  let customVenue = false;
  let speaking: Slot | null = null;
  let mode: CameraPreset | "user" = "wide";
  let orbiting = false;
  let orbitAngle = 0.6;
  let snap = true;
  const goalPos = camera.position.clone();
  const goalTarget = controls.target.clone();
  const profiles: Record<Slot, Profile | null> = { A: null, B: null };
  let frameListener: (() => void) | null = null;
  let userCameraListener: (() => void) | null = null;
  let running = true;
  let last = performance.now();

  function draw() {
    if (composer) {
      try {
        composer.render();
        return;
      } catch {
        // Fall through to the bare renderer path.
      }
    }
    renderer.render(scene, camera);
  }

  function resize() {
    const width = Math.max(canvas.clientWidth, 1);
    const height = Math.max(canvas.clientHeight, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    composer?.setSize(width, height);
    bloomPass?.resolution.set(width, height);
  }

  function applyLights(lights: VenueLights) {
    renderer.toneMappingExposure = lights.exposure;
    scene.environmentIntensity = lights.env;
    scene.background = new THREE.Color(lights.background);
    scene.fog = new THREE.Fog(lights.fog[0], lights.fog[1], lights.fog[2]);
    hemi.color.set(lights.hemi[0]);
    hemi.groundColor.set(lights.hemi[1]);
    hemi.intensity = lights.hemi[2];
    key.color.set(lights.key.color);
    key.intensity = lights.key.intensity;
    key.position.set(...lights.key.position);
    fill.color.set(lights.fill.color);
    fill.intensity = lights.fill.intensity;
    fill.position.set(...lights.fill.position);
    rim.color.set(lights.rim.color);
    rim.intensity = lights.rim.intensity;
    rim.position.set(...lights.rim.position);
    const shadow = key.shadow.camera as THREE.OrthographicCamera;
    const size = lights.shadow;
    shadow.left = -size;
    shadow.right = size;
    shadow.top = size;
    shadow.bottom = -size;
    shadow.near = 0.2;
    shadow.far = 28;
    shadow.updateProjectionMatrix();
    key.target.position.set(0, 0.8, 0);
    rebuildEnvironment(lights);
    if (bloomPass) {
      const cool = lights.background.startsWith("#1") || lights.background.startsWith("#0") || lights.background.startsWith("#12");
      bloomPass.strength = cool ? 0.28 : 0.16;
      bloomPass.threshold = cool ? 0.72 : 0.9;
    }
  }

  function interaction(): { hand: "table" | "lap"; prop: PropKind } {
    if (customVenue) return { hand: "table", prop: "mug" };
    return venueInteraction(venueId);
  }

  function place(slot: Slot) {
    const root = venue?.group;
    if (!root) return;
    const anchor = findNamed(root, slot === "A" ? "seat_A" : "seat_B");
    if (!anchor) return;
    const position = new THREE.Vector3();
    anchor.getWorldPosition(position);
    chars[slot].root.position.copy(position);
    chars[slot].root.rotation.y = yawForForward(anchorForward(anchor, new THREE.Vector3()));
    const profile = profiles[slot];
    if (!profile) return;
    const pose = interaction();
    chars[slot].configure(profile.appearance, profile.image, profile.crop, pose.hand, pose.prop);
  }

  function placePeople() {
    place("A");
    place("B");
  }

  function swapVenue(next: VenueBundle) {
    if (venue) {
      scene.remove(venue.group);
      disposeObject(venue.group);
    }
    venue = next;
    scene.add(next.group);
    applyLights(next.lights);
    placePeople();
    if (mode !== "user" && mode !== "orbit") aim(mode, true);
  }

  function widePose() {
    const anchor = venue ? findNamed(venue.group, "camera_wide") : null;
    if (anchor) return cameraPoseFromAnchor(anchor, 2.3);
    return {
      position: new THREE.Vector3(0.15, 1.42, 2.55),
      target: new THREE.Vector3(0, 1.02, 0.05),
    };
  }

  function closePose(slot: Slot) {
    if (customVenue && venue) {
      const anchor = findNamed(venue.group, slot === "A" ? "camera_A" : "camera_B");
      if (anchor) return cameraPoseFromAnchor(anchor, 1.1);
    }
    const head = chars[slot].headWorld(new THREE.Vector3());
    const outer = slot === "A" ? -0.28 : 0.28;
    return {
      position: new THREE.Vector3(head.x + outer, head.y + 0.04, head.z + 1.02),
      target: head.clone(),
    };
  }

  function aim(preset: CameraPreset, immediate = false) {
    mode = preset;
    orbiting = preset === "orbit";
    if (preset === "orbit") return;
    const pose = preset === "wide" ? widePose() : closePose(preset);
    goalPos.copy(pose.position);
    goalTarget.copy(pose.target);
    snap = immediate;
  }

  function lookBias(self: Slot, other: Slot) {
    const dir = new THREE.Vector3().subVectors(chars[other].root.position, chars[self].root.position);
    let delta = Math.atan2(dir.x, dir.z) - chars[self].root.rotation.y;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));
    return THREE.MathUtils.clamp(delta, -1.05, 1.05);
  }

  function project(slot: Slot): BubblePoint {
    const point = chars[slot].headWorld(new THREE.Vector3());
    point.y += 0.2;
    const ndc = point.project(camera);
    return {
      x: (ndc.x * 0.5 + 0.5) * canvas.clientWidth,
      y: (-ndc.y * 0.5 + 0.5) * canvas.clientHeight,
      visible: ndc.z < 1,
    };
  }

  function spawnHearts(origin: THREE.Vector3) {
    for (let i = 0; i < 7; i += 1) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartMap, transparent: true, depthWrite: false }));
      sprite.position.copy(origin);
      sprite.position.x += (Math.random() - 0.5) * 0.2;
      sprite.scale.setScalar(0.09 + Math.random() * 0.05);
      scene.add(sprite);
      hearts.push({
        sprite,
        velocity: new THREE.Vector3((Math.random() - 0.5) * 0.18, 0.28 + Math.random() * 0.3, (Math.random() - 0.5) * 0.18),
        life: 0,
      });
    }
  }

  function step(time: number, dt: number) {
    venue?.update(time);
    const biasA = lookBias("A", "B");
    const biasB = lookBias("B", "A");
    chars.A.update(time, dt, biasA * (speaking === "A" ? 1 : 0.45), speaking === "A");
    chars.B.update(time, dt, biasB * (speaking === "B" ? 1 : 0.45), speaking === "B");
    (["A", "B"] as const).forEach((slot, index) => {
      const blob = blobs[index];
      if (!blob) return;
      blob.position.x = chars[slot].root.position.x;
      blob.position.z = chars[slot].root.position.z + 0.05;
    });
    if (orbiting && mode === "orbit") {
      orbitAngle += dt * 0.28;
      const mid = chars.A.headWorld(new THREE.Vector3()).add(chars.B.headWorld(new THREE.Vector3())).multiplyScalar(0.5);
      goalPos.set(mid.x + Math.sin(orbitAngle) * 2.45, mid.y + 0.18, mid.z + Math.cos(orbitAngle) * 2.45);
      goalTarget.copy(mid);
    }
    if (mode !== "user") {
      const blend = snap ? 1 : 1 - Math.pow(0.0012, dt);
      camera.position.lerp(goalPos, blend);
      controls.target.lerp(goalTarget, blend);
      snap = false;
    }
    controls.update();
    for (let i = hearts.length - 1; i >= 0; i -= 1) {
      const heart = hearts[i];
      if (!heart) continue;
      heart.life += dt;
      heart.sprite.position.addScaledVector(heart.velocity, dt);
      heart.velocity.y += dt * 0.15;
      const material = heart.sprite.material;
      material.opacity = Math.max(0, 1 - heart.life / 1.8);
      if (heart.life > 1.8) {
        scene.remove(heart.sprite);
        material.dispose();
        hearts.splice(i, 1);
      }
    }
  }

  function renderFrame() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(now / 1000, dt);
    draw();
  }

  controls.addEventListener("start", () => {
    mode = "user";
    orbiting = false;
    userCameraListener?.();
  });

  const parent = canvas.parentElement;
  const observer = new ResizeObserver(() => resize());
  if (parent) observer.observe(parent);
  resize();
  swapVenue(buildVenue("cafe"));
  aim("wide", true);

  let raf = 0;
  const loop = (now: number) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(now / 1000, dt);
    draw();
    frameListener?.();
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return {
    canvas,
    setVenue(id) {
      venueId = id;
      customVenue = false;
      swapVenue(buildVenue(id));
    },
    async loadVenueGlb(buffer) {
      const imported = await parseGltf(buffer);
      const cameras: THREE.Object3D[] = [];
      imported.traverse((obj) => {
        if ((obj as THREE.Camera).isCamera) cameras.push(obj);
      });
      for (const cameraNode of cameras) cameraNode.removeFromParent();
      enableShadows(imported);
      const wrapper = new THREE.Group();
      wrapper.add(imported);
      imported.position.set(0, 0, 0);
      imported.scale.setScalar(1);
      imported.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(imported);
      const size = bounds.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      if (maxDim > 80) imported.scale.setScalar(0.01);
      else if (maxDim > 0 && maxDim < 0.05) imported.scale.setScalar(100);
      imported.updateMatrixWorld(true);
      const lifted = new THREE.Box3().setFromObject(imported);
      imported.position.y -= lifted.min.y;
      const missing = ["seat_A", "seat_B", "camera_wide", "camera_A", "camera_B"].filter((name) => !findNamed(wrapper, name));
      if (!findNamed(wrapper, "seat_A")) wrapper.add(makeLookAnchor("seat_A", new THREE.Vector3(-0.62, 0.5, 0.05), new THREE.Vector3(0, 0.5, 0.7)));
      if (!findNamed(wrapper, "seat_B")) wrapper.add(makeLookAnchor("seat_B", new THREE.Vector3(0.62, 0.5, 0.05), new THREE.Vector3(0, 0.5, 0.7)));
      if (!findNamed(wrapper, "camera_wide")) wrapper.add(makeLookAnchor("camera_wide", new THREE.Vector3(0.2, 1.45, 2.6), new THREE.Vector3(0, 1, 0)));
      if (!findNamed(wrapper, "camera_A")) wrapper.add(makeLookAnchor("camera_A", new THREE.Vector3(-1.1, 1.2, 1.2), new THREE.Vector3(-0.4, 1.1, 0.1)));
      if (!findNamed(wrapper, "camera_B")) wrapper.add(makeLookAnchor("camera_B", new THREE.Vector3(1.1, 1.2, 1.2), new THREE.Vector3(0.4, 1.1, 0.1)));
      let bundledLights = 0;
      imported.traverse((obj) => {
        if ((obj as THREE.Light).isLight) bundledLights += 1;
      });
      const lights = { ...NEUTRAL_LIGHTS, key: { ...NEUTRAL_LIGHTS.key } };
      if (bundledLights > 0) lights.key.intensity *= 0.4;
      customVenue = true;
      swapVenue({ id: venueId, group: wrapper, update: () => undefined, lights });
      return missing;
    },
    setPerson(slot, appearance, image, crop) {
      profiles[slot] = { appearance, image, crop };
      place(slot);
    },
    setCustomHead(slot, object) {
      chars[slot].setCustomHead(object);
    },
    setCustomBody(slot, object) {
      chars[slot].setCustomBody(object);
    },
    clearCustom(slot) {
      chars[slot].clearCustom();
    },
    setSpeaking(slot) {
      speaking = slot;
    },
    playAction(slot, action) {
      chars[slot].playAction(action);
      if (action === "heart") spawnHearts(chars[slot].chestWorld(new THREE.Vector3()));
    },
    setCamera(preset) {
      aim(preset, false);
    },
    resize,
    renderFrame,
    bubbles: () => ({ A: project("A"), B: project("B") }),
    get onFrame() {
      return frameListener;
    },
    set onFrame(listener) {
      frameListener = listener;
    },
    get onUserCamera() {
      return userCameraListener;
    },
    set onUserCamera(listener) {
      userCameraListener = listener;
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      chars.A.dispose();
      chars.B.dispose();
      if (venue) disposeObject(venue.group);
      envTexture?.dispose();
      pmrem.dispose();
      if (composer) {
        for (const pass of composer.passes) {
          const disposable = pass as { dispose?: () => void };
          disposable.dispose?.();
        }
        composer.dispose();
        composer = null;
      }
      heartMap.dispose();
      shadowMap.dispose();
      renderer.dispose();
    },
  };
}
