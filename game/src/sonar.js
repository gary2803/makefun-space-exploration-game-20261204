// Sonar: the game's one mechanic. A ping is an expanding ring; anything the
// ring passes over is detected, and the ring leaves a trail of revealed
// discs behind it, so the map is memory you earn one ping at a time.
import { CFG } from './config.js';

export function createSonar() {
  return {
    rings: [],
    discs: [],
    charges: CFG.ping.maxCharges,
    maxCharges: CFG.ping.maxCharges,
    _ringDiscT: 0,
    _shipDiscT: 0,
  };
}

export function firePing(sonar, x, y) {
  if (sonar.charges <= 0 || sonar.rings.length >= 3) return false;
  sonar.rings.push({ x, y, r: 12, prev: 12, max: CFG.ping.range, speed: CFG.ping.speed });
  sonar.charges--;
  return true;
}

export function addDisc(sonar, x, y, r) {
  sonar.discs.push({ x, y, r });
  if (sonar.discs.length > 320) sonar.discs.splice(0, sonar.discs.length - 320);
}

export function updateSonar(sonar, dt, signals, ship, onDetect) {
  for (const ring of sonar.rings) {
    ring.prev = ring.r;
    ring.r += ring.speed * dt;
    for (const s of signals) {
      if (s.detected) continue;
      const d = Math.hypot(s.x - ring.x, s.y - ring.y);
      if (d <= ring.r && d > ring.prev) {
        s.detected = true;
        onDetect(s);
      }
    }
  }
  sonar.rings = sonar.rings.filter((r) => r.r < r.max);

  sonar._ringDiscT += dt;
  if (sonar._ringDiscT > 0.09) {
    sonar._ringDiscT = 0;
    for (const ring of sonar.rings) {
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + ring.r * 0.01;
        addDisc(sonar, ring.x + Math.cos(a) * ring.r, ring.y + Math.sin(a) * ring.r, 80);
      }
    }
  }

  sonar._shipDiscT += dt;
  if (sonar._shipDiscT > 0.15) {
    sonar._shipDiscT = 0;
    addDisc(sonar, ship.x, ship.y, 170);
  }
}

export function isRevealed(sonar, x, y, pad) {
  const p = pad || 0;
  for (const d of sonar.discs) {
    const dx = x - d.x;
    const dy = y - d.y;
    const rr = d.r + p;
    if (dx * dx + dy * dy < rr * rr) return true;
  }
  return false;
}
