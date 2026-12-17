import * as THREE from "three";

export function paintTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, width: number, height: number) => void,
  repeat = false,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  return texture;
}

export function woodTexture(base = "#8d5b38", grain = "#5c341c"): THREE.CanvasTexture {
  const texture = paintTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i += 1) {
      ctx.strokeStyle = grain;
      ctx.globalAlpha = 0.08 + (i % 4) * 0.04;
      ctx.lineWidth = 1 + (i % 3);
      const y = (i * 29) % h;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.33, y + 8, w * 0.66, y - 10, w, y + 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }, true);
  texture.repeat.set(2.4, 2.4);
  return texture;
}

export function plasterTexture(color = "#f3e4d4"): THREE.CanvasTexture {
  return paintTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 180; i += 1) {
      ctx.fillStyle = i % 2 ? "rgba(120,80,50,0.05)" : "rgba(255,255,255,0.08)";
      ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 1);
    }
  }, true);
}

export function streetGlowTexture(): THREE.CanvasTexture {
  return paintTexture(512, 320, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#ffd7ae");
    sky.addColorStop(0.55, "#f3a36a");
    sky.addColorStop(1, "#d97858");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#6a4638";
    ctx.fillRect(0, h * 0.62, w, h);
    ctx.fillStyle = "#3e2c32";
    for (let i = 0; i < 9; i += 1) {
      const bw = 28 + (i % 3) * 14;
      const bh = 50 + (i % 4) * 22;
      ctx.fillRect(18 + i * 54, h * 0.62 - bh, bw, bh);
      ctx.fillStyle = "rgba(255,214,160,0.35)";
      ctx.fillRect(24 + i * 54, h * 0.62 - bh + 10, 8, 10);
      ctx.fillStyle = "#3e2c32";
    }
  });
}

export function cityNightTexture(): THREE.CanvasTexture {
  return paintTexture(640, 360, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#14182a");
    sky.addColorStop(1, "#3a2a38");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i += 1) {
      const bw = 26 + (i % 4) * 12;
      const bh = 70 + ((i * 37) % 160);
      const x = 8 + i * 40;
      const y = h - bh - 8;
      ctx.fillStyle = "#1b2233";
      ctx.fillRect(x, y, bw, bh);
      for (let wy = y + 8; wy < h - 16; wy += 14) {
        for (let wx = x + 5; wx < x + bw - 6; wx += 10) {
          if ((wx + wy + i) % 3 === 0) continue;
          ctx.fillStyle = (wx + i) % 5 === 0 ? "rgba(180,210,255,0.85)" : "rgba(255,214,160,0.8)";
          ctx.fillRect(wx, wy, 4, 6);
        }
      }
    }
  });
}

export function grassTexture(): THREE.CanvasTexture {
  const texture = paintTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = "#6f8f4a";
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i += 1) {
      ctx.strokeStyle = i % 2 ? "rgba(40,70,28,0.35)" : "rgba(210,200,110,0.25)";
      ctx.beginPath();
      const x = Math.random() * w;
      const y = Math.random() * h;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 1, y - 5);
      ctx.stroke();
    }
  }, true);
  texture.repeat.set(6, 6);
  return texture;
}

export function clothTexture(color = "#f4eadf"): THREE.CanvasTexture {
  return paintTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(120,80,60,0.15)";
    for (let y = 8; y < h; y += 8) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y + 2);
      ctx.stroke();
    }
  }, true);
}

export function radialShadowTexture(): THREE.CanvasTexture {
  const texture = paintTexture(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0, "rgba(0,0,0,0.45)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}
