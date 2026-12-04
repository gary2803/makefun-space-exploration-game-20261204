// ECHO PROSPECTOR — tuning and constants. One place for every number the
// game balances on, so the dossier's outline shows a real config file.
export const CFG = {
  seed: 1,
  world: { w: 4200, h: 3200 },
  spawn: { x: 320, y: 1600 },
  ship: {
    // Visual: a capital ship ~210 units long (nose +105, stern -105),
    // beam ~44 — about 6x the old fighter, so it reads at a glance.
    // Hitbox: a capsule along the hull axis, deliberately SMALLER than
    // the visual (forgiving): segment [-60, +60], radius 18, so antenna
    // tips and the tapered nose/stern never cost hull.
    hitHalf: 60,
    hitRadius: 18,
    thrust: 300,
    drag: 0.55,
    maxSpeed: 360,
    hull: 100,
    fuel: 100,
    fuelDrain: 5, // per second of thrust
  },
  ping: {
    maxCharges: 5,
    range: 780,
    speed: 360, // ring expansion, units per second
    revealDisc: 90,
  },
  scan: { radius: 130, near: 175, wreckTime: 1.0, planetTime: 1.6 },
  counts: { signals: 40, wrecks: 12, anomalies: 10, caches: 8, beacons: 5, story: 4, planets: 1 },
  planet: { x: 3550, y: 1600, r: 430, name: 'AURELIA' },
  colors: {
    bg: '#02040a',
    cyan: '#6ee7ff',
    amber: '#ffc46b',
    green: '#7be495',
    red: '#ff6b6b',
    purple: '#c99aff',
    text: '#cfe9f5',
    dim: '#7d9db0',
  },
};
