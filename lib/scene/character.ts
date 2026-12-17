import * as THREE from "three";
import type { ActionId, BodyStyle, Crop, Gender, HairStyle, HandMode, PropKind } from "../types";
import { createEarGeometry, createNeckGeometry, createSculptedHeadGeometry } from "./head";
import { buildHeadTextures } from "./headTexture";
import { createHair } from "./hair";
import { solveArm, solveSitLeg } from "./ik";
import { createDrink, createFlower } from "./props";
import { disposeObject } from "./gltf";
import { applyPbr, fabricOutfitPbr } from "./textures";

export type Appearance = {
  gender: Gender;
  body: BodyStyle;
  outfit: string;
  hair: HairStyle;
};

type Rig = {
  procedural: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  chest: THREE.Group;
  upperR: THREE.Group;
  foreR: THREE.Group;
  upperL: THREE.Group;
  foreL: THREE.Group;
  thighL: THREE.Group;
  shinL: THREE.Group;
  footL: THREE.Group;
  thighR: THREE.Group;
  shinR: THREE.Group;
  footR: THREE.Group;
  blushL: THREE.Mesh;
  blushR: THREE.Mesh;
  cup: THREE.Group;
  flower: THREE.Group;
  sculpt: THREE.Mesh;
  skin: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
};

type Pose = {
  upperRX: number;
  upperRZ: number;
  foreRX: number;
  upperLX: number;
  upperLZ: number;
  foreLX: number;
  thighLX: number;
  shinLX: number;
  footLX: number;
  thighRX: number;
  shinRX: number;
  footRX: number;
};

const ACTION_TIME: Record<ActionId, number> = {
  wave: 1.7,
  nod: 1.25,
  sip: 2.15,
  blush: 1.8,
  heart: 2.3,
  lean: 2.5,
};

function metricsOf(gender: Gender, body: BodyStyle) {
  const bulk = body === "slim" ? 0.9 : body === "sturdy" ? 1.14 : 1;
  const male = gender === "male";
  const female = gender === "female";
  const shoulder = (male ? 0.42 : female ? 0.34 : 0.38) * bulk;
  return {
    shoulder,
    hip: (male ? 0.3 : female ? 0.34 : 0.31) * bulk,
    torsoR: (male ? 0.15 : female ? 0.124 : 0.136) * bulk,
    chestR: (male ? 0.162 : female ? 0.14 : 0.15) * bulk,
    thighR: 0.064 * bulk,
    shinR: 0.052 * bulk,
    armR: 0.036 * (body === "sturdy" ? 1.12 : body === "slim" ? 0.94 : 1),
    thighLen: male ? 0.42 : 0.39,
    shinLen: male ? 0.4 : 0.38,
    upperLen: 0.25,
    foreLen: 0.23,
    torsoY: 0.05,
    torsoH: 0.28,
    chestH: 0.16,
    neckH: 0.085,
    shoulderY: 0.05 + 0.28 + 0.16 * 0.58,
    skirt: female,
    jacket: !female,
    headScale: female ? 1.06 : male ? 1 : 1.03,
  };
}

function blushMaterial(): THREE.MeshBasicMaterial {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, "rgba(255,120,140,0.9)");
    g.addColorStop(1, "rgba(255,120,140,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const map = new THREE.CanvasTexture(canvas);
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0 });
}

function enableMeshShadows(object: THREE.Object3D) {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
}

function addFingerHand(parent: THREE.Object3D, skin: THREE.Material, side: number) {
  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.028, 3, 8), skin);
  palm.scale.set(1.15, 0.72, 0.9);
  palm.rotation.x = Math.PI / 2;
  palm.position.set(0, -0.012, 0.01);
  palm.castShadow = true;
  parent.add(palm);

  const fingerLens = [0.028, 0.034, 0.036, 0.032, 0.024];
  const fingerOffsets = [-0.022, -0.01, 0.002, 0.014, 0.026];
  for (let i = 0; i < 5; i += 1) {
    const isThumb = i === 0;
    const finger = new THREE.Mesh(
      new THREE.CapsuleGeometry(isThumb ? 0.007 : 0.0055, fingerLens[i], 2, 6),
      skin,
    );
    finger.castShadow = true;
    if (isThumb) {
      finger.position.set(side * 0.022, -0.004, 0.018);
      finger.rotation.set(0.35, 0, side * -0.85);
    } else {
      finger.position.set(fingerOffsets[i] * 0.35 * side + fingerOffsets[i] * 0.55, -0.02, 0.028);
      finger.rotation.set(1.05 + i * 0.03, side * 0.05, 0);
    }
    parent.add(finger);
  }
}

export type Character = {
  root: THREE.Group;
  configure(appearance: Appearance, image: CanvasImageSource | null, crop: Crop, hand: HandMode, prop: PropKind): void;
  setCustomHead(object: THREE.Object3D | null): void;
  setCustomBody(object: THREE.Object3D | null): void;
  clearCustom(): void;
  update(time: number, dt: number, look: number, speaking: boolean): void;
  playAction(action: ActionId): void;
  headWorld(out: THREE.Vector3): THREE.Vector3;
  chestWorld(out: THREE.Vector3): THREE.Vector3;
  dispose(): void;
};

export function createCharacter(): Character {
  const root = new THREE.Group();
  const lean = new THREE.Group();
  root.add(lean);
  let rig: Rig | null = null;
  let pose: Pose | null = null;
  let appearanceKey = "";
  let customHead: THREE.Object3D | null = null;
  let customBody: THREE.Object3D | null = null;
  let customBones: Partial<Record<"head" | "upperR" | "foreR" | "upperL" | "foreL", THREE.Bone>> = {};
  let boneBase = new Map<THREE.Bone, THREE.Quaternion>();
  let action: { id: ActionId; t: number; duration: number } | null = null;
  let disposed = false;

  const headWorld = (out: THREE.Vector3) => {
    if (rig) return rig.head.getWorldPosition(out);
    return root.getWorldPosition(out).setY(root.position.y + 0.62);
  };
  const chestWorld = (out: THREE.Vector3) => {
    if (rig) return rig.chest.getWorldPosition(out);
    return root.getWorldPosition(out);
  };

  function indexBones(object: THREE.Object3D) {
    customBones = {};
    boneBase = new Map();
    const rules: [keyof typeof customBones, RegExp][] = [
      ["foreR", /(rightforearm|forearmr|lowerarmr)$/],
      ["foreL", /(leftforearm|forearml|lowerarml)$/],
      ["upperR", /(rightarm|upperarmr|armr)$/],
      ["upperL", /(leftarm|upperarml|arml)$/],
      ["head", /head$/],
    ];
    object.traverse((obj) => {
      const bone = obj as THREE.Bone;
      if (!bone.isBone) return;
      const name = bone.name.toLowerCase().replace(/[^a-z]/g, "");
      for (const [key, pattern] of rules) {
        if (!customBones[key] && pattern.test(name)) {
          customBones[key] = bone;
          boneBase.set(bone, bone.quaternion.clone());
        }
      }
    });
  }

  /** Seat an uploaded/reconstructed GLB head on the neck (~0.24–0.28 m span). */
  function fitHead(object: THREE.Object3D) {
    object.position.set(0, 0, 0);
    object.rotation.set(0, 0, 0);
    object.scale.setScalar(1);
    object.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const span = Math.max(size.x, size.y, size.z, 0.001);
    // Target head height/width in meters for seating on the procedural neck.
    const targetSpan = 0.26;
    object.scale.setScalar(targetSpan / span);
    object.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(object);
    object.position.x -= (box.min.x + box.max.x) / 2;
    object.position.z -= (box.min.z + box.max.z) / 2;
    // Nest slightly into the collar so the neck seam reads continuous.
    object.position.y -= box.min.y + 0.01;
    enableMeshShadows(object);
  }

  function fitBody(object: THREE.Object3D) {
    object.position.set(0, 0, 0);
    object.rotation.set(0, 0, 0);
    object.scale.setScalar(1);
    object.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const target = size.y > 1.2 ? 1.68 : 1.15;
    object.scale.setScalar(target / Math.max(size.y, 0.001));
    object.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(object);
    const floor = -root.position.y + 0.02;
    object.position.y += floor - box.min.y;
    object.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(object);
    object.position.x -= (box.min.x + box.max.x) / 2;
    object.position.z -= (box.min.z + box.max.z) / 2;
    enableMeshShadows(object);
  }

  function attachCustom() {
    if (!rig) return;
    rig.procedural.visible = !customBody;
    if (customBody) {
      lean.add(customBody);
      fitBody(customBody);
      indexBones(customBody);
    }
    if (customHead && !customBody) {
      rig.head.add(customHead);
      fitHead(customHead);
      rig.sculpt.visible = false;
      rig.head.children.forEach((child) => {
        if (child !== customHead && child !== rig?.blushL && child !== rig?.blushR) child.visible = false;
      });
      customHead.visible = true;
    }
  }

  function rebuild(appearance: Appearance, image: CanvasImageSource | null, crop: Crop, hand: HandMode, prop: PropKind) {
    if (rig) {
      customHead?.removeFromParent();
      customBody?.removeFromParent();
      lean.remove(rig.procedural);
      disposeObject(rig.procedural);
      rig = null;
    }
    const m = metricsOf(appearance.gender, appearance.body);
    const shirtColor = new THREE.Color(appearance.outfit);
    const pantsColor = shirtColor.clone().offsetHSL(0, -0.08, -0.22);
    const outfitPbr = fabricOutfitPbr(`#${shirtColor.getHexString()}`);
    const pantsPbr = fabricOutfitPbr(`#${pantsColor.getHexString()}`);
    const shirt = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.82, metalness: 0.02 });
    applyPbr(shirt, outfitPbr, 0.38);
    const pants = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.88, metalness: 0.01 });
    applyPbr(pants, pantsPbr, 0.32);
    const shoes = new THREE.MeshStandardMaterial({ color: "#1e1814", roughness: 0.55, metalness: 0.08 });
    const skin = new THREE.MeshStandardMaterial({ color: "#e0b197", roughness: 0.55, metalness: 0.02 });
    const hairMat = new THREE.MeshStandardMaterial({ color: "#3a2a24", roughness: 0.48, metalness: 0.06 });
    const procedural = new THREE.Group();
    lean.add(procedural);

    // Pelvis / hips — anatomically wider than a toy sphere.
    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(m.hip * 0.52, 22, 16), m.skirt ? shirt : pants);
    pelvis.scale.set(1.15, 0.68, 0.92);
    pelvis.position.y = 0.02;
    pelvis.castShadow = true;
    pelvis.receiveShadow = true;
    procedural.add(pelvis);

    if (m.skirt) {
      // Dress / skirt flare from waist over the thighs.
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(m.hip * 0.62, m.hip * 1.12, 0.26, 28, 1, true),
        shirt,
      );
      skirt.position.y = -0.04;
      skirt.castShadow = true;
      skirt.receiveShadow = true;
      procedural.add(skirt);
      const hem = new THREE.Mesh(
        new THREE.TorusGeometry(m.hip * 1.05, 0.012, 6, 28),
        shirt,
      );
      hem.rotation.x = Math.PI / 2;
      hem.position.y = -0.16;
      hem.castShadow = true;
      procedural.add(hem);
    } else {
      const belt = new THREE.Mesh(new THREE.TorusGeometry(m.hip * 0.44, 0.011, 6, 20), pants);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = 0.09;
      procedural.add(belt);
    }

    const drop = Math.max(0.28, root.position.y - 0.06);
    const leg = solveSitLeg(m.thighLen, m.shinLen, hand === "lap" ? 0.32 : 0.24, drop);
    const addLeg = (side: number) => {
      const thigh = new THREE.Group();
      thigh.position.set(side * m.hip * 0.4, 0.02, 0);
      const thighMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(m.thighR, Math.max(0.04, m.thighLen - m.thighR * 2), 5, 10),
        m.skirt ? shirt : pants,
      );
      thighMesh.position.y = -m.thighLen / 2;
      thighMesh.castShadow = true;
      thighMesh.receiveShadow = true;
      thigh.add(thighMesh);
      const knee = new THREE.Group();
      knee.position.y = -m.thighLen;
      thigh.add(knee);
      const shin = new THREE.Group();
      knee.add(shin);
      const shinMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(m.shinR, Math.max(0.04, m.shinLen - m.shinR * 2), 5, 10),
        pants,
      );
      shinMesh.position.y = -m.shinLen / 2;
      shinMesh.castShadow = true;
      shinMesh.receiveShadow = true;
      shin.add(shinMesh);
      const ankle = new THREE.Mesh(new THREE.SphereGeometry(m.shinR * 0.95, 10, 8), skin);
      ankle.position.y = -m.shinLen + 0.01;
      ankle.castShadow = true;
      shin.add(ankle);
      const foot = new THREE.Group();
      foot.position.y = -m.shinLen;
      shin.add(foot);
      const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.06, 3, 8), shoes);
      shoe.rotation.z = Math.PI / 2;
      shoe.scale.set(0.85, 1.05, 1.35);
      shoe.position.set(0, -0.018, 0.04);
      shoe.castShadow = true;
      foot.add(shoe);
      procedural.add(thigh);
      return { thigh, shin, foot };
    };
    const leftLeg = addLeg(1);
    const rightLeg = addLeg(-1);

    // Torso — tailored capsule with slight waist taper via scale.
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(m.torsoR, m.torsoH * 0.5, 6, 14), shirt);
    torso.scale.set(1.05, 1, m.skirt ? 0.92 : 0.96);
    torso.position.y = m.torsoY + m.torsoH * 0.42;
    torso.castShadow = true;
    torso.receiveShadow = true;
    procedural.add(torso);

    const chest = new THREE.Group();
    chest.position.y = m.torsoY + m.torsoH + m.chestH * 0.12;
    const chestMesh = new THREE.Mesh(new THREE.SphereGeometry(m.chestR, 22, 16), shirt);
    chestMesh.scale.set(1.18, 0.78, 0.88);
    chestMesh.castShadow = true;
    chestMesh.receiveShadow = true;
    chest.add(chestMesh);

    // Collarbones as subtle shoulder pads.
    const collarBoneGeo = new THREE.SphereGeometry(0.028, 12, 10);
    for (const side of [-1, 1] as const) {
      const pad = new THREE.Mesh(collarBoneGeo, shirt);
      pad.scale.set(1.8, 0.55, 0.85);
      pad.position.set(side * m.shoulder * 0.42, m.chestH * 0.28, 0.01);
      pad.castShadow = true;
      chest.add(pad);
    }

    if (m.jacket) {
      // Lapel-ish collar cylinders for jacket / sweater.
      for (const side of [-1, 1] as const) {
        const lapel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.09, 10), shirt);
        lapel.position.set(side * 0.038, m.chestH * 0.42, 0.055);
        lapel.rotation.set(0.35, 0, side * -0.55);
        lapel.castShadow = true;
        chest.add(lapel);
      }
      const placket = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.008), shirt);
      placket.position.set(0, m.chestH * 0.18, 0.072);
      chest.add(placket);
    }

    procedural.add(chest);

    const shoulderX = m.shoulder * 0.5;
    const handY = hand === "lap" ? 0.1 : Math.min(0.3, 0.76 - root.position.y);
    const handZ = hand === "lap" ? 0.16 : 0.2;
    const addArm = (side: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * shoulderX, m.shoulderY - chest.position.y, 0);
      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(m.armR * 1.35, 12, 10), shirt);
      deltoid.scale.set(1.1, 0.85, 1);
      deltoid.castShadow = true;
      pivot.add(deltoid);

      const upper = new THREE.Group();
      pivot.add(upper);
      const upperMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(m.armR, Math.max(0.04, m.upperLen - m.armR * 2), 5, 10),
        shirt,
      );
      upperMesh.position.y = -m.upperLen / 2;
      upperMesh.castShadow = true;
      upperMesh.receiveShadow = true;
      upper.add(upperMesh);

      const elbow = new THREE.Group();
      elbow.position.y = -m.upperLen;
      upper.add(elbow);
      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(m.armR * 0.95, 10, 8), skin);
      elbowCap.castShadow = true;
      elbow.add(elbowCap);

      const fore = new THREE.Group();
      elbow.add(fore);
      const foreMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(m.armR * 0.88, Math.max(0.04, m.foreLen - m.armR * 2), 5, 10),
        shirt,
      );
      foreMesh.position.y = -m.foreLen / 2;
      foreMesh.castShadow = true;
      foreMesh.receiveShadow = true;
      fore.add(foreMesh);

      const wrist = new THREE.Group();
      wrist.position.y = -m.foreLen;
      fore.add(wrist);
      const wristCap = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), skin);
      wristCap.castShadow = true;
      wrist.add(wristCap);
      addFingerHand(wrist, skin, side);

      chest.add(pivot);
      const localTarget = new THREE.Vector3(side * 0.1 - side * shoulderX, handY - m.shoulderY, handZ);
      const solved = solveArm(m.upperLen, m.foreLen, localTarget);
      return { upper, fore, wrist, solved };
    };
    const left = addArm(1);
    const right = addArm(-1);

    // Proper anatomical neck flaring into the collar.
    const neck = new THREE.Group();
    neck.position.y = m.chestH * 0.7;
    const neckMesh = new THREE.Mesh(createNeckGeometry(m.neckH, 0.038, 0.052), skin);
    neckMesh.position.y = m.neckH / 2;
    neckMesh.castShadow = true;
    neckMesh.receiveShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.078, 0.048, 18), shirt);
    collar.position.y = 0.018;
    collar.castShadow = true;
    neck.add(neckMesh, collar);

    const head = new THREE.Group();
    head.position.y = m.neckH - 0.008;
    neck.add(head);
    chest.add(neck);

    const textures = buildHeadTextures(image, crop);
    skin.color.copy(textures.skin);
    hairMat.color.copy(textures.hair);
    const sculpt = new THREE.Mesh(
      createSculptedHeadGeometry(),
      new THREE.MeshStandardMaterial({
        map: textures.map,
        bumpMap: textures.bump,
        bumpScale: 0.012,
        roughnessMap: textures.roughnessMap,
        roughness: 0.58,
        metalness: 0.02,
      }),
    );
    sculpt.scale.setScalar(m.headScale);
    sculpt.castShadow = true;
    sculpt.receiveShadow = true;
    head.add(sculpt);

    const earGeo = createEarGeometry();
    const earL = new THREE.Mesh(earGeo, skin);
    earL.position.set(-0.1 * m.headScale, 0.15, -0.005);
    earL.rotation.y = Math.PI / 2;
    earL.scale.setScalar(0.34 * m.headScale);
    const earR = earL.clone();
    earR.position.x *= -1;
    earR.rotation.y = -Math.PI / 2;
    earR.scale.setScalar(0.34 * m.headScale);
    earL.castShadow = true;
    earR.castShadow = true;
    head.add(earL, earR);

    const hair = createHair(appearance.hair, hairMat);
    hair.scale.setScalar(m.headScale);
    head.add(hair);

    const blushMat = blushMaterial();
    const blushGeo = new THREE.CircleGeometry(0.028, 16);
    const blushL = new THREE.Mesh(blushGeo, blushMat);
    const blushR = new THREE.Mesh(blushGeo, blushMat.clone());
    blushL.position.set(-0.045, 0.09, 0.1);
    blushR.position.set(0.045, 0.09, 0.1);
    head.add(blushL, blushR);

    const cup = createDrink(prop);
    cup.visible = false;
    left.wrist.add(cup);
    cup.position.set(0, -0.02, 0.04);
    const flower = createFlower();
    flower.visible = false;
    right.wrist.add(flower);
    flower.position.set(0, -0.01, 0.045);

    pose = {
      upperRX: right.solved.upperX,
      upperRZ: right.solved.upperZ,
      foreRX: right.solved.foreX,
      upperLX: left.solved.upperX,
      upperLZ: left.solved.upperZ,
      foreLX: left.solved.foreX,
      thighLX: leg.thighX,
      shinLX: leg.shinX,
      footLX: leg.footX,
      thighRX: leg.thighX,
      shinRX: leg.shinX,
      footRX: leg.footX,
    };
    rig = {
      procedural,
      neck,
      head,
      chest,
      upperR: right.upper,
      foreR: right.fore,
      upperL: left.upper,
      foreL: left.fore,
      thighL: leftLeg.thigh,
      shinL: leftLeg.shin,
      footL: leftLeg.foot,
      thighR: rightLeg.thigh,
      shinR: rightLeg.shin,
      footR: rightLeg.foot,
      blushL,
      blushR,
      cup,
      flower,
      sculpt,
      skin,
      hairMat,
    };
    attachCustom();
  }

  return {
    root,
    configure(appearance, image, crop, hand, prop) {
      if (disposed) return;
      const key = `${appearance.gender}|${appearance.body}|${appearance.outfit}|${appearance.hair}|${hand}|${prop}|${root.position.y.toFixed(2)}|${image ? "img" : "clay"}`;
      if (!rig || key !== appearanceKey) {
        appearanceKey = key;
        rebuild(appearance, image, crop, hand, prop);
        return;
      }
      const textures = buildHeadTextures(image, crop);
      const material = rig.sculpt.material as THREE.MeshStandardMaterial;
      material.map?.dispose();
      material.bumpMap?.dispose();
      material.roughnessMap?.dispose();
      material.map = textures.map;
      material.bumpMap = textures.bump;
      material.roughnessMap = textures.roughnessMap;
      material.needsUpdate = true;
      rig.skin.color.copy(textures.skin);
      rig.hairMat.color.copy(textures.hair);
    },
    setCustomHead(object) {
      if (customHead && customHead !== object) {
        customHead.removeFromParent();
        disposeObject(customHead);
      }
      customHead = object;
      if (object) attachCustom();
      else if (rig) {
        rig.sculpt.visible = true;
        rig.head.children.forEach((child) => {
          child.visible = true;
        });
      }
    },
    setCustomBody(object) {
      if (customBody && customBody !== object) {
        customBody.removeFromParent();
        disposeObject(customBody);
      }
      customBody = object;
      if (rig) rig.procedural.visible = !object;
      if (object) attachCustom();
    },
    clearCustom() {
      if (customHead) {
        customHead.removeFromParent();
        disposeObject(customHead);
        customHead = null;
      }
      if (customBody) {
        customBody.removeFromParent();
        disposeObject(customBody);
        customBody = null;
      }
      customBones = {};
      if (rig) {
        rig.procedural.visible = true;
        rig.sculpt.visible = true;
        rig.head.children.forEach((child) => {
          child.visible = true;
        });
      }
    },
    update(time, dt, look, speaking) {
      if (!rig || !pose) return;
      if (action) {
        action.t += dt;
        if (action.t >= action.duration) action = null;
      }
      const env = action ? Math.sin(Math.min(1, action.t / action.duration) * Math.PI) : 0;
      const wave = action?.id === "wave" ? env : 0;
      const sip = action?.id === "sip" ? env : 0;
      const blush = action?.id === "blush" ? env : action?.id === "heart" ? env * 0.65 : 0;
      const leanAmt = action?.id === "lean" ? env : 0;
      const nod = (speaking ? Math.sin(time * 7.2) * 0.045 : Math.sin(time * 1.3) * 0.02) + (action?.id === "nod" ? Math.sin(time * 9) * 0.16 * env : 0);
      const flap = action?.id === "wave" ? Math.sin(action.t * 14) * wave : 0;
      lean.position.z = leanAmt * 0.1;
      lean.rotation.x = leanAmt * 0.16;
      rig.neck.rotation.set(nod * 0.35, THREE.MathUtils.clamp(look, -1, 1) * 0.28, 0);
      rig.head.rotation.set(nod, THREE.MathUtils.clamp(look, -1, 1) * 0.7, blush * 0.05);
      rig.upperR.rotation.set(pose.upperRX + wave * -1.45 + (action?.id === "heart" ? env * -0.35 : 0), 0, pose.upperRZ + wave * -0.25);
      rig.foreR.rotation.set(pose.foreRX, 0, flap * 0.5);
      rig.upperL.rotation.set(pose.upperLX + sip * -0.7, 0, pose.upperLZ + sip * 0.2);
      rig.foreL.rotation.set(pose.foreLX + sip * -0.35, sip * 0.25, 0);
      rig.thighL.rotation.x = pose.thighLX;
      rig.shinL.rotation.x = pose.shinLX;
      rig.footL.rotation.x = pose.footLX;
      rig.thighR.rotation.x = pose.thighRX;
      rig.shinR.rotation.x = pose.shinRX;
      rig.footR.rotation.x = pose.footRX;
      (rig.blushL.material as THREE.MeshBasicMaterial).opacity = blush;
      (rig.blushR.material as THREE.MeshBasicMaterial).opacity = blush;
      rig.cup.visible = sip > 0.08;
      rig.cup.rotation.x = -sip * 0.9;
      rig.flower.visible = action?.id === "heart" && env > 0.15;
      const headBone = customBones.head;
      if (headBone) {
        headBone.quaternion.copy(boneBase.get(headBone)!);
        headBone.rotateX(nod);
        headBone.rotateY(look * 0.45);
      }
      const waveBone = customBones.upperR;
      if (waveBone && wave) {
        waveBone.quaternion.copy(boneBase.get(waveBone)!);
        waveBone.rotateZ(-1.1 * wave);
      }
    },
    playAction(next) {
      action = { id: next, t: 0, duration: ACTION_TIME[next] };
    },
    headWorld,
    chestWorld,
    dispose() {
      disposed = true;
      disposeObject(root);
    },
  };
}
