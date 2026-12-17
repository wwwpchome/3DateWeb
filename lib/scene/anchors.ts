import * as THREE from "three";

const _quat = new THREE.Quaternion();
const _forward = new THREE.Vector3();

/** Empty / camera anchor. Local -Z points at the subject, matching a Blender camera. */
export function makeLookAnchor(name: string, position: THREE.Vector3, target: THREE.Vector3): THREE.Object3D {
  const anchor = new THREE.Object3D();
  anchor.name = name;
  anchor.position.copy(position);
  const cam = new THREE.PerspectiveCamera();
  cam.position.copy(position);
  cam.up.set(0, 1, 0);
  cam.lookAt(target);
  anchor.quaternion.copy(cam.quaternion);
  return anchor;
}

export function anchorForward(anchor: THREE.Object3D, out = _forward): THREE.Vector3 {
  anchor.updateWorldMatrix(true, false);
  anchor.getWorldQuaternion(_quat);
  return out.set(0, 0, -1).applyQuaternion(_quat).normalize();
}

/** Yaw that points a character's local +Z along `forward`. */
export function yawForForward(forward: THREE.Vector3): number {
  return Math.atan2(forward.x, forward.z);
}

export function findNamed(root: THREE.Object3D, name: string): THREE.Object3D | null {
  const want = name.toLowerCase();
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (!found && obj.name.toLowerCase() === want) found = obj;
  });
  return found;
}

export function cameraPoseFromAnchor(anchor: THREE.Object3D, distance = 2.15): { position: THREE.Vector3; target: THREE.Vector3 } {
  const position = new THREE.Vector3();
  anchor.getWorldPosition(position);
  const forward = anchorForward(anchor, new THREE.Vector3());
  const target = position.clone().add(forward.multiplyScalar(distance));
  return { position, target };
}
