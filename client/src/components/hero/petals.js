// Falling petals: a 2D canvas layer drawn over the WebGL canopy.
// `fx` is a shared mutable object: { hover, px, py, shown, active }.

const COLORS = [
  ['#c93a7c', '#ffc2de'],
  ['#d8466e', '#ffd0d9'],
  ['#7c4ad0', '#e0cbff'],
  ['#e2804a', '#ffdcb4'],
  ['#b0378f', '#ffb3e0'],
];
const BLURS = [0, 1.5, 4, 8];
const SIZE = 64;
const PAD = 20;
const SPRITE = SIZE + PAD * 2;

function makeSprites() {
  return COLORS.map(([deep, light]) =>
    BLURS.map((blur) => {
      const c = document.createElement('canvas');
      c.width = c.height = SPRITE;
      const ctx = c.getContext('2d');
      if (blur && 'filter' in ctx) ctx.filter = `blur(${blur}px)`;
      const s = SIZE;
      ctx.translate(SPRITE / 2, SPRITE / 2);
      const g = ctx.createLinearGradient(0, -0.44 * s, 0, 0.42 * s);
      g.addColorStop(0, light);
      g.addColorStop(1, deep);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -0.38 * s);
      ctx.lineTo(-0.04 * s, -0.44 * s);
      ctx.bezierCurveTo(-0.34 * s, -0.2 * s, -0.3 * s, 0.3 * s, 0, 0.42 * s);
      ctx.bezierCurveTo(0.3 * s, 0.3 * s, 0.34 * s, -0.2 * s, 0.04 * s, -0.44 * s);
      ctx.lineTo(0, -0.38 * s);
      ctx.fill();
      return c;
    }),
  );
}

export function createPetals(canvas, fx) {
  const ctx = canvas.getContext('2d');
  const sprites = makeSprites();
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  let W = 1;
  let H = 1;
  let dpr = 1;
  let petals = [];
  let raf = 0;
  let last = performance.now();
  let gust = 0;
  let layerAlpha = 0;
  let mx = 0.5;
  let my = 0.5;
  let disposed = false;

  const rand = (a, b) => a + Math.random() * (b - a);

  const spawn = (p, anywhere) => {
    const z = Math.random();
    p.z = z;
    p.size = 9 + z * z * 44;
    p.fall = 18 + z * 46 + Math.random() * 10;
    p.amp = rand(14, 44);
    p.swayRate = rand(0.5, 1.4);
    p.phase = Math.random() * 6.283;
    p.spin = rand(-0.8, 0.8);
    p.rot = Math.random() * 6.283;
    p.flipRate = rand(1.2, 3.4);
    p.flip = Math.random() * 6.283;
    p.color = (Math.random() * COLORS.length) | 0;
    p.blur = z > 0.88 ? 3 : z > 0.72 ? 2 : z < 0.12 ? 1 : 0;
    p.bx = Math.random() * W;
    p.by = anywhere ? Math.random() * H : -rand(60, 330);
    p.vx = 0;
    p.vy = 0;
    return p;
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(canvas.clientWidth, 1);
    H = Math.max(canvas.clientHeight, 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const count = Math.round(Math.min(80, Math.max(30, (W * H) / 18000)) * (reduceMotion ? 0.5 : 1));
    while (petals.length < count) petals.push(spawn({}, true));
    petals.length = count;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const frame = (now) => {
    if (disposed) return;
    raf = 0;
    if (!fx.active) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;

    gust += ((fx.hover ? 1 : 0) - gust) * Math.min(1, dt * 2.5);
    mx += (fx.px - mx) * Math.min(1, dt * 3);
    my += (fx.py - my) * Math.min(1, dt * 3);
    layerAlpha += ((fx.shown ? 1 : 0) - layerAlpha) * Math.min(1, dt * 1.2);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const cx = W / 2;
    const cy = H / 2;

    for (const p of petals) {
      p.phase += p.swayRate * dt;
      p.rot += p.spin * dt;
      p.flip += p.flipRate * dt;

      // gust pushes petals outward from the screen centre, with damping
      p.vx += ((p.bx - cx) / cx) * 260 * p.z * gust * dt;
      p.vy += ((p.by - cy) / cy) * 160 * gust * dt;
      p.vx *= 1 - Math.min(1, 1.5 * dt);
      p.vy *= 1 - Math.min(1, 1.5 * dt);
      p.bx += p.vx * dt;
      p.by += (p.fall * (1 + 0.6 * gust) + p.vy) * dt;

      const x = p.bx + Math.sin(p.phase) * p.amp - (mx - 0.5) * 60 * (0.2 + p.z);
      const y = p.by - (my - 0.5) * 34 * (0.2 + p.z);

      if (p.by > H + 60 || p.bx < -120 || p.bx > W + 120) {
        spawn(p, false);
        continue;
      }

      const flipCos = Math.abs(Math.cos(p.flip));
      const alpha = (0.6 + p.z * 0.4) * (0.55 + 0.45 * flipCos) * layerAlpha;
      if (alpha < 0.01) continue;
      const dest = p.size * (SPRITE / SIZE);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.scale(0.25 + 0.75 * flipCos, 1);
      ctx.drawImage(sprites[p.color][p.blur], -dest / 2, -dest / 2, dest, dest);
      ctx.restore();
    }

    raf = requestAnimationFrame(frame);
  };

  const start = () => {
    if (raf || disposed) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  start();

  return {
    wake: start,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
    },
  };
}
