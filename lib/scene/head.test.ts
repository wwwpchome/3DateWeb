import assert from "node:assert/strict";
import test from "node:test";
import { createSculptedHeadGeometry } from "./head.ts";

test("the sculpted head has a face, a neck base, and stable uvs", () => {
  const geo = createSculptedHeadGeometry();
  const pos = geo.getAttribute("position");
  const uv = geo.getAttribute("uv");
  assert.ok(pos.count > 1000);
  geo.computeBoundingBox();
  const box = geo.boundingBox!;
  const height = box.max.y - box.min.y;
  assert.ok(height > 0.18 && height < 0.42);
  assert.ok(box.min.y < 0.03);

  let maxZ = -Infinity;
  let sideZ = -Infinity;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = uv.getX(i);
    const v = uv.getY(i);
    assert.ok(u >= -0.01 && u <= 1.01);
    assert.ok(v >= -0.01 && v <= 1.01);
    if (Math.abs(x) < 0.02 && y > 0.08 && y < 0.2) maxZ = Math.max(maxZ, z);
    if (Math.abs(x) > 0.07 && Math.abs(y - 0.12) < 0.04) sideZ = Math.max(sideZ, z);
  }
  assert.ok(maxZ > sideZ + 0.008, `nose ${maxZ} side ${sideZ}`);
});
