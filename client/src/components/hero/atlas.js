// Procedural sprite atlas for the wisteria canopy: hanging clusters drawn with 2D canvas.
// Grid of COLS x ROWS cells; every sprite hangs straight down (stem at the top of the cell).
//
// Rows: 0 grapes + pink sprays | 1 pink/rose sprays | 2 lilac wisteria | 3 pink + violet
//       4 mixed sprays | 5 leaves (+ one sparkle cell) | 6 pink + lilac (ground layer)

export const CELL = 128;
export const COLS = 8;
export const ROWS = 7;

const mulberry32 = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const PINKS = [
  ['#FFC2DE', '#D8466E'],
  ['#FFC2DE', '#FF7FB0'],
  ['#FF7FB0', '#D8466E'],
];
const LILACS = [
  ['#DCC8FF', '#9C7BE0'],
  ['#C9AEFF', '#8A66D8'],
  ['#E6D6FF', '#A586E8'],
];
const VIOLETS = [
  ['#B79CF0', '#6E4FC8'],
  ['#A98BEA', '#5C3FB5'],
];
const PEACH = ['#FFD8A8', '#F0A060'];
const WHITE = ['#FFFFFF', '#FFD9EC'];
const LEAVES = ['#9a3560', '#8d5033', '#6a3a80'];

function ball(ctx, x, y, r, [c0, c1]) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, c0);
  g.addColorStop(1, c1);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function stem(ctx, x0, y0, x1, y1, w = 2) {
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

// Long hanging raceme: wide at the top, tapering to a tip.
function raceme(ctx, rnd, pal, scale = 1) {
  ctx.save();
  ctx.translate(64, 0);
  ctx.scale(scale, scale);
  ctx.translate(-64, 0);
  stem(ctx, 64, 4, 64, 22, 2.4);
  const rows = 30;
  const length = 92 + rnd() * 12;
  for (let i = 0; i < rows; i++) {
    const t = i / rows;
    const y = 18 + t * length;
    const halfW = 28 * Math.pow(1 - t, 0.8) + 3;
    for (let k = 0; k < 3; k++) {
      const x = 64 + (rnd() * 2 - 1) * halfW;
      const r = 4.6 * (1 - t * 0.45) + rnd() * 1.4;
      ball(ctx, x, y + rnd() * 4, r, rnd() < 0.25 ? [pal[0], pal[0]] : pal);
    }
  }
  ctx.restore();
}

function blossom(ctx, x, y, r, [light, deep], rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  for (let k = 0; k < 5; k++) {
    ctx.save();
    ctx.rotate((k * Math.PI * 2) / 5);
    const g = ctx.createRadialGradient(0, -r * 0.3, 0, 0, -r * 0.55, r * 0.7);
    g.addColorStop(0, light);
    g.addColorStop(1, deep);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.55, r * 0.42, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#FFE9A8';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Drooping branch with blossoms strung along it.
function spray(ctx, rnd, pal, scale = 1) {
  ctx.save();
  ctx.translate(64, 0);
  ctx.scale(scale, scale);
  ctx.translate(-64, 0);
  const bend = (rnd() * 2 - 1) * 26;
  ctx.strokeStyle = '#8a5a3a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(64, 4);
  ctx.quadraticCurveTo(64 + bend, 50, 64 + bend * 0.5, 100);
  ctx.stroke();
  for (let i = 0; i < 7; i++) {
    const t = 0.1 + (i / 7) * 0.85;
    const x = 64 + bend * (2 * t * (1 - t) * 1.0 + t * t * 0.5) + (rnd() * 2 - 1) * 9;
    const y = 4 + t * 98;
    blossom(ctx, x, y, 11 - t * 3.5 + rnd() * 3, pal[(rnd() * pal.length) | 0], rnd() * 6.28);
  }
  for (let i = 0; i < 5; i++) {
    ball(ctx, 64 + (rnd() * 2 - 1) * 24, 20 + rnd() * 90, 2.6, pal[0]);
  }
  ctx.restore();
}

function grapes(ctx, rnd, scale = 1) {
  ctx.save();
  ctx.translate(64, 0);
  ctx.scale(scale, scale);
  ctx.translate(-64, 0);
  stem(ctx, 64, 4, 64, 26, 3);
  for (let j = 0; j < 8; j++) {
    const n = Math.max(1, Math.round(5 - j * 0.62));
    const y = 32 + j * 12.5;
    for (let i = 0; i < n; i++) {
      const x = 64 + (i - (n - 1) / 2) * 15 + (rnd() * 2 - 1) * 1.5;
      ball(ctx, x, y + (rnd() * 2 - 1) * 1.5, 7.6, PEACH);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.arc(x - 2.4, y - 2.6, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function leaf(ctx, x, y, len, wid, ang, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  const g = ctx.createLinearGradient(0, 0, 0, len);
  g.addColorStop(0, color);
  g.addColorStop(1, '#2a1230');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(wid, len * 0.25, wid * 0.8, len * 0.75, 0, len);
  ctx.bezierCurveTo(-wid * 0.8, len * 0.75, -wid, len * 0.25, 0, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,150,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(0, len * 0.92);
  ctx.stroke();
  ctx.restore();
}

function leaves(ctx, rnd) {
  stem(ctx, 64, 4, 64, 24, 2.4);
  const n = 4 + ((rnd() * 3) | 0);
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const t = i / n;
    leaf(
      ctx,
      64 + side * (3 + rnd() * 6),
      14 + t * 40,
      42 + rnd() * 30,
      12 + rnd() * 8,
      side * (0.35 + rnd() * 0.75),
      LEAVES[(rnd() * LEAVES.length) | 0],
    );
  }
}

function sparkle(ctx) {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 56);
  g.addColorStop(0, 'rgba(255,236,210,0.9)');
  g.addColorStop(0.1, 'rgba(255,196,140,0.7)');
  g.addColorStop(0.35, 'rgba(255,196,140,0.16)');
  g.addColorStop(1, 'rgba(255,196,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CELL, CELL);
}

function drawCell(ctx, row, col, rnd) {
  const even = col % 2 === 0;
  switch (row) {
    case 0:
      return even ? grapes(ctx, rnd, 0.95) : spray(ctx, rnd, PINKS);
    case 1:
      return spray(ctx, rnd, PINKS);
    case 2:
      return raceme(ctx, rnd, LILACS[col % LILACS.length]);
    case 3:
      return even ? spray(ctx, rnd, PINKS) : raceme(ctx, rnd, VIOLETS[col % VIOLETS.length]);
    case 4: {
      raceme(ctx, rnd, LILACS[col % LILACS.length], 0.8);
      ctx.save();
      ctx.translate(-14 + rnd() * 6, 8);
      ctx.scale(0.6, 0.6);
      if (even) spray(ctx, rnd, [WHITE]);
      else grapes(ctx, rnd, 0.9);
      ctx.restore();
      return undefined;
    }
    case 5:
      return col === COLS - 1 ? sparkle(ctx) : leaves(ctx, rnd);
    default:
      return even ? spray(ctx, rnd, PINKS) : raceme(ctx, rnd, LILACS[col % LILACS.length], 0.85);
  }
}

export function buildAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * COLS;
  canvas.height = CELL * ROWS;
  const ctx = canvas.getContext('2d');
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(col * CELL, row * CELL, CELL, CELL);
      ctx.clip();
      ctx.translate(col * CELL, row * CELL);
      drawCell(ctx, row, col, mulberry32(row * 131 + col * 17 + 7));
      ctx.restore();
    }
  }
  return canvas;
}
