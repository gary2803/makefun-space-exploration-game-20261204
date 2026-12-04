// ECHO PROSPECTOR — game loop and state. Title, play, approach cinematic,
// win and game over, plus the HUD wiring and the deterministic shot setups.
import { CFG } from './config.js';
import { genWorld } from './world.js';
import { createSonar, firePing, updateSonar, addDisc } from './sonar.js';
import { entryFor, pushLog, fmtTime } from './log.js';
import { createInput } from './input.js';
import { drawGame, drawMinimap } from './render.js';
import { applyShot } from './shots.js';
import { ensureAudio, setMuted, isMuted, sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '1', 10) || 1;
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const mctx = minimap.getContext('2d');

const el = (id) => document.getElementById(id);
const ui = {
  time: el('stat-time'),
  found: el('stat-found'),
  salvage: el('stat-salvage'),
  hull: el('hull-fill'),
  fuel: el('fuel-fill'),
  pips: el('ping-pips'),
  speed: el('stat-speed'),
  pos: el('stat-pos'),
  objective: el('objective'),
  toast: el('toast'),
  overlay: el('overlay'),
  log: el('logentries'),
};

const input = createInput();

const game = {
  seed,
  world: genWorld(seed),
  state: 'title',
  ship: {
    x: CFG.spawn.x, y: CFG.spawn.y, vx: 0, vy: 0, angle: 0,
    hull: CFG.ship.hull, fuel: CFG.ship.fuel, invuln: 0, thrusting: false,
  },
  sonar: createSonar(),
  log: [],
  discovered: 0,
  salvage: 0,
  pingsFired: 0,
  time: 0,
  cinematicT: 0,
  scan: null,
  beam: null, // live salvage beam: { x, y, amount, t, dur } or null
  camera: { x: CFG.spawn.x, y: CFG.spawn.y, zoom: 1 },
  shake: 0,
  toast: '',
  toastT: 0,
  paused: false,
  frozen: false,
  viewW: 1280,
  viewH: 800,
  _view: { x0: 0, y0: 0, x1: 0, y1: 0 },
};

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  game.viewW = window.innerWidth;
  game.viewH = window.innerHeight;
  canvas.width = Math.round(game.viewW * dpr);
  canvas.height = Math.round(game.viewH * dpr);
  canvas.style.width = game.viewW + 'px';
  canvas.style.height = game.viewH + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function showOverlay(html) {
  ui.overlay.innerHTML = html;
  ui.overlay.style.display = 'flex';
}

function hideOverlay() {
  ui.overlay.innerHTML = '';
  ui.overlay.style.display = 'none';
}

function showToast(msg) {
  ui.toast.textContent = msg;
  ui.toast.style.opacity = '1';
  game.toastT = 2.5;
}

function titleHtml() {
  return (
    '<div class="card">' +
    '<div class="kicker">MAKE.FUN · BEST SPACE EXPLORATION GAME</div>' +
    '<h1>ECHO<br>PROSPECTOR</h1>' +
    '<p class="twist">Your sensors are dead. You navigate by sound.</p>' +
    '<p class="facts">40 SIGNALS · 12 WRECKS · 5 BEACONS · 1 HABITABLE PLANET</p>' +
    '<p class="controls">WASD / ARROWS — thrust &nbsp;·&nbsp; MOUSE — steer &nbsp;·&nbsp; SPACE — sonar ping<br>' +
    'Fly into a signal to scan it. Beacons refill pings + fuel.<br>' +
    'Find AURELIA, the green world the Meridian Fleet died looking for.</p>' +
    '<p class="go">PRESS ENTER OR CLICK TO LAUNCH</p>' +
    '</div>'
  );
}

function pauseHtml() {
  return '<div class="card"><h1 style="font-size:34px">PAUSED</h1><p class="go">PRESS P TO RESUME</p></div>';
}

function overHtml() {
  return (
    '<div class="card">' +
    '<div class="kicker">SIGNAL LOST</div>' +
    '<h1 style="font-size:40px">HULL LOST</h1>' +
    '<p class="twist">The sector keeps its silence.</p>' +
    '<p class="facts">' + game.discovered + ' / 40 SIGNALS FOUND · ' + game.salvage + ' SALVAGE</p>' +
    '<p class="go">PRESS R TO FLY AGAIN</p>' +
    '</div>'
  );
}

function winHtml() {
  return (
    '<div class="card win">' +
    '<div class="kicker">MISSION COMPLETE</div>' +
    '<h1>AURELIA<br>REACHED</h1>' +
    '<p class="twist">The Meridian Fleet was looking for this world. You found it.</p>' +
    '<div class="stats-grid">' +
    '<div><b>' + game.discovered + '/40</b><span>SIGNALS</span></div>' +
    '<div><b>' + game.salvage + '</b><span>SALVAGE</span></div>' +
    '<div><b>' + fmtTime(game.time) + '</b><span>TIME</span></div>' +
    '<div><b>' + Math.max(0, Math.round(game.ship.hull)) + '%</b><span>HULL</span></div>' +
    '<div><b>' + game.pingsFired + '</b><span>PINGS</span></div>' +
    '</div>' +
    '<p class="go">PRESS R TO FLY AGAIN</p>' +
    '</div>'
  );
}

function reset() {
  game.world = genWorld(seed);
  game.ship = {
    x: CFG.spawn.x, y: CFG.spawn.y, vx: 0, vy: 0, angle: 0,
    hull: CFG.ship.hull, fuel: CFG.ship.fuel, invuln: 0, thrusting: false,
  };
  game.sonar = createSonar();
  game.log = [];
  game.discovered = 0;
  game.salvage = 0;
  game.pingsFired = 0;
  game.time = 0;
  game.cinematicT = 0;
  game.scan = null;
  game.beam = null;
  game.camera = { x: CFG.spawn.x, y: CFG.spawn.y, zoom: 1 };
  game.shake = 0;
  game.toast = '';
  game.toastT = 0;
  game.paused = false;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addDisc(game.sonar, CFG.spawn.x + Math.cos(a) * 180, CFG.spawn.y + Math.sin(a) * 180, 190);
  }
  addDisc(game.sonar, CFG.spawn.x, CFG.spawn.y, 180);
}

function showTitle() {
  reset();
  game.state = 'title';
  showOverlay(titleHtml());
}

function startGame() {
  reset();
  game.state = 'play';
  hideOverlay();
  pushLog(game, 'MISSION START', 'Entered the Meridian Sector. Sensors dead on arrival. Sonar only.');
  pushLog(game, 'OBJECTIVE', 'Find AURELIA, the habitable world — 40 signals out there.');
  showToast('FIND AURELIA — PING TO REVEAL THE SECTOR');
  ensureAudio();
}

function gameOver() {
  game.state = 'over';
  game.ship.hull = 0;
  sfx.hit();
  showOverlay(overHtml());
}

function showWin() {
  game.state = 'win';
  sfx.win();
  showOverlay(winHtml());
}

function completeScan(sig) {
  sig.scanned = true;
  game.discovered++;
  const e = entryFor(sig);
  pushLog(game, e.title, e.text);
  sfx.done();
  if (sig.type === 'beacon') {
    game.sonar.charges = Math.min(game.sonar.maxCharges, game.sonar.charges + 2);
    game.ship.fuel = CFG.ship.fuel;
    showToast('BEACON — PINGS +2 · FUEL FULL');
  } else if (sig.salvage > 0) {
    game.salvage += sig.salvage;
    showToast('SALVAGE +' + sig.salvage + ' — ' + sig.name);
    // Live salvage beam: a stream from the wreck to the ship's nose.
    game.beam = { x: sig.x, y: sig.y, amount: sig.salvage, t: 0, dur: 1.6 };
    sfx.pickup();
  }
  if (sig.type === 'planet') startCinematic();
}

// Forgiving hitbox: a capsule along the hull axis, smaller than the
// visual warship (visual ~210 long, ~44 beam; capsule 120 long, 36 wide),
// so antenna tips, sponsons and the tapered nose/stern never cost hull.
function shipHits(ship, a) {
  const dx = a.x - ship.x;
  const dy = a.y - ship.y;
  const c = Math.cos(ship.angle);
  const s = Math.sin(ship.angle);
  const lx = dx * c + dy * s;
  const ly = -dx * s + dy * c;
  const cx = Math.max(-CFG.ship.hitHalf, Math.min(CFG.ship.hitHalf, lx));
  return Math.hypot(lx - cx, ly) < a.r + CFG.ship.hitRadius;
}

function startCinematic() {
  game.state = 'cinematic';
  game.cinematicT = 0;
  game.scan = null;
  game.beam = null;
  firePing(game.sonar, game.ship.x, game.ship.y);
  sfx.ping();
  showToast('AURELIA — LANDING WINDOW OPEN');
}

// The cover framing: planet at (0.68w, 0.45h) with radius 0.40h, ship
// lower-left. Solved live from the canvas size, so the approach moment the
// player earns looks exactly like the cover screenshot.
function cinematicCamera() {
  const W = game.viewW;
  const H = game.viewH;
  const P = game.world.planet;
  const z = (H * 0.4) / P.r;
  return {
    x: P.x - (W * 0.68 - W / 2) / z,
    y: P.y - (H * 0.45 - H / 2) / z,
    zoom: z,
  };
}

function updateCinematic(dt) {
  game.time += dt;
  game.cinematicT += dt / 4;
  const P = game.world.planet;
  const ship = game.ship;
  const tx = P.x - (P.r + 400);
  const ty = P.y + 330;
  ship.vx += ((tx - ship.x) * 0.4 - ship.vx) * Math.min(1, dt * 2);
  ship.vy += ((ty - ship.y) * 0.4 - ship.vy) * Math.min(1, dt * 2);
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.angle = Math.atan2(P.y - ship.y, P.x - ship.x);
  updateSonar(game.sonar, dt, game.world.signals, ship, () => {});
  const target = cinematicCamera();
  const k = Math.min(1, dt * 1.8);
  game.camera.x += (target.x - game.camera.x) * k;
  game.camera.y += (target.y - game.camera.y) * k;
  game.camera.zoom += (target.zoom - game.camera.zoom) * k;
  if (game.cinematicT >= 1) showWin();
}

function updatePlay(dt) {
  game.time += dt;
  const ship = game.ship;

  let ax = 0;
  let ay = 0;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) ay -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) ay += 1;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) ax -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) ax += 1;
  if (input.mouse.down) {
    const wx = game.camera.x + (input.mouse.x - game.viewW / 2) / game.camera.zoom;
    const wy = game.camera.y + (input.mouse.y - game.viewH / 2) / game.camera.zoom;
    const dx = wx - ship.x;
    const dy = wy - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 30) {
      ax = dx / d;
      ay = dy / d;
    }
  }
  const mag = Math.hypot(ax, ay);
  ship.thrusting = false;
  if (mag > 0 && ship.fuel > 0) {
    ax /= mag;
    ay /= mag;
    ship.vx += ax * CFG.ship.thrust * dt;
    ship.vy += ay * CFG.ship.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - CFG.ship.fuelDrain * dt);
    ship.thrusting = true;
    if (ship.fuel <= 0) showToast('FUEL EMPTY — FIND A BEACON');
  }
  const drag = Math.max(0, 1 - CFG.ship.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > CFG.ship.maxSpeed) {
    ship.vx *= CFG.ship.maxSpeed / sp;
    ship.vy *= CFG.ship.maxSpeed / sp;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.x < 120) { ship.x = 120; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > CFG.world.w - 120) { ship.x = CFG.world.w - 120; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 120) { ship.y = 120; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > CFG.world.h - 120) { ship.y = CFG.world.h - 120; ship.vy = -Math.abs(ship.vy) * 0.5; }
  if (sp > 20) ship.angle = Math.atan2(ship.vy, ship.vx);
  if (ship.invuln > 0) ship.invuln -= dt;

  for (const a of game.world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    if (a.x < 0) a.x = CFG.world.w;
    if (a.x > CFG.world.w) a.x = 0;
    if (a.y < 0) a.y = CFG.world.h;
    if (a.y > CFG.world.h) a.y = 0;
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.r + 80 && shipHits(ship, a) && ship.invuln <= 0) {
      ship.hull -= 12;
      ship.invuln = 1.2;
      game.shake = 10;
      sfx.hit();
      const nx = (ship.x - a.x) / (d || 1);
      const ny = (ship.y - a.y) / (d || 1);
      ship.vx = nx * 220;
      ship.vy = ny * 220;
      showToast('HULL HIT — ' + Math.max(0, ship.hull) + '%');
      if (ship.hull <= 0) {
        gameOver();
        return;
      }
    }
  }

  if (input.consume('Space')) {
    if (firePing(game.sonar, ship.x, ship.y)) {
      game.pingsFired++;
      sfx.ping();
      ensureAudio();
    } else {
      showToast(game.sonar.charges <= 0 ? 'NO PING CHARGES — FIND A BEACON' : 'SONAR BUSY');
    }
  }
  updateSonar(game.sonar, dt, game.world.signals, ship, (sig) => {
    showToast('SIGNAL DETECTED — ' + sig.name);
    sfx.scan();
  });

  let target = null;
  let best = CFG.scan.radius;
  for (const s of game.world.signals) {
    if (!s.detected || s.scanned) continue;
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d < best) {
      best = d;
      target = s;
    }
  }
  if (target) {
    if (!game.scan || game.scan.sig !== target) {
      game.scan = { sig: target, progress: 0 };
      sfx.scan();
    }
    const need = target.type === 'planet' ? CFG.scan.planetTime : CFG.scan.wreckTime;
    game.scan.progress += dt / need;
    if (game.scan.progress >= 1) {
      completeScan(target);
      game.scan = null;
    }
  } else if (game.scan) {
    game.scan = null;
  }

  const cam = game.camera;
  cam.x += (ship.x - cam.x) * Math.min(1, dt * 4);
  cam.y += (ship.y - cam.y) * Math.min(1, dt * 4);
  cam.zoom += (1 - cam.zoom) * Math.min(1, dt * 2);
}

function update(dt) {
  game.shake = Math.max(0, game.shake - dt * 30);
  if (game.toastT > 0) {
    game.toastT -= dt;
    if (game.toastT <= 0) ui.toast.style.opacity = '0';
  }
  if (game.beam) {
    game.beam.t += dt;
    if (game.beam.t >= game.beam.dur) game.beam = null;
  }
  if (input.consume('KeyM')) {
    setMuted(!isMuted());
    showToast(isMuted() ? 'SOUND OFF' : 'SOUND ON');
  }

  if (game.state === 'title') {
    if (input.consume('Enter') || input.mouse.down) {
      input.mouse.down = false;
      startGame();
    }
    game.time += dt;
    return;
  }
  if (game.state === 'win' || game.state === 'over') {
    if (input.consume('KeyR')) showTitle();
    return;
  }
  if (input.consume('KeyP')) {
    game.paused = !game.paused;
    if (game.paused) showOverlay(pauseHtml());
    else hideOverlay();
    return;
  }
  if (game.paused) return;
  if (game.state === 'cinematic') {
    updateCinematic(dt);
    return;
  }
  updatePlay(dt);
}

function updateHUD() {
  ui.time.textContent = fmtTime(game.time);
  ui.found.textContent = game.discovered + '/40';
  ui.salvage.textContent = String(game.salvage);
  ui.hull.style.width = Math.max(0, game.ship.hull) + '%';
  ui.fuel.style.width = Math.max(0, game.ship.fuel) + '%';
  const pips = ui.pips.children;
  for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('on', i < game.sonar.charges);
  ui.speed.textContent = Math.round(Math.hypot(game.ship.vx, game.ship.vy)) + ' u/s';
  ui.pos.textContent = Math.round(game.ship.x) + ', ' + Math.round(game.ship.y);
  const planet = game.world.planet;
  ui.objective.textContent = planet.scanned
    ? 'AURELIA SURVEYED — LANDING WINDOW OPEN'
    : planet.detected
      ? 'AURELIA LOCATED — FLY TO IT AND SCAN'
      : 'FIND AURELIA — THE HABITABLE WORLD';
  const html = game.log.map((e) =>
    '<div class="le"><div class="le-h"><span>' + e.time + '</span><b>' + e.title + '</b></div>' +
    '<div class="le-t">' + e.text + '</div></div>',
  ).join('');
  if (ui.log._last !== html) {
    ui.log.innerHTML = html;
    ui.log._last = html;
  }
}

showTitle();
if (shotName) {
  applyShot(game, shotName);
  hideOverlay();
  if (game.state === 'win') showWin();
  updateHUD();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  if (!game.frozen) update(dt);
  drawGame(ctx, game, game.viewW, game.viewH);
  drawMinimap(mctx, game, game.viewW, game.viewH);
  updateHUD();
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// For debugging in the console only.
window.__game = game;
