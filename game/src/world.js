// World generation: one seeded sector — stars, nebulae, drifting asteroids,
// 40 signals (12 wrecks, 10 anomalies, 8 supply caches, 5 beacons, 4 lost
// Meridian Fleet ships, 1 habitable planet) — plus the procedural planet
// surface, drawn once to an offscreen canvas, no image files anywhere.
import { CFG } from './config.js';
import { mulberry32, rr, ri, pick, shuffle } from './random.js';

export const WRECK_NAMES = [
  'ISV KESTREL', 'MSV HALCYON', 'RSV TERN', 'ISV BRAVO-9', 'MSV LOWTIDE',
  'RSV CORMORANT', 'ISV PINNACLE', 'MSV DRAY', 'RSV MERLIN', 'ISV CALYPSO',
  'MSV FATHOM', 'RSV OSPREY',
];

export const ANOMALY_NAMES = [
  'THE CHOIR', 'STATIC BLOOM', 'COLD FLAME', 'MIRROR DRIFT', 'HOLLOW STAR',
  'GLASS TIDE', 'SLEEPER WAVE', 'PALE CHOIR', 'LONG ECHO', 'NULL BLOOM',
];

export const STORY_SHIPS = [
  'MERIDIAN DAWN', 'MERIDIAN HOPE', 'MERIDIAN VIGIL', 'MERIDIAN LARK',
];

export function genWorld(seed) {
  const rng = mulberry32(seed);

  const stars = [];
  for (let i = 0; i < 520; i++) {
    stars.push({
      x: rr(rng, 0, CFG.world.w),
      y: rr(rng, 0, CFG.world.h),
      r: rr(rng, 0.6, 2.1),
      a: rr(rng, 0.25, 1),
      tint: pick(rng, ['#cfe9ff', '#ffffff', '#ffe9c4', '#bfefff']),
    });
  }

  const nebulae = [];
  const hues = ['124,120,220', '40,180,170', '200,80,160', '60,140,220', '30,160,120'];
  for (let i = 0; i < 7; i++) {
    nebulae.push({
      x: rr(rng, 300, CFG.world.w - 300),
      y: rr(rng, 300, CFG.world.h - 300),
      r: rr(rng, 320, 680),
      color: pick(rng, hues),
    });
  }

  const asteroids = [];
  for (let i = 0; i < 70; i++) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = rr(rng, 60, CFG.world.w - 60);
      y = rr(rng, 60, CFG.world.h - 60);
      tries++;
    } while (
      tries < 20 &&
      (Math.hypot(x - CFG.spawn.x, y - CFG.spawn.y) < 420 ||
        Math.hypot(x - CFG.planet.x, y - CFG.planet.y) < 820)
    );
    const verts = [];
    const n = ri(rng, 7, 10);
    for (let k = 0; k < n; k++) {
      verts.push({ a: (k / n) * Math.PI * 2, d: rr(rng, 0.7, 1) });
    }
    asteroids.push({
      x, y,
      r: rr(rng, 14, 46),
      vx: rr(rng, -7, 7),
      vy: rr(rng, -7, 7),
      rot: rr(rng, 0, 6.28),
      vr: rr(rng, -0.08, 0.08),
      verts,
      shade: rr(rng, 0.35, 0.6),
    });
  }

  // Signals: 39 placed, plus the planet fixed at the far right.
  const signals = [];
  const placed = [];
  const typeList = [
    ...Array(12).fill('wreck'),
    ...Array(10).fill('anomaly'),
    ...Array(8).fill('cache'),
    ...Array(5).fill('beacon'),
    ...Array(4).fill('story'),
  ];
  const farEnough = (x, y) =>
    placed.every((p) => Math.hypot(p.x - x, p.y - y) > 280) &&
    Math.hypot(x - CFG.spawn.x, y - CFG.spawn.y) > 380 &&
    Math.hypot(x - CFG.planet.x, y - CFG.planet.y) > 720;

  let wi = 0;
  let ai = 0;
  let si = 0;
  let ci = 0;
  let bi = 0;
  for (const type of shuffle(rng, typeList)) {
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = rr(rng, 200, CFG.world.w - 200);
      y = rr(rng, 200, CFG.world.h - 200);
      tries++;
    } while (tries < 60 && !farEnough(x, y));
    placed.push({ x, y });
    const sig = {
      id: signals.length, type, x, y,
      detected: false, scanned: false, salvage: 0, name: '',
      r: type === 'beacon' ? 16 : 14,
    };
    if (type === 'wreck') { sig.name = WRECK_NAMES[wi++]; sig.salvage = ri(rng, 25, 60); }
    if (type === 'anomaly') { sig.name = ANOMALY_NAMES[ai++]; sig.salvage = 10; }
    if (type === 'cache') { sig.name = 'SUPPLY CACHE ' + String(++ci).padStart(2, '0'); sig.salvage = 40; }
    if (type === 'beacon') { sig.name = 'BEACON ' + String(++bi).padStart(2, '0'); }
    if (type === 'story') { sig.name = STORY_SHIPS[si++]; sig.salvage = 30; }
    signals.push(sig);
  }
  signals.push({
    id: signals.length, type: 'planet',
    x: CFG.planet.x, y: CFG.planet.y,
    detected: false, scanned: false, salvage: 0,
    name: 'AURELIA', r: CFG.planet.r,
  });

  return {
    seed, stars, nebulae, asteroids, signals,
    planet: { ...CFG.planet },
    planetCanvas: makePlanetSurface(seed),
  };
}

// A habitable ocean world, painted in code: teal seas, green continents,
// desert patches, ice caps, cloud swirls. No image assets.
export function makePlanetSurface(seed) {
  const rng = mulberry32(seed * 7 + 13);
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');

  const oc = g.createRadialGradient(S * 0.42, S * 0.38, 60, S / 2, S / 2, S * 0.62);
  oc.addColorStop(0, '#1b7a72');
  oc.addColorStop(0.55, '#0f5a66');
  oc.addColorStop(1, '#082c44');
  g.fillStyle = oc;
  g.fillRect(0, 0, S, S);

  const blob = (cx, cy, r, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const rad = r * (0.78 + rng() * 0.34);
      const x = cx + Math.cos(a) * rad;
      const y = cy + Math.sin(a) * rad * 0.8;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
  };

  const greens = ['#3f7a44', '#4d8a48', '#5d9146', '#6a8f3c'];
  for (let i = 0; i < 9; i++) {
    blob(rr(rng, S * 0.15, S * 0.85), rr(rng, S * 0.18, S * 0.82), rr(rng, 60, 190), pick(rng, greens));
  }
  for (let i = 0; i < 3; i++) {
    blob(rr(rng, S * 0.2, S * 0.8), rr(rng, S * 0.2, S * 0.8), rr(rng, 35, 90), 'rgba(176,154,90,0.8)');
  }

  g.fillStyle = 'rgba(235,244,248,0.9)';
  g.beginPath(); g.ellipse(S / 2, 4, S * 0.42, 46, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(S / 2, S - 4, S * 0.4, 40, 0, 0, Math.PI * 2); g.fill();

  for (let i = 0; i < 26; i++) {
    g.save();
    g.translate(rr(rng, 0, S), rr(rng, 0, S));
    g.rotate(rr(rng, -0.5, 0.5));
    g.fillStyle = 'rgba(255,255,255,' + rr(rng, 0.06, 0.13).toFixed(2) + ')';
    g.beginPath();
    g.ellipse(0, 0, rr(rng, 60, 200), rr(rng, 8, 22), 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  const limb = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S * 0.52);
  limb.addColorStop(0, 'rgba(0,0,20,0)');
  limb.addColorStop(1, 'rgba(0,0,20,0.4)');
  g.fillStyle = limb;
  g.fillRect(0, 0, S, S);
  return c;
}
