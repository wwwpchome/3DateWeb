import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { legAnklePosition, solveArm, solveSitLeg } from "./ik.ts";

test("a seated leg reaches the floor target and stays level", () => {
  const thigh = 0.4;
  const shin = 0.39;
  const forward = 0.26;
  const drop = 0.44;
  const angles = solveSitLeg(thigh, shin, forward, drop);
  const ankle = legAnklePosition(thigh, shin, angles);
  assert.ok(ankle.distanceTo(new THREE.Vector3(0, -drop, forward)) < 0.035, ankle.toArray().join(","));

  const hip = new THREE.Group();
  const thighPivot = new THREE.Group();
  thighPivot.rotation.x = angles.thighX;
  const knee = new THREE.Group();
  knee.position.y = -thigh;
  const shinPivot = new THREE.Group();
  shinPivot.rotation.x = angles.shinX;
  const foot = new THREE.Group();
  foot.position.y = -shin;
  foot.rotation.x = angles.footX;
  hip.add(thighPivot);
  thighPivot.add(knee);
  knee.add(shinPivot);
  shinPivot.add(foot);
  hip.updateMatrixWorld(true);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(foot.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(up.y > 0.96, String(up.y));
});

test("an arm can rest near a table point", () => {
  const target = new THREE.Vector3(0.04, -0.22, 0.2);
  const angles = solveArm(0.24, 0.22, target);
  const shoulder = new THREE.Group();
  const upper = new THREE.Group();
  upper.rotation.set(angles.upperX, 0, angles.upperZ);
  const elbow = new THREE.Group();
  elbow.position.y = -0.24;
  const fore = new THREE.Group();
  fore.rotation.x = angles.foreX;
  const wrist = new THREE.Group();
  wrist.position.y = -0.22;
  shoulder.add(upper);
  upper.add(elbow);
  elbow.add(fore);
  fore.add(wrist);
  shoulder.updateMatrixWorld(true);
  const pos = wrist.getWorldPosition(new THREE.Vector3());
  assert.ok(pos.distanceTo(target) < 0.045, pos.toArray().join(","));
});
