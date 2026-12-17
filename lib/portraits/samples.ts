export type SampleKind = "A" | "B";

type PortraitSpec = {
  skin: string;
  shadow: string;
  blush: string;
  hair: string;
  hairHi: string;
  eye: string;
  lip: string;
  shirt: string;
  bg0: string;
  bg1: string;
  jaw: number;
  smile: number;
  longHair: boolean;
  brow: number;
};

const A: PortraitSpec = {
  skin: "#f3c7b2",
  shadow: "#e3a88f",
  blush: "rgba(214,112,112,0.35)",
  hair: "#3a241c",
  hairHi: "#6a4634",
  eye: "#4a3428",
  lip: "#c45d66",
  shirt: "#c65b4a",
  bg0: "#f7ebe3",
  bg1: "#e7cbb8",
  jaw: 18,
  smile: 0.35,
  longHair: true,
  brow: -0.08,
};

const B: PortraitSpec = {
  skin: "#e8b48e",
  shadow: "#d09270",
  blush: "rgba(196,102,86,0.28)",
  hair: "#1c1c1c",
  hairHi: "#3c3c3c",
  eye: "#24302e",
  lip: "#b85a52",
  shirt: "#2c4c72",
  bg0: "#efe6dc",
  bg1: "#d9c4b0",
  jaw: 8,
  smile: 0.42,
  longHair: false,
  brow: 0.04,
};

function face(ctx: CanvasRenderingContext2D, spec: PortraitSpec, cx: number, cy: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - 250);
  ctx.bezierCurveTo(cx + 190, cy - 230, cx + 210, cy - 40, cx + 150, cy + 90);
  ctx.bezierCurveTo(cx + 110, cy + 210, cx + spec.jaw, cy + 250, cx, cy + 246);
  ctx.bezierCurveTo(cx - spec.jaw, cy + 250, cx - 110, cy + 210, cx - 150, cy + 90);
  ctx.bezierCurveTo(cx - 210, cy - 40, cx - 190, cy - 230, cx, cy - 250);
  ctx.closePath();
}

function eye(ctx: CanvasRenderingContext2D, x: number, y: number, iris: string, flip = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#fffdfb";
  ctx.beginPath();
  ctx.ellipse(0, 0, 36, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(flip * 2, 2, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#140e0c";
  ctx.beginPath();
  ctx.arc(flip * 2, 2, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.arc(-6, -4, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(70,36,28,0.65)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, -1, 36, 22, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.restore();
}

export function drawSamplePortrait(kind: SampleKind): HTMLCanvasElement {
  const spec = kind === "A" ? A : B;
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 1100;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const bg = ctx.createLinearGradient(0, 0, 0, 1100);
  bg.addColorStop(0, spec.bg0);
  bg.addColorStop(1, spec.bg1);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 900, 1100);

  ctx.fillStyle = spec.shirt;
  ctx.beginPath();
  ctx.moveTo(180, 1100);
  ctx.quadraticCurveTo(250, 820, 450, 790);
  ctx.quadraticCurveTo(650, 820, 720, 1100);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fillRect(430, 820, 40, 280);

  ctx.fillStyle = spec.skin;
  ctx.fillRect(400, 760, 100, 120);

  if (spec.longHair) {
    ctx.fillStyle = spec.hair;
    ctx.beginPath();
    ctx.moveTo(250, 430);
    ctx.quadraticCurveTo(180, 700, 230, 1040);
    ctx.lineTo(360, 1040);
    ctx.quadraticCurveTo(300, 700, 340, 500);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(650, 430);
    ctx.quadraticCurveTo(740, 700, 680, 1040);
    ctx.lineTo(540, 1040);
    ctx.quadraticCurveTo(610, 700, 560, 500);
    ctx.fill();
  } else {
    ctx.fillStyle = spec.hair;
    ctx.beginPath();
    ctx.ellipse(450, 430, 250, 210, 0, Math.PI, 0);
    ctx.fill();
  }

  ctx.fillStyle = spec.skin;
  ctx.beginPath();
  ctx.ellipse(310, 560, 28, 42, -0.2, 0, Math.PI * 2);
  ctx.ellipse(590, 560, 28, 42, 0.2, 0, Math.PI * 2);
  ctx.fill();

  face(ctx, spec, 450, 520);
  const skin = ctx.createLinearGradient(280, 280, 640, 820);
  skin.addColorStop(0, "#fff1e8");
  skin.addColorStop(0.45, spec.skin);
  skin.addColorStop(1, spec.shadow);
  ctx.fillStyle = skin;
  face(ctx, spec, 450, 520);
  ctx.fill();

  ctx.fillStyle = spec.blush;
  ctx.beginPath();
  ctx.ellipse(330, 620, 46, 26, 0, 0, Math.PI * 2);
  ctx.ellipse(570, 620, 46, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = spec.hair;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(330, 430);
  ctx.quadraticCurveTo(360, 400 + spec.brow * 40, 400, 428);
  ctx.moveTo(500, 428);
  ctx.quadraticCurveTo(540, 400 - spec.brow * 40, 575, 432);
  ctx.stroke();

  eye(ctx, 360, 500, spec.eye, 1);
  eye(ctx, 540, 500, spec.eye, -1);

  ctx.strokeStyle = "rgba(120,70,55,0.45)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(450, 500);
  ctx.quadraticCurveTo(438, 560, 450, 590);
  ctx.moveTo(430, 600);
  ctx.quadraticCurveTo(450, 608, 472, 598);
  ctx.stroke();

  ctx.fillStyle = spec.lip;
  ctx.beginPath();
  ctx.moveTo(400, 660);
  ctx.quadraticCurveTo(450, 640, 500, 660);
  ctx.quadraticCurveTo(450, 690 + spec.smile * 20, 400, 660);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  ctx.beginPath();
  ctx.ellipse(450, 658, 28, 6, 0, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = spec.hair;
  if (spec.longHair) {
    ctx.beginPath();
    ctx.moveTo(250, 470);
    ctx.quadraticCurveTo(300, 300, 450, 280);
    ctx.quadraticCurveTo(620, 300, 660, 470);
    ctx.quadraticCurveTo(560, 390, 450, 400);
    ctx.quadraticCurveTo(340, 390, 250, 470);
    ctx.fill();
    ctx.fillStyle = spec.hairHi;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(390, 300);
    ctx.quadraticCurveTo(430, 340, 410, 430);
    ctx.quadraticCurveTo(450, 340, 470, 300);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = spec.hair;
    ctx.beginPath();
    ctx.moveTo(300, 430);
    ctx.quadraticCurveTo(380, 470, 450, 450);
    ctx.quadraticCurveTo(520, 470, 610, 430);
    ctx.quadraticCurveTo(500, 500, 450, 490);
    ctx.quadraticCurveTo(390, 500, 300, 430);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(450, 340, 220, 120, 0, Math.PI, 0, true);
    ctx.bezierCurveTo(250, 400, 330, 445, 370, 430);
    ctx.quadraticCurveTo(450, 400, 530, 430);
    ctx.bezierCurveTo(570, 445, 650, 400, 660, 340);
    ctx.fill();
    ctx.fillStyle = spec.hairHi;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(470, 320, 18, 70);
    ctx.globalAlpha = 1;
  }

  return canvas;
}
