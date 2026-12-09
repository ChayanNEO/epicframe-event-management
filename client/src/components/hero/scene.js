import * as THREE from 'three';
import { buildAtlas, COLS, ROWS } from './atlas.js';

const FOV = 50;
const DEPTH = 80;

const VERT = /* glsl */ `
  uniform float uTravel, uTime, uDisperse, uScale, uPx, uAspect, uTanHalf, uIntro;
  uniform vec2 uMouse, uCamOff;
  attribute vec2 aCell;
  attribute vec4 aInfo;   // seed, world size, isLeaf, mirror (+1/-1)
  attribute vec3 aDisp;
  attribute vec3 aColor;
  varying vec2 vCell;
  varying vec4 vInfo;
  varying vec3 vColor;
  varying float vFog, vHover, vWorldY;

  void main() {
    float seed = aInfo.x;
    float d = mod(position.z - uTravel, ${DEPTH.toFixed(1)});
    vec3 p = position;
    p.x += sin(uTime * 0.4 + seed * 6.2831) * 0.18;
    p.y += cos(uTime * 0.33 + seed * 9.0) * 0.1;
    vec3 vp = vec3(p.xy - uCamOff, -d);
    vWorldY = p.y;

    float s = uDisperse * uDisperse * (3.0 - 2.0 * uDisperse);

    // dispersal target: a wide field of floating lights
    float zt = -(18.0 + aDisp.z * 55.0);
    float ht = -zt * uTanHalf;
    vec3 target = vec3(
      (aDisp.x * 2.0 - 1.0) * ht * uAspect * 1.15 + sin(uTime * 0.5 + seed * 20.0) * 0.6,
      (aDisp.y * 2.0 - 1.0) * ht * 1.15 + cos(uTime * 0.45 + seed * 17.0) * 0.6,
      zt);
    vp = mix(vp, target, s);

    float depth = max(-vp.z, 1.0);
    float grow = 1.0 - smoothstep(18.0, 58.0, d);
    float intro = smoothstep(0.0, 1.0, clamp(uIntro * 1.5 - (d / ${DEPTH.toFixed(1)}) * 0.7, 0.0, 1.0));
    float spriteSize = aInfo.y * mix(0.4, 1.0, grow) * uScale / depth * intro;
    float orbSize = (9.0 + seed * 30.0) * uPx;
    float size = mix(spriteSize, orbSize, smoothstep(0.1, 0.7, uDisperse));

    vFog = smoothstep(7.0, 18.0, depth) * (1.0 - smoothstep(${(DEPTH * 0.2).toFixed(1)}, ${(DEPTH * 0.78).toFixed(1)}, depth));

    gl_Position = projectionMatrix * vec4(vp, 1.0);

    // cursor push + glow, done in screen space so it always sits under the pointer
    vec2 ndc = gl_Position.xy / gl_Position.w;
    vec2 dl = ndc - uMouse;
    dl.x *= uAspect;
    float inf = (1.0 - smoothstep(0.0, 0.4, length(dl))) * (1.0 - s);
    vec2 push = normalize(dl + vec2(1e-5)) * inf * 0.11;
    push.x /= uAspect;
    ndc += push;
    gl_Position.xy = ndc * gl_Position.w;
    vHover = inf;

    vCell = aCell;
    vInfo = aInfo;
    vColor = aColor;
    gl_PointSize = clamp(size * (1.0 + inf * 0.2), 1.0, 230.0);
  }
`;

const FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uAtlas;
  uniform float uDisperse, uTime, uBright;
  varying vec2 vCell;
  varying vec4 vInfo;
  varying vec3 vColor;
  varying float vFog, vHover, vWorldY;

  void main() {
    float seed = vInfo.x;
    float leaf = vInfo.z;
    vec2 q = gl_PointCoord - 0.5;

    // dispersal orb
    float r = length(q) * 2.0;
    float orb = exp(-r * r * 5.5) * (1.0 - smoothstep(0.85, 1.0, r));
    float sOrb = smoothstep(0.25, 0.8, uDisperse);

    // sprite: flowers only sway, leaves/ground sprites also take a random angle
    float ang = leaf * (fract(seed * 17.3) - 0.5) * 3.2 + sin(seed * 6.2831 + uTime * (0.4 + seed)) * 0.12;
    float cs = cos(ang), sn = sin(ang);
    q = mat2(cs, -sn, sn, cs) * q;
    q.x *= vInfo.w;
    vec2 uv = clamp(q + 0.5, 0.004, 0.996);
    vec2 auv = vec2((vCell.x + uv.x) / ${COLS.toFixed(1)}, 1.0 - (vCell.y + uv.y) / ${ROWS.toFixed(1)});
    vec4 spr = texture2D(uAtlas, auv);
    float inside = step(0.0, q.x + 0.5) * step(q.x + 0.5, 1.0) * step(0.0, q.y + 0.5) * step(q.y + 0.5, 1.0);

    vec3 sprCol = spr.rgb;
    sprCol *= mix(vec3(1.0), vec3(0.92, 0.78, 0.98) * 1.5, clamp(vWorldY, 0.0, 2.0) * 0.5 * leaf);
    sprCol *= 1.0 + (1.0 - leaf) * vHover * 0.6;
    float sa = spr.a * inside * (1.0 - sOrb) * (1.0 - leaf * sOrb);
    float oa = orb * 0.85 * sOrb * (1.0 - leaf);

    float a = clamp(sa + oa, 0.0, 1.0) * vFog * uBright;
    vec3 rgb = (sprCol * sa + vColor * oa) * vFog * uBright;
    gl_FragColor = vec4(rgb, a);
  }
`;

// Which atlas rows each pool draws from, and the glow colour of its dispersal orbs.
const POOLS = [
  { rows: [0, 1], color: [1.0, 0.55, 0.62], weight: 0.17 },
  { rows: [2], color: [0.74, 0.62, 1.0], weight: 0.29 },
  { rows: [3, 4], color: [0.95, 0.5, 0.85], weight: 0.16 },
];
const LEAF_SHARE = 0.31;
const FLOOR_SHARE = 0.06;
const PEACH_ORB = [1.0, 0.76, 0.5];

function buildGeometry(count) {
  const pos = new Float32Array(count * 3);
  const cell = new Float32Array(count * 2);
  const info = new Float32Array(count * 4);
  const disp = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const rnd = Math.random;

  for (let i = 0; i < count; i++) {
    const roll = rnd();
    let row;
    let col = Math.floor(rnd() * COLS);
    let leaf = 0;
    let size;
    let orb;

    const z0 = rnd() * DEPTH;
    let x;
    let y;

    if (roll < LEAF_SHARE) {
      row = 5;
      leaf = 1;
      if (col === COLS - 1 && rnd() < 0.8) col = Math.floor(rnd() * (COLS - 1));
      size = 1.5 + rnd() * 1.4;
      orb = [1, 0.8, 0.6];
    } else if (roll < LEAF_SHARE + FLOOR_SHARE) {
      row = 6;
      size = 1.3 + rnd() * 1.1;
      orb = rnd() < 0.5 ? POOLS[0].color : POOLS[1].color;
    } else {
      let pick = rnd() * (1 - LEAF_SHARE - FLOOR_SHARE);
      let pool = POOLS[POOLS.length - 1];
      for (const p of POOLS) {
        if (pick < p.weight) {
          pool = p;
          break;
        }
        pick -= p.weight;
      }
      row = pool.rows[Math.floor(rnd() * pool.rows.length)];
      size = 1.8 + rnd() * 2.0;
      orb = row === 0 && col % 2 === 0 ? PEACH_ORB : pool.color;
    }

    // arch over the top and sides, open in the middle
    const phi = ((rnd() + rnd() + rnd() - 1.5) / 1.5) * 1.9;
    const r = 6.2 + Math.pow(rnd(), 1.8) * 8.5;
    x = Math.sin(phi) * r * 1.75;
    y = Math.cos(phi) * r - 0.5;

    pos.set([x, y, z0], i * 3);
    cell.set([col, row], i * 2);
    info.set([rnd(), size, leaf, rnd() < 0.5 ? 1 : -1], i * 4);
    disp.set([rnd(), rnd(), rnd()], i * 3);
    color.set(orb, i * 3);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCell', new THREE.BufferAttribute(cell, 2));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
  g.setAttribute('aDisp', new THREE.BufferAttribute(disp, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  return g;
}

export function createCanopy(container, { onShown } = {}) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x0b090c, 1);
  const pixelRatio = Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5);
  renderer.setPixelRatio(pixelRatio);
  container.appendChild(renderer.domElement);
  Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, DEPTH + 5);

  const atlas = new THREE.CanvasTexture(buildAtlas());
  atlas.generateMipmaps = true;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.magFilter = THREE.LinearFilter;
  atlas.anisotropy = 4;

  const uniforms = {
    uAtlas: { value: atlas },
    uTravel: { value: 0 },
    uTime: { value: 0 },
    uDisperse: { value: 0 },
    uScale: { value: 900 },
    uPx: { value: pixelRatio },
    uAspect: { value: 1 },
    uTanHalf: { value: Math.tan((FOV * Math.PI) / 360) },
    uIntro: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, -3) },
    uCamOff: { value: new THREE.Vector2() },
    uBright: { value: 0.88 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NormalBlending,
    premultipliedAlpha: true,
  });

  const geometry = buildGeometry(small ? 9000 : 22000);
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);

  const pointer = { x: 0, y: -3, tx: 0, ty: -3 };
  const state = { hover: false, disperse: 0, travel: 0, scroll: 0, active: true, intro: 0, shown: false };
  let width = 1;
  let height = 1;
  let raf = 0;
  let last = performance.now();
  let time = 0;
  let disposed = false;

  const resize = () => {
    width = Math.max(container.clientWidth, 1);
    height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    uniforms.uAspect.value = width / height;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  const frame = (now) => {
    if (disposed) return;
    raf = 0;
    if (!state.active) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;

    // dispersal eases in (~1s) on hover, back out slightly faster on leave
    const target = state.hover ? 1 : 0;
    const rate = state.hover ? 2.5 : 3;
    state.disperse += (target - state.disperse) * Math.min(1, dt * rate);
    if (Math.abs(target - state.disperse) < 0.0005) state.disperse = target;
    uniforms.uDisperse.value = state.disperse;

    // idle forward drift (stops while hovering) + scroll-driven fly-through
    const drift = reduceMotion ? 0.8 : 3.2;
    state.travel += drift * dt * (1 - state.disperse);
    uniforms.uTravel.value = state.travel + state.scroll * 0.045;

    state.intro = Math.min(1, state.intro + dt / 2.6);
    uniforms.uIntro.value = state.intro;
    if (!state.shown && state.intro > 0.35) {
      state.shown = true;
      onShown?.();
    }

    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 9);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 9);
    uniforms.uMouse.value.set(pointer.x, pointer.y);

    // camera "breath" and the FOV opening up as the scene bursts apart
    uniforms.uCamOff.value.set(Math.sin(time * 0.23) * 0.5, Math.cos(time * 0.31) * 0.3);
    camera.fov = FOV * (1 + state.disperse * 0.35);
    camera.updateProjectionMatrix();
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    uniforms.uTanHalf.value = tanHalf;
    uniforms.uScale.value = (height * pixelRatio) / (2 * tanHalf);
    uniforms.uTime.value = time;

    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };

  const start = () => {
    if (raf || disposed) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };
  start();

  return {
    setHover(v) {
      state.hover = v;
    },
    setPointer(nx, ny) {
      // nx, ny in 0..1 from the top-left of the hero
      pointer.tx = nx * 2 - 1;
      pointer.ty = 1 - ny * 2;
    },
    clearPointer() {
      pointer.tx = 0;
      pointer.ty = -3;
    },
    setScroll(px) {
      state.scroll = px;
    },
    setActive(v) {
      state.active = v;
      if (v) start();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      geometry.dispose();
      material.dispose();
      atlas.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
