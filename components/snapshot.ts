import type { BubblePoint } from "@/lib/scene/world";

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const char of text) {
    const next = line + char;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = char;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function downloadSnapshot(
  source: HTMLCanvasElement,
  bubbles: { A: BubblePoint; B: BubblePoint },
  lines: { A: string; B: string },
  names: { A: string; B: string },
  venue: string,
) {
  const scale = source.width / Math.max(source.clientWidth, 1);
  const out = document.createElement("canvas");
  out.width = source.width;
  out.height = source.height;
  const ctx = out.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(source, 0, 0);
  (["A", "B"] as const).forEach((slot) => {
    const text = lines[slot];
    const point = bubbles[slot];
    if (!text || !point.visible) return;
    ctx.font = `${Math.round(15 * scale)}px "Noto Sans CJK SC", "Noto Sans SC", "PingFang SC", sans-serif`;
    const maxWidth = 260 * scale;
    const rows = wrap(ctx, text, maxWidth);
    const width = Math.max(...rows.map((row) => ctx.measureText(row).width), ctx.measureText(names[slot]).width) + 28 * scale;
    const height = (rows.length + 1) * 22 * scale + 16 * scale;
    const x = point.x * scale - width / 2;
    const y = point.y * scale - height - 12 * scale;
    ctx.fillStyle = "rgba(255,250,246,0.94)";
    roundRect(ctx, x, y, width, height, 14 * scale);
    ctx.fill();
    ctx.fillStyle = "#a24b3a";
    ctx.fillText(names[slot], x + 14 * scale, y + 22 * scale);
    ctx.fillStyle = "#2c221c";
    rows.forEach((row, index) => ctx.fillText(row, x + 14 * scale, y + (46 + index * 22) * scale));
  });
  ctx.fillStyle = "rgba(28,18,14,0.55)";
  ctx.fillRect(0, out.height - 54 * scale, out.width, 54 * scale);
  ctx.fillStyle = "#fffaf6";
  ctx.font = `${Math.round(16 * scale)}px "Noto Sans CJK SC", "Noto Sans SC", sans-serif`;
  ctx.fillText(`绘约 · ${venue} · ${names.A} 与 ${names.B}`, 22 * scale, out.height - 22 * scale);
  const link = document.createElement("a");
  link.href = out.toDataURL("image/png");
  link.download = `绘约-${venue}.png`;
  link.click();
}
