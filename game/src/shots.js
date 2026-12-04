// Deterministic screenshot setups (?shot=cover|midgame|salvage|win&seed=1).
// Every shot is a real frame of the live game: the setup only moves the ship,
// reveals part of the map and fills the log, then freezes the simulation so
// the captured frame is exactly the composed one.
import { addDisc } from './sonar.js';
import { addEntry, entryFor } from './log.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function markNearest(game, n, scanned) {
  const list = game.world.signals
    .filter((s) => s.type !== 'planet')
    .map((s) => ({ s, d: Math.hypot(s.x - game.ship.x, s.y - game.ship.y) }))
    .sort((a, b) => a.d - b.d);
  let done = 0;
  for (const { s } of list) {
    s.detected = true;
    if (scanned && done < scanned) {
      s.scanned = true;
      done++;
    }
  }
  return list;
}

function corridorDiscs(game, from, to, count, r) {
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    addDisc(
      game.sonar,
      lerp(from.x, to.x, t) + (Math.sin(i * 7.3) * 50),
      lerp(from.y, to.y, t) + (Math.cos(i * 5.1) * 50),
      r,
    );
  }
}

function coverFraming(game) {
  // Planet on screen at (0.68w, 0.45h) with radius 0.40h; ship lower-left
  // at (0.235w, 0.775h). Solved from the live canvas size.
  const W = game.viewW;
  const H = game.viewH;
  const P = game.world.planet;
  const pr = H * 0.4;
  const zoom = pr / P.r;
  const cx = P.x - (W * 0.68 - W / 2) / zoom;
  const cy = P.y - (H * 0.45 - H / 2) / zoom;
  const sx = cx + (W * 0.235 - W / 2) / zoom;
  const sy = cy + (H * 0.775 - H / 2) / zoom;
  game.camera = { x: cx, y: cy, zoom };
  game.ship.x = sx;
  game.ship.y = sy;
  game.ship.angle = Math.atan2(P.y - sy, P.x - sx);
  game.ship.vx = 40;
  game.ship.vy = -18;
}

export function applyShot(game, name) {
  const P = game.world.planet;
  game.frozen = true;

  if (name === 'cover') {
    game.state = 'cinematic';
    game.cinematicT = 0.55;
    coverFraming(game);
    game.ship.hull = 82;
    game.ship.fuel = 64;
    game.ship.thrusting = true;
    game.sonar.charges = 3;
    game.sonar.rings = [
      { x: game.ship.x, y: game.ship.y, r: 620, prev: 610, max: 780, speed: 360 },
      { x: game.ship.x, y: game.ship.y, r: 380, prev: 370, max: 780, speed: 360 },
    ];
    corridorDiscs(game, game.ship, P, 14, 210);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      addDisc(game.sonar, P.x + Math.cos(a) * 430, P.y + Math.sin(a) * 430, 170);
    }
    addDisc(game.sonar, game.ship.x, game.ship.y, 180);
    P.detected = true;
    P.scanned = true;
    markNearest(game, 0, 26);
    game.discovered = 27;
    game.salvage = 148;
    game.time = 872;
    game.pingsFired = 6;
    const entries = [
      ['06:02', 'SUPPLY CACHE', 'Supply cache, seals unbroken. Someone meant to come back for this.'],
      ['07:44', 'MERIDIAN FLEET — MERIDIAN VIGIL', 'She kept station for 41 days, broadcasting the same warning on loop.'],
      ['09:19', 'BEACON — BEACON 02', 'Old survey beacon, still singing. Pings +2, fuel full.'],
      ['10:57', 'WRECK — RSV CORMORANT', 'Scorch marks on the hull — she was running from something.'],
      ['12:26', 'MERIDIAN FLEET — MERIDIAN HOPE', 'Escape pods launched, all of them — toward the green world, not away from it.'],
      ['13:40', 'ANOMALY — COLD FLAME', 'Cold light, no heat. The instruments disagree about what it is.'],
      ['14:32', 'AURELIA — CLASS-M OCEAN WORLD', 'Breathable air. Liquid water. Green continents. This is the world the fleet died looking for.'],
    ];
    for (let i = 0; i < entries.length; i++) {
      addEntry(game, entries[i][0], entries[i][1], entries[i][2]);
    }
    game.toast = 'AURELIA — LANDING WINDOW OPEN';
    game.toastT = 99;
    return;
  }

  if (name === 'midgame') {
    game.state = 'play';
    game.ship.x = 1900;
    game.ship.y = 1500;
    game.ship.angle = -0.4;
    game.ship.hull = 88;
    game.ship.fuel = 71;
    game.camera = { x: 1900, y: 1500, zoom: 1 };
    game.sonar.charges = 4;
    game.sonar.rings = [
      { x: 1900, y: 1500, r: 300, prev: 290, max: 780, speed: 360 },
      { x: 1760, y: 1420, r: 560, prev: 550, max: 780, speed: 360 },
    ];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const rr = 180 + (i % 5) * 110;
      addDisc(game.sonar, 1900 + Math.cos(a) * rr, 1500 + Math.sin(a) * rr, 120);
    }
    addDisc(game.sonar, 1900, 1500, 180);
    markNearest(game, 0, 14);
    game.discovered = 14;
    game.salvage = 96;
    game.time = 512;
    game.pingsFired = 4;
    const scanned = game.world.signals.filter((s) => s.scanned).slice(0, 6);
    scanned.forEach((s, i) => {
      const e = entryFor(s);
      addEntry(game, '0' + (3 + i) + ':1' + i, e.title, e.text);
    });
    game.toast = 'SIGNAL DETECTED — BEARING 042';
    game.toastT = 99;
    return;
  }

  if (name === 'salvage') {
    game.state = 'play';
    const wreck = game.world.signals.find((s) => s.type === 'wreck');
    // Park the warship off the wreck, nose toward it, beam mid-flight:
    // the salvage loop itself, not just its number in the HUD.
    game.ship.x = wreck.x + 280;
    game.ship.y = wreck.y + 80;
    game.ship.angle = Math.atan2(wreck.y - game.ship.y, wreck.x - game.ship.x);
    game.ship.hull = 91;
    game.ship.fuel = 58;
    game.ship.thrusting = true;
    game.camera = { x: game.ship.x, y: game.ship.y, zoom: 1 };
    game.sonar.charges = 2;
    game.sonar.rings = [{ x: game.ship.x, y: game.ship.y, r: 180, prev: 170, max: 780, speed: 360 }];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      addDisc(game.sonar, game.ship.x + Math.cos(a) * (200 + (i % 3) * 90), game.ship.y + Math.sin(a) * (200 + (i % 3) * 90), 110);
    }
    addDisc(game.sonar, wreck.x, wreck.y, 200);
    addDisc(game.sonar, game.ship.x, game.ship.y, 180);
    markNearest(game, 0, 22);
    wreck.detected = true;
    wreck.scanned = true;
    game.discovered = 22;
    game.salvage = 210 + wreck.salvage;
    game.time = 1210;
    game.pingsFired = 7;
    // Real beam state, mid-flight: the same state live play sets on a scan.
    game.beam = { x: wreck.x, y: wreck.y, amount: wreck.salvage, t: 0.9, dur: 1.6 };
    const scanned = game.world.signals.filter((s) => s.scanned);
    const storyFirst = scanned.filter((s) => s.type === 'story');
    const rest = scanned.filter((s) => s.type !== 'story');
    const ordered = storyFirst.concat(rest).slice(0, 12);
    ordered.forEach((s, i) => {
      const e = entryFor(s);
      const mm = String(4 + Math.floor(i / 2)).padStart(2, '0');
      const ss = String((i * 37) % 60).padStart(2, '0');
      addEntry(game, mm + ':' + ss, e.title, e.text);
    });
    // Fresh salvage entry on top (added last, so it unshifts to the top).
    addEntry(game, '20:10', 'SALVAGE +' + wreck.salvage + ' — ' + wreck.name,
      'Tractor beam hauled in plating, wire and cold coffee. Salvage holds at ' + game.salvage + '.');
    game.toast = 'SALVAGE +' + wreck.salvage + ' — ' + wreck.name;
    game.toastT = 99;
    return;
  }

  if (name === 'win') {
    game.state = 'win';
    coverFraming(game);
    game.ship.hull = 76;
    game.ship.fuel = 41;
    game.ship.thrusting = true;
    game.sonar.charges = 2;
    game.sonar.rings = [{ x: game.ship.x, y: game.ship.y, r: 700, prev: 690, max: 780, speed: 360 }];
    corridorDiscs(game, game.ship, P, 14, 210);
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      addDisc(game.sonar, P.x + Math.cos(a) * 430, P.y + Math.sin(a) * 430, 170);
    }
    P.detected = true;
    P.scanned = true;
    markNearest(game, 0, 30);
    game.discovered = 31;
    game.salvage = 342;
    game.time = 1530;
    game.pingsFired = 9;
    const entries = [
      ['06:02', 'SUPPLY CACHE', 'Supply cache, seals unbroken. Someone meant to come back for this.'],
      ['09:19', 'BEACON — BEACON 02', 'Old survey beacon, still singing. Pings +2, fuel full.'],
      ['12:26', 'MERIDIAN FLEET — MERIDIAN HOPE', 'Escape pods launched, all of them — toward the green world, not away from it.'],
      ['15:48', 'MERIDIAN FLEET — MERIDIAN DAWN', 'Her log ends mid-sentence: "the signal is not a beacon. It is a—"'],
      ['19:03', 'MERIDIAN FLEET — MERIDIAN VIGIL', 'She kept station for 41 days, broadcasting the same warning on loop.'],
      ['22:41', 'MERIDIAN FLEET — MERIDIAN LARK', 'A child\u2019s drawing is taped to the helm: a green planet, a small ship, the words HOME?'],
      ['25:30', 'AURELIA — CLASS-M OCEAN WORLD', 'Breathable air. Liquid water. Green continents. This is the world the fleet died looking for.'],
    ];
    for (let i = 0; i < entries.length; i++) {
      addEntry(game, entries[i][0], entries[i][1], entries[i][2]);
    }
    game.toast = 'AURELIA REACHED';
    game.toastT = 99;
  }
}
