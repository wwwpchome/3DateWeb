import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { anchorForward, makeLookAnchor, yawForForward } from "./anchors.ts";

test("anchor -Z and the character face the same target", () => {
  const anchor = makeLookAnchor("seat_A", new THREE.Vector3(-1, 0.5, 0.2), new THREE.Vector3(0.2, 0.5, 1));
  const forward = anchorForward(anchor, new THREE.Vector3());
  const expected = new THREE.Vector3(1.2, 0, 0.8).normalize();
  assert.ok(forward.distanceTo(expected) < 0.02);

  const body = new THREE.Object3D();
  body.rotation.y = yawForForward(forward);
  const face = new THREE.Vector3(0, 0, 1).applyQuaternion(body.quaternion);
  assert.ok(face.distanceTo(forward) < 0.02);
});
