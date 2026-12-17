import * as THREE from "three";

export type PbrSet = {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
};

export function paintTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
  repeat = false,
  colorSpace: typeof THREE.SRGBColorSpace | typeof THREE.NoColorSpace = THREE.SRGBColorSpace,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = colorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  return texture;
}

function heightToNormal(heightCanvas: HTMLCanvasElement, strength = 2.4): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext("2d", { willReadFrequently: true });
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const dst = out.getContext("2d");
  if (!src || !dst) throw new Error("canvas");
  const data = src.getImageData(0, 0, w, h).data;
  const normal = dst.createImageData(w, h);
  const at = (x: number, y: number) => {
    const xx = ((x % w) + w) % w;
    const yy = ((y % h) + h) % h;
    return data[(yy * w + xx) * 4] ?? 128;
  };
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) / 255;
      const dy = (at(x, y + 1) - at(x, y - 1)) / 255;
      const nx = THREE.MathUtils.clamp(-dx * strength, -1, 1);
      const ny = THREE.MathUtils.clamp(-dy * strength, -1, 1);
      const nz = Math.sqrt(Math.max(0.001, 1 - nx * nx - ny * ny));
      const i = (y * w + x) * 4;
      normal.data[i] = Math.floor((nx * 0.5 + 0.5) * 255);
      normal.data[i + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      normal.data[i + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      normal.data[i + 3] = 255;
    }
  }
  dst.putImageData(normal, 0, 0);
  const texture = new THREE.CanvasTexture(out);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

export function woodPbr(base = "#8d5b38", grain = "#5c341c"): PbrSet {
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = 512;
  albedoCanvas.height = 512;
  const ctx = albedoCanvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 48; i += 1) {
    ctx.strokeStyle = grain;
    ctx.globalAlpha = 0.07 + (i % 5) * 0.035;
    ctx.lineWidth = 1 + (i % 4);
    const y = (i * 23) % 512;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + 10, 340, y - 14, 512, y + 3);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.06;
  ctx.fillStyle = "#fff8f0";
  ctx.fillRect(0, 0, 512, 512);
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.4, 2.4);
  map.anisotropy = 8;

  const rough = paintTexture(256, 256, (r, w, h) => {
    r.fillStyle = "#9a9a9a";
    r.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i += 1) {
      r.fillStyle = i % 2 ? "#b0b0b0" : "#888";
      r.globalAlpha = 0.35;
      r.fillRect(0, (i * 17) % h, w, 2);
    }
    r.globalAlpha = 1;
  }, true, THREE.NoColorSpace);
  rough.repeat.set(2.4, 2.4);

  const height = document.createElement("canvas");
  height.width = 256;
  height.height = 256;
  const hctx = height.getContext("2d");
  if (hctx) {
    hctx.fillStyle = "#808080";
    hctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 36; i += 1) {
      hctx.strokeStyle = i % 2 ? "#9a9a9a" : "#6e6e6e";
      hctx.lineWidth = 2;
      const y = (i * 19) % 256;
      hctx.beginPath();
      hctx.moveTo(0, y);
      hctx.bezierCurveTo(80, y + 6, 160, y - 8, 256, y);
      hctx.stroke();
    }
  }
  const normalMap = heightToNormal(height, 1.8);
  normalMap.repeat.set(2.4, 2.4);
  return { map, roughnessMap: rough, normalMap };
}

export function woodTexture(base = "#8d5b38", grain = "#5c341c"): THREE.CanvasTexture {
  return woodPbr(base, grain).map;
}

export function plasterPbr(color = "#f3e4d4"): PbrSet {
  const map = paintTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i += 1) {
      ctx.fillStyle = i % 2 ? "rgba(120,80,50,0.05)" : "rgba(255,255,255,0.07)";
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1);
    }
  }, true);
  const roughnessMap = paintTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#c8c8c8";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i += 1) {
      ctx.fillStyle = "rgba(90,90,90,0.2)";
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, true, THREE.NoColorSpace);
  const height = document.createElement("canvas");
  height.width = 256;
  height.height = 256;
  const hctx = height.getContext("2d");
  if (hctx) {
    hctx.fillStyle = "#808080";
    hctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 300; i += 1) {
      hctx.fillStyle = Math.random() > 0.5 ? "#8a8a8a" : "#747474";
      hctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
  }
  return { map, roughnessMap, normalMap: heightToNormal(height, 0.9) };
}

export function plasterTexture(color = "#f3e4d4"): THREE.CanvasTexture {
  return plasterPbr(color).map;
}

export function clothPbr(color = "#f4eadf"): PbrSet {
  const map = paintTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(120,80,60,0.12)";
    for (let y = 4; y < h; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y + 1);
      ctx.stroke();
    }
    for (let x = 4; x < w; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 1, h);
      ctx.stroke();
    }
  }, true);
  const roughnessMap = paintTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#b4b4b4";
    ctx.fillRect(0, 0, w, h);
  }, true, THREE.NoColorSpace);
  const height = document.createElement("canvas");
  height.width = 128;
  height.height = 128;
  const hctx = height.getContext("2d");
  if (hctx) {
    hctx.fillStyle = "#808080";
    hctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 6) {
      hctx.fillStyle = "#8c8c8c";
      hctx.fillRect(0, y, 128, 1);
    }
  }
  return { map, roughnessMap, normalMap: heightToNormal(height, 1.2) };
}

export function clothTexture(color = "#f4eadf"): THREE.CanvasTexture {
  return clothPbr(color).map;
}

export function fabricOutfitPbr(color: string): PbrSet {
  const base = new THREE.Color(color);
  return clothPbr(`#${base.getHexString()}`);
}

export function streetGlowTexture(): THREE.CanvasTexture {
  return paintTexture(768, 448, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#ffd7ae");
    sky.addColorStop(0.45, "#f3a36a");
    sky.addColorStop(0.75, "#d97858");
    sky.addColorStop(1, "#8a4a3a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    // Soft sun bloom.
    const sun = ctx.createRadialGradient(w * 0.72, h * 0.38, 8, w * 0.72, h * 0.38, 120);
    sun.addColorStop(0, "rgba(255,236,190,0.95)");
    sun.addColorStop(1, "rgba(255,180,100,0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#4a3030";
    ctx.fillRect(0, h * 0.62, w, h);
    for (let i = 0; i < 12; i += 1) {
      const bw = 24 + (i % 4) * 16;
      const bh = 48 + (i % 5) * 26;
      const x = 12 + i * 62;
      ctx.fillStyle = i % 3 === 0 ? "#3a2a2e" : "#2c2228";
      ctx.fillRect(x, h * 0.62 - bh, bw, bh);
      for (let wy = 8; wy < bh - 10; wy += 14) {
        ctx.fillStyle = "rgba(255,214,160,0.45)";
        ctx.fillRect(x + 6, h * 0.62 - bh + wy, 5, 7);
      }
    }
  });
}

export function cityNightTexture(): THREE.CanvasTexture {
  return paintTexture(960, 540, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#0c1020");
    sky.addColorStop(0.55, "#1a1528");
    sky.addColorStop(1, "#3a2a38");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i += 1) {
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fillRect(Math.random() * w, Math.random() * h * 0.5, 1, 1);
    }
    for (let i = 0; i < 22; i += 1) {
      const bw = 22 + (i % 5) * 14;
      const bh = 70 + ((i * 41) % 200);
      const x = 6 + i * 44;
      const y = h - bh - 6;
      ctx.fillStyle = "#141a2a";
      ctx.fillRect(x, y, bw, bh);
      for (let wy = y + 8; wy < h - 14; wy += 12) {
        for (let wx = x + 4; wx < x + bw - 5; wx += 9) {
          if ((wx + wy + i) % 4 === 0) continue;
          const warm = (wx + i) % 5 === 0;
          ctx.fillStyle = warm ? "rgba(255,210,150,0.9)" : "rgba(160,200,255,0.75)";
          ctx.fillRect(wx, wy, 4, 6);
        }
      }
    }
    // Bokeh orbs.
    for (let i = 0; i < 18; i += 1) {
      const x = Math.random() * w;
      const y = h * 0.55 + Math.random() * h * 0.35;
      const r = 4 + Math.random() * 10;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, "rgba(255,200,140,0.55)");
      g.addColorStop(1, "rgba(255,200,140,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function grassPbr(): PbrSet {
  const map = paintTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = "#6f8f4a";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i += 1) {
      ctx.strokeStyle = i % 2 ? "rgba(40,70,28,0.4)" : "rgba(210,200,110,0.28)";
      ctx.beginPath();
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 2, y - 4 - Math.random() * 6);
      ctx.stroke();
    }
  }, true);
  map.repeat.set(8, 8);
  const roughnessMap = paintTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#d0d0d0";
    ctx.fillRect(0, 0, w, h);
  }, true, THREE.NoColorSpace);
  roughnessMap.repeat.set(8, 8);
  const height = document.createElement("canvas");
  height.width = 256;
  height.height = 256;
  const hctx = height.getContext("2d");
  if (hctx) {
    hctx.fillStyle = "#808080";
    hctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 400; i += 1) {
      hctx.strokeStyle = "#949494";
      hctx.beginPath();
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      hctx.moveTo(x, y);
      hctx.lineTo(x, y - 5);
      hctx.stroke();
    }
  }
  const normalMap = heightToNormal(height, 1.6);
  normalMap.repeat.set(8, 8);
  return { map, roughnessMap, normalMap };
}

export function grassTexture(): THREE.CanvasTexture {
  return grassPbr().map;
}

export function stonePbr(color = "#8a8580"): PbrSet {
  const map = paintTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 280; i += 1) {
      ctx.fillStyle = i % 2 ? "rgba(40,40,40,0.08)" : "rgba(255,255,255,0.06)";
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 4 + Math.random() * 18, 3 + Math.random() * 12, Math.random(), 0, Math.PI * 2);
      ctx.fill();
    }
  }, true);
  const roughnessMap = paintTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#a0a0a0";
    ctx.fillRect(0, 0, w, h);
  }, true, THREE.NoColorSpace);
  const height = document.createElement("canvas");
  height.width = 256;
  height.height = 256;
  const hctx = height.getContext("2d");
  if (hctx) {
    hctx.fillStyle = "#808080";
    hctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 120; i += 1) {
      hctx.fillStyle = Math.random() > 0.5 ? "#8e8e8e" : "#707070";
      hctx.beginPath();
      hctx.ellipse(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 20, 4 + Math.random() * 14, 0, 0, Math.PI * 2);
      hctx.fill();
    }
  }
  return { map, roughnessMap, normalMap: heightToNormal(height, 2.2) };
}

export function radialShadowTexture(): THREE.CanvasTexture {
  const texture = paintTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0, "rgba(0,0,0,0.5)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }, false, THREE.NoColorSpace);
  return texture;
}

export function applyPbr(material: THREE.MeshStandardMaterial, pbr: PbrSet, normalScale = 0.45) {
  material.map = pbr.map;
  material.roughnessMap = pbr.roughnessMap;
  material.normalMap = pbr.normalMap;
  material.normalScale = new THREE.Vector2(normalScale, normalScale);
  material.needsUpdate = true;
}
