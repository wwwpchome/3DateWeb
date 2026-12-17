import * as THREE from "three";
import type { ActionId, BodyStyle, Crop, Gender, HairStyle, HandMode, PropKind } from "../types";
import { createEarGeometry, createSculptedHeadGeometry } from "./head";
import { buildHeadTextures } from "./headTexture";
import { createHair } from "./hair";
import { solveArm, solveSitLeg } from "./ik";
import { createDrink, createFlower } from "./props";
import { disposeObject } from "./gltf";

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
  const shoulder = (male ? 0.4 : female ? 0.33 : 0.36) * bulk;
  return {
    shoulder,
    hip: (male ? 0.29 : female ? 0.33 : 0.3) * bulk,
    torsoR: (male ? 0.145 : female ? 0.122 : 0.132) * bulk,
    chestR: (male ? 0.158 : female ? 0.138 : 0.146) * bulk,
    thighR: 0.062 * bulk,
    shinR: 0.05 * bulk,
    armR: 0.038 * (body === "sturdy" ? 1.12 : 1),
    thighLen: male ? 0.42 : 0.39,
    shinLen: male ? 0.4 : 0.38,
    upperLen: 0.24,
    foreLen: 0.22,
    torsoY: 0.05,
    torsoH: 0.26,
    chestH: 0.15,
    neckH: 0.07,
    shoulderY: 0.05 + 0.26 + 0.15 * 0.62,
    skirt: female,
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

  function fitHead(object: THREE.Object3D) {
    object.position.set(0, 0, 0);
    object.rotation.set(0, 0, 0);
    object.scale.setScalar(1);
    object.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const span = Math.max(size.x, size.y, size.z, 0.001);
    object.scale.setScalar(0.25 / span);
    object.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(object);
    object.position.x -= (box.min.x + box.max.x) / 2;
    object.position.z -= (box.min.z + box.max.z) / 2;
    object.position.y -= box.min.y;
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
    const pantsColor = shirtColor.clone().offsetHSL(0, -0.05, -0.2);
    const shirt = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.78, metalness: 0.02 });
    const pants = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.86 });
    const shoes = new THREE.MeshStandardMaterial({ color: "#241c18", roughness: 0.62 });
    const skin = new THREE.MeshStandardMaterial({ color: "#e0b197", roughness: 0.58 });
    const hairMat = new THREE.MeshStandardMaterial({ color: "#3a2a24", roughness: 0.48, metalness: 0.06 });
    const procedural = new THREE.Group();
    lean.add(procedural);

    const pelvis = new THREE.Mesh(new THREE.SphereGeometry(m.hip * 0.55, 18, 12), m.skirt ? shirt : pants);
    pelvis.scale.set(1.05, 0.72, 0.86);
    pelvis.position.y = 0.02;
    pelvis.castShadow = true;
    procedural.add(pelvis);
    if (m.skirt) {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(m.hip * 0.72, m.hip * 0.95, 0.18, 18), shirt);
      skirt.position.y = -0.02;
      skirt.castShadow = true;
      procedural.add(skirt);
    } else {
      const belt = new THREE.Mesh(new THREE.TorusGeometry(m.hip * 0.42, 0.012, 6, 16), shirt);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = 0.08;
      procedural.add(belt);
    }

    const drop = Math.max(0.28, root.position.y - 0.06);
    const leg = solveSitLeg(m.thighLen, m.shinLen, hand === "lap" ? 0.32 : 0.24, drop);
    const addLeg = (side: number) => {
      const thigh = new THREE.Group();
      thigh.position.set(side * m.hip * 0.38, 0.02, 0);
      const thighMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(m.thighR, Math.max(0.04, m.thighLen - m.thighR * 2), 4, 8),
        pants,
      );
      thighMesh.position.y = -m.thighLen / 2;
      thighMesh.castShadow = true;
      thigh.add(thighMesh);
      const knee = new THREE.Group();
      knee.position.y = -m.thighLen;
      thigh.add(knee);
      const shin = new THREE.Group();
      knee.add(shin);
      const shinMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(m.shinR, Math.max(0.04, m.shinLen - m.shinR * 2), 4, 8),
        pants,
      );
      shinMesh.position.y = -m.shinLen / 2;
      shinMesh.castShadow = true;
      shin.add(shinMesh);
      const foot = new THREE.Group();
      foot.position.y = -m.shinLen;
      shin.add(foot);
      const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), shoes);
      shoe.scale.set(0.85, 0.5, 1.45);
      shoe.position.set(0, -0.02, 0.045);
      shoe.castShadow = true;
      foot.add(shoe);
      procedural.add(thigh);
      return { thigh, shin, foot };
    };
    const leftLeg = addLeg(1);
    const rightLeg = addLeg(-1);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(m.torsoR, m.torsoH * 0.45, 5, 10), shirt);
    torso.position.y = m.torsoY + m.torsoH * 0.42;
    torso.castShadow = true;
    torso.receiveShadow = true;
    procedural.add(torso);

    const chest = new THREE.Group();
    chest.position.y = m.torsoY + m.torsoH + m.chestH * 0.15;
    const chestMesh = new THREE.Mesh(new THREE.SphereGeometry(m.chestR, 18, 14), shirt);
    chestMesh.scale.set(1.12, 0.82, 0.9);
    chestMesh.castShadow = true;
    chest.add(chestMesh);
    procedural.add(chest);

    const shoulderX = m.shoulder * 0.5;
    const handY = hand === "lap" ? 0.1 : Math.min(0.3, 0.76 - root.position.y);
    const handZ = hand === "lap" ? 0.16 : 0.2;
    const addArm = (side: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * shoulderX, m.shoulderY - chest.position.y, 0);
      const upper = new THREE.Group();
      pivot.add(upper);
      const upperMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(m.armR, Math.max(0.04, m.upperLen - m.armR * 2), 4, 8),
        shirt,
      );
      upperMesh.position.y = -m.upperLen / 2;
      upperMesh.castShadow = true;
      upper.add(upperMesh);
      const elbow = new THREE.Group();
      elbow.position.y = -m.upperLen;
      upper.add(elbow);
      const fore = new THREE.Group();
      elbow.add(fore);
      const foreMesh = new THREE.Mesh(
        new THREE.CapsuleGeometry(m.armR * 0.92, Math.max(0.04, m.foreLen - m.armR * 2), 4, 8),
        shirt,
      );
      foreMesh.position.y = -m.foreLen / 2;
      foreMesh.castShadow = true;
      fore.add(foreMesh);
      const wrist = new THREE.Group();
      wrist.position.y = -m.foreLen;
      fore.add(wrist);
      const handMesh = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), skin);
      handMesh.scale.set(0.85, 1.05, 0.72);
      handMesh.castShadow = true;
      wrist.add(handMesh);
      chest.add(pivot);
      const localTarget = new THREE.Vector3(side * 0.1 - side * shoulderX, handY - m.shoulderY, handZ);
      const solved = solveArm(m.upperLen, m.foreLen, localTarget);
      return { upper, fore, wrist, solved };
    };
    const left = addArm(1);
    const right = addArm(-1);

    const neck = new THREE.Group();
    neck.position.y = m.chestH * 0.72;
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, m.neckH, 12), skin);
    neckMesh.position.y = m.neckH / 2;
    neckMesh.castShadow = true;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.074, 0.055, 14), shirt);
    collar.position.y = 0.02;
    neck.add(neckMesh, collar);
    const head = new THREE.Group();
    head.position.y = m.neckH - 0.01;
    neck.add(head);
    chest.add(neck);

    const textures = buildHeadTextures(image, crop);
    skin.color.copy(textures.skin);
    hairMat.color.copy(textures.hair);
    const sculpt = new THREE.Mesh(createSculptedHeadGeometry(), new THREE.MeshStandardMaterial({
      map: textures.map,
      bumpMap: textures.bump,
      bumpScale: 0.012,
      roughness: 0.62,
    }));
    sculpt.scale.setScalar(m.headScale);
    sculpt.castShadow = true;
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
    cup.position.set(0, -0.02, 0.03);
    const flower = createFlower();
    flower.visible = false;
    right.wrist.add(flower);
    flower.position.set(0, -0.01, 0.04);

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
      material.map = textures.map;
      material.bumpMap = textures.bump;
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
