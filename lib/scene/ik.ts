import * as THREE from "three";

export type LegAngles = { thighX: number; shinX: number; footX: number };
export type ArmAngles = { upperX: number; upperZ: number; foreX: number };

export function solveSitLeg(thighLen: number, shinLen: number, forward: number, drop: number): LegAngles {
  const target = new THREE.Vector3(0, -Math.abs(drop), forward);
  const hip = new THREE.Group();
  const thigh = new THREE.Group();
  const knee = new THREE.Group();
  knee.position.y = -thighLen;
  const shin = new THREE.Group();
  const ankle = new THREE.Group();
  ankle.position.y = -shinLen;
  hip.add(thigh);
  thigh.add(knee);
  knee.add(shin);
  shin.add(ankle);
  const tmp = new THREE.Vector3();

  const errorOf = (thighX: number, shinX: number) => {
    thigh.rotation.x = thighX;
    shin.rotation.x = shinX;
    hip.updateMatrixWorld(true);
    return ankle.getWorldPosition(tmp).distanceToSquared(target);
  };

  let best = { thighX: -1.15, shinX: 1.35, err: Number.POSITIVE_INFINITY };
  const scan = (cx: number, cy: number, span: number, step: number) => {
    for (let thighX = cx - span; thighX <= cx + span + 1e-6; thighX += step) {
      if (thighX > -0.2 || thighX < -2.6) continue;
      for (let shinX = cy - span; shinX <= cy + span + 1e-6; shinX += step) {
        if (shinX < 0.1 || shinX > 2.7) continue;
        const err = errorOf(thighX, shinX);
        if (err < best.err) best = { thighX, shinX, err };
      }
    }
  };

  scan(-1.2, 1.35, 1.35, 0.1);
  scan(best.thighX, best.shinX, 0.14, 0.035);
  scan(best.thighX, best.shinX, 0.045, 0.01);

  return {
    thighX: best.thighX,
    shinX: best.shinX,
    footX: -(best.thighX + best.shinX),
  };
}

export function legAnklePosition(thighLen: number, shinLen: number, angles: LegAngles): THREE.Vector3 {
  const hip = new THREE.Group();
  const thigh = new THREE.Group();
  thigh.rotation.x = angles.thighX;
  const knee = new THREE.Group();
  knee.position.y = -thighLen;
  const shin = new THREE.Group();
  shin.rotation.x = angles.shinX;
  const ankle = new THREE.Group();
  ankle.position.y = -shinLen;
  const foot = new THREE.Group();
  foot.rotation.x = angles.footX;
  hip.add(thigh);
  thigh.add(knee);
  knee.add(shin);
  shin.add(ankle);
  ankle.add(foot);
  hip.updateMatrixWorld(true);
  return ankle.getWorldPosition(new THREE.Vector3());
}

export function solveArm(upperLen: number, foreLen: number, target: THREE.Vector3): ArmAngles {
  const shoulder = new THREE.Group();
  const upper = new THREE.Group();
  const elbow = new THREE.Group();
  elbow.position.y = -upperLen;
  const fore = new THREE.Group();
  const wrist = new THREE.Group();
  wrist.position.y = -foreLen;
  shoulder.add(upper);
  upper.add(elbow);
  elbow.add(fore);
  fore.add(wrist);
  const tmp = new THREE.Vector3();

  const errorOf = (upperX: number, upperZ: number, foreX: number) => {
    upper.rotation.set(upperX, 0, upperZ);
    fore.rotation.set(foreX, 0, 0);
    shoulder.updateMatrixWorld(true);
    return wrist.getWorldPosition(tmp).distanceToSquared(target);
  };

  let best = { upperX: 0.45, upperZ: 0.35, foreX: 1.05, err: Number.POSITIVE_INFINITY };
  const consider = (upperX: number, upperZ: number, foreX: number) => {
    const err = errorOf(upperX, upperZ, foreX);
    if (err < best.err) best = { upperX, upperZ, foreX, err };
  };

  for (let upperX = -0.3; upperX <= 1.45; upperX += 0.16) {
    for (let upperZ = -1.25; upperZ <= 1.25; upperZ += 0.16) {
      for (let foreX = 0.15; foreX <= 1.85; foreX += 0.16) consider(upperX, upperZ, foreX);
    }
  }
  for (let upperX = best.upperX - 0.18; upperX <= best.upperX + 0.18; upperX += 0.045) {
    for (let upperZ = best.upperZ - 0.18; upperZ <= best.upperZ + 0.18; upperZ += 0.045) {
      for (let foreX = best.foreX - 0.18; foreX <= best.foreX + 0.18; foreX += 0.045) {
        consider(upperX, upperZ, foreX);
      }
    }
  }
  return { upperX: best.upperX, upperZ: best.upperZ, foreX: best.foreX };
}
