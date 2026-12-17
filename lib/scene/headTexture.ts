import * as THREE from "three";
import type { Crop } from "../types";

function imageSize(image: CanvasImageSource): { width: number; height: number } {
  if ("naturalWidth" in image && image.naturalWidth) return { width: image.naturalWidth, height: image.naturalHeight };
  if ("width" in image && Number(image.width) > 0) return { width: Number(image.width), height: Number(image.height) };
  return { width: 512, height: 640 };
}

export function drawCover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  crop: Crop,
) {
  const { width, height } = imageSize(image);
  const scale = Math.max(dw / width, dh / height) * crop.zoom;
  const sw = width * scale;
  const sh = height * scale;
  const ox = dx + (dw - sw) / 2 + crop.x * dw * 0.48;
  const oy = dy + (dh - sh) / 2 + crop.y * dh * 0.48;
  ctx.drawImage(image, ox, oy, sw, sh);
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

export function sampleSkinAndHair(image: CanvasImageSource, crop: Crop): { skin: THREE.Color; hair: THREE.Color } {
  const canvas = document.createElement("canvas");
  canvas.width = 48;
  canvas.height = 64;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const skin = new THREE.Color("#e0b197");
  const hair = new THREE.Color("#3a2a24");
  if (!ctx) return { skin, hair };
  drawCover(ctx, image, 0, 0, 48, 64, crop);
  const data = ctx.getImageData(0, 0, 48, 64).data;
  const rs: number[] = [];
  const gs: number[] = [];
  const bs: number[] = [];
  const hrs: number[] = [];
  const hgs: number[] = [];
  const hbs: number[] = [];
  for (let y = 0; y < 64; y += 1) {
    for (let x = 0; x < 48; x += 1) {
      const i = (y * 48 + x) * 4;
      const r = data[i] ?? 0;
      const g = data[i + 1] ?? 0;
      const b = data[i + 2] ?? 0;
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const luma = 0.3 * r + 0.5 * g + 0.2 * b;
      if (y < 16 && luma < 190 && !(b > r + 15 && b > g)) {
        hrs.push(r);
        hgs.push(g);
        hbs.push(b);
      }
      const cheek = y > 28 && y < 46 && ((x > 8 && x < 18) || (x > 30 && x < 40));
      if (cheek && luma > 70 && luma < 240 && max - min > 12 && max - min < 150 && r + 8 > g && r > b) {
        rs.push(r);
        gs.push(g);
        bs.push(b);
      }
    }
  }
  if (rs.length > 8) skin.setRGB(median(rs) / 255, median(gs) / 255, median(bs) / 255);
  if (hrs.length > 8) {
    const color = new THREE.Color(median(hrs) / 255, median(hgs) / 255, median(hbs) / 255);
    if (color.getHSL({ h: 0, s: 0, l: 0 }).l < 0.82) hair.copy(color);
  }
  return { skin, hair };
}

export function clayPortrait(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 768;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.fillStyle = "#e7c3ae";
  ctx.fillRect(0, 0, 768, 768);
  const g = ctx.createRadialGradient(384, 340, 40, 384, 380, 280);
  g.addColorStop(0, "#f3d2c0");
  g.addColorStop(1, "#e0b197");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(384, 360, 210, 250, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#3d2a28";
  ctx.beginPath();
  ctx.ellipse(314, 340, 22, 14, 0, 0, Math.PI * 2);
  ctx.ellipse(454, 340, 22, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#a85a58";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(384, 470, 28, 0.15, Math.PI - 0.15);
  ctx.stroke();
  return canvas;
}

/** Soft radial blend of portrait onto skin fill — no harsh oval seams. */
export function buildHeadTextures(image: CanvasImageSource | null, crop: Crop): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  skin: THREE.Color;
  hair: THREE.Color;
} {
  const source = image ?? clayPortrait();
  const { skin, hair } = image ? sampleSkinAndHair(image, crop) : { skin: new THREE.Color("#e0b197"), hair: new THREE.Color("#3a2a24") };
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");

  // Base skin with subtle subsurface-ish warmth.
  const base = ctx.createRadialGradient(size * 0.5, size * 0.48, size * 0.05, size * 0.5, size * 0.5, size * 0.72);
  base.addColorStop(0, `#${skin.clone().offsetHSL(0, 0.02, 0.08).getHexString()}`);
  base.addColorStop(0.55, `#${skin.getHexString()}`);
  base.addColorStop(1, `#${skin.clone().offsetHSL(0.02, -0.04, -0.08).getHexString()}`);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  const layer = document.createElement("canvas");
  layer.width = size;
  layer.height = size;
  const lctx = layer.getContext("2d");
  if (!lctx) throw new Error("canvas");
  drawCover(lctx, source, 0, 0, size, size, crop);
  lctx.globalCompositeOperation = "destination-in";
  const mask = lctx.createRadialGradient(size * 0.5, size * 0.45, size * 0.06, size * 0.5, size * 0.48, size * 0.46);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(0.52, "rgba(0,0,0,1)");
  mask.addColorStop(0.72, "rgba(0,0,0,0.72)");
  mask.addColorStop(0.88, "rgba(0,0,0,0.28)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  lctx.fillStyle = mask;
  lctx.fillRect(0, 0, size, size);

  // Feather portrait into skin with soft-light style overlay.
  ctx.globalAlpha = 0.92;
  ctx.drawImage(layer, 0, 0);
  ctx.globalAlpha = 1;

  // Cheek warmth.
  const blush = ctx.createRadialGradient(size * 0.32, size * 0.55, 4, size * 0.32, size * 0.55, size * 0.14);
  blush.addColorStop(0, "rgba(220,110,110,0.18)");
  blush.addColorStop(1, "rgba(220,110,110,0)");
  ctx.fillStyle = blush;
  ctx.fillRect(0, 0, size, size);
  const blushR = ctx.createRadialGradient(size * 0.68, size * 0.55, 4, size * 0.68, size * 0.55, size * 0.14);
  blushR.addColorStop(0, "rgba(220,110,110,0.18)");
  blushR.addColorStop(1, "rgba(220,110,110,0)");
  ctx.fillStyle = blushR;
  ctx.fillRect(0, 0, size, size);

  // Soft side shading into neck/ears without a hard cut.
  const side = ctx.createLinearGradient(0, 0, size, 0);
  side.addColorStop(0, "rgba(70,32,24,0.22)");
  side.addColorStop(0.18, "rgba(70,32,24,0)");
  side.addColorStop(0.82, "rgba(70,32,24,0)");
  side.addColorStop(1, "rgba(70,32,24,0.22)");
  ctx.fillStyle = side;
  ctx.fillRect(0, 0, size, size);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  map.needsUpdate = true;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bctx = bumpCanvas.getContext("2d", { willReadFrequently: true });
  if (!bctx) throw new Error("canvas");
  bctx.fillStyle = "#808080";
  bctx.fillRect(0, 0, 512, 512);
  bctx.drawImage(canvas, 0, 0, 512, 512);
  const pixels = bctx.getImageData(0, 0, 512, 512);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const r = pixels.data[i] ?? 0;
    const g = pixels.data[i + 1] ?? 0;
    const b = pixels.data[i + 2] ?? 0;
    const luma = 0.3 * r + 0.59 * g + 0.11 * b;
    const height = Math.max(88, Math.min(172, 128 + (luma - 128) * 0.22));
    pixels.data[i] = height;
    pixels.data[i + 1] = height;
    pixels.data[i + 2] = height;
  }
  bctx.putImageData(pixels, 0, 0);
  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.colorSpace = THREE.NoColorSpace;
  bump.needsUpdate = true;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext("2d");
  if (!rctx) throw new Error("canvas");
  const rg = rctx.createRadialGradient(128, 118, 20, 128, 128, 140);
  rg.addColorStop(0, "#a8a8a8");
  rg.addColorStop(0.55, "#c0c0c0");
  rg.addColorStop(1, "#989898");
  rctx.fillStyle = rg;
  rctx.fillRect(0, 0, 256, 256);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.needsUpdate = true;

  return { map, bump, roughnessMap, skin, hair };
}
