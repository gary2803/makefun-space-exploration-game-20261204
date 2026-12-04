// All canvas drawing: the sector, the planet, the ship, the sonar rings,
// the fog of war, and the sector minimap. Nothing here loads a file.
import { CFG } from './config.js';
import { isRevealed } from './sonar.js';

let fogCanvas = null;
let fogW = 0;
let fogH = 0;

function viewRect(game, W, H) {
  const c = game.camera;
  return {
    x0: c.x - W / 2 / c.zoom - 60,
    y0: c.y - H / 2 / c.zoom - 60,
    x1: c.x + W / 2 / c.zoom + 60,
    y1: c.y + H / 2 / c.zoom + 60,
  };
}

export function drawGame(ctx, game, W, H) {
  const { camera, world, ship } = game;
  game._view = viewRect(game, W, H);
  game._labels = [];
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = CFG.colors.bg;
  ctx.fillRect(0, 0, W, H);

  const shx = (Math.random() - 0.5) * game.shake;
  const shy = (Math.random() - 0.5) * game.shake;

  ctx.save();
  ctx.translate(W / 2 + shx, H / 2 + shy);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  drawStars(ctx, game);
  drawNebulae(ctx, game);
  drawPlanet(ctx, game);
  drawSignals(ctx, game);
  drawAsteroids(ctx, game);
  drawRings(ctx, game);
  drawShip(ctx, game);
  drawScanArc(ctx, game);
  drawSalvageBeam(ctx, game);

  ctx.restore();
  drawFog(ctx, game, W, H);

  const vg = ctx.createRadialGradient(
    W / 2, H / 2, Math.min(W, H) * 0.45,
    W / 2, H / 2, Math.max(W, H) * 0.75,
  );
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,10,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  // Labels last, in screen space, so neither fog nor vignette can dim them.
  drawLabels(ctx, game);
}

function drawStars(ctx, game) {
  const v = game._view;
  for (const s of game.world.stars) {
    if (s.x < v.x0 || s.x > v.x1 || s.y < v.y0 || s.y > v.y1) continue;
    ctx.globalAlpha = s.a;
    ctx.fillStyle = s.tint;
    ctx.fillRect(s.x, s.y, s.r, s.r);
  }
  ctx.globalAlpha = 1;
}

function drawNebulae(ctx, game) {
  for (const n of game.world.nebulae) {
    if (!isRevealed(game.sonar, n.x, n.y, n.r * 0.4)) continue;
    const g = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    g.addColorStop(0, 'rgba(' + n.color + ',0.16)');
    g.addColorStop(1, 'rgba(' + n.color + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// DOM panels overlaid on the canvas (index.html): topbar 46px high;
// log panel left 14px, top 58px, width 248px, max-height 48vh;
// bottom bar 52px high (top edge H-66); minimap 180x136 at right/bottom
// 14px (with its label above it). A canvas label must never sit
// half-hidden behind one of them: if its anchor is occluded the label is
// hidden (returns null); otherwise the label is clamped into the visible
// play area. Returns SCREEN coords — labels are drawn in a separate pass
// AFTER the fog of war, so fog can never swallow half a label.
function screenLabel(ctx, game, wx, wy, text) {
  const W = game.viewW;
  const H = game.viewH;
  const cam = game.camera;
  const sx = (wx - cam.x) * cam.zoom + W / 2;
  const sy = (wy - cam.y) * cam.zoom + H / 2;
  const hw = ctx.measureText(text).width / 2;
  const logRight = 262;
  const logBottom = 58 + Math.round(H * 0.48);
  const inLog = sx > 14 && sx < logRight && sy > 58 && sy < logBottom;
  const inTop = sy < 46;
  const inBottom = sy > H - 66 && sy < H - 14 && sx > 14 && sx < W - 212;
  const inMap = sx > W - 194 && sx < W - 14 && sy > H - 172 && sy < H - 14;
  if (inLog || inTop || inBottom || inMap) return null;
  // Win / game-over / pause overlay card (DOM, centered): hide labels whose
  // anchor sits behind it — e.g. the RSV OSPREY label behind the win card.
  if (game.state === 'win' || game.state === 'over' || game.paused) {
    if (sx > W / 2 - 270 && sx < W / 2 + 270 && sy > H / 2 - 190 && sy < H / 2 + 190) return null;
  }
  let lx = Math.max(logRight + hw + 6, Math.min(W - hw - 8, sx));
  if (sy > H - 172) lx = Math.min(lx, W - 194 - hw - 8);
  if (lx - hw < logRight + 2) return null;
  const ly = Math.max(54, Math.min(H - 74, sy));
  return { x: lx, y: ly };
}

// Labels collected during world drawing and rendered after the fog, in
// screen space. Each entry: { wx, wy, lines: [{ text, font, color, dy }] }.
function drawLabels(ctx, game) {
  for (const L of game._labels) {
    ctx.font = L.lines[0].font;
    ctx.textAlign = 'center';
    const pos = screenLabel(ctx, game, L.wx, L.wy, L.lines[0].text);
    if (!pos) continue;
    let y = pos.y;
    for (const line of L.lines) {
      ctx.font = line.font;
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, pos.x, y);
      y += line.dy || 0;
    }
  }
}

function drawPlanet(ctx, game) {
  const p = game.world.planet;
  const v = game._view;
  if (p.x + p.r * 1.6 < v.x0 || p.x - p.r * 1.6 > v.x1 || p.y + p.r * 1.6 < v.y0 || p.y - p.r * 1.6 > v.y1) return;

  const glow = ctx.createRadialGradient(p.x, p.y, p.r * 0.9, p.x, p.y, p.r * 1.55);
  glow.addColorStop(0, 'rgba(90,220,180,0.20)');
  glow.addColorStop(1, 'rgba(90,220,180,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(game.world.planetCanvas, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  const term = ctx.createLinearGradient(p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r);
  term.addColorStop(0, 'rgba(2,6,16,0)');
  term.addColorStop(1, 'rgba(2,6,16,0.55)');
  ctx.fillStyle = term;
  ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
  ctx.restore();

  ctx.strokeStyle = 'rgba(140,255,220,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,255,220,0.14)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r + 6, 0, Math.PI * 2);
  ctx.stroke();

  if (p.detected) {
    game._labels.push({
      wx: p.x, wy: p.y + p.r + 34,
      lines: [
        { text: 'AURELIA — CLASS-M OCEAN WORLD', font: '600 15px ui-monospace, Consolas, monospace', color: 'rgba(123,228,149,0.95)', dy: 20 },
        { text: p.scanned ? 'SURVEYED · LANDING WINDOW OPEN' : 'SCAN IT TO OPEN THE LANDING WINDOW', font: '11px ui-monospace, Consolas, monospace', color: 'rgba(207,233,245,0.75)', dy: 0 },
      ],
    });
  }
}

function signalColor(type) {
  switch (type) {
    case 'wreck': return '#9aa7b5';
    case 'anomaly': return CFG.colors.purple;
    case 'cache': return CFG.colors.amber;
    case 'beacon': return CFG.colors.cyan;
    case 'story': return '#f2f6fa';
    default: return '#ffffff';
  }
}

function drawSignals(ctx, game) {
  const v = game._view;
  for (const s of game.world.signals) {
    if (s.type === 'planet' || !s.detected) continue;
    if (s.x < v.x0 || s.x > v.x1 || s.y < v.y0 || s.y > v.y1) continue;
    const col = signalColor(s.type);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.globalAlpha = s.scanned ? 0.55 : 1;
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 2;
    if (s.type === 'wreck') {
      ctx.rotate(s.id * 0.7);
      ctx.strokeRect(-11, -5, 22, 10);
      ctx.beginPath(); ctx.moveTo(-11, -5); ctx.lineTo(11, 5); ctx.stroke();
    } else if (s.type === 'anomaly') {
      const p = 1 + Math.sin(game.time * 3 + s.id) * 0.18;
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-9 * p, -9 * p, 18 * p, 18 * p);
    } else if (s.type === 'cache') {
      ctx.strokeRect(-9, -9, 18, 18);
      ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.stroke();
    } else if (s.type === 'beacon') {
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.lineTo(0, -12); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -14, 4, 0, Math.PI * 2); ctx.fill();
      const a = game.time * 1.5 + s.id;
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(Math.cos(a) * 22, -14 + Math.sin(a) * 22); ctx.stroke();
    } else if (s.type === 'story') {
      ctx.beginPath();
      ctx.moveTo(13, 0); ctx.lineTo(-9, 7); ctx.lineTo(-5, 0); ctx.lineTo(-9, -7);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = CFG.colors.amber;
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    if (game.camera.zoom >= 0.55) {
      game._labels.push({
        wx: s.x, wy: s.y - 24,
        lines: [{ text: s.name + (s.scanned ? ' ✓' : ''), font: '11px ui-monospace, Consolas, monospace', color: 'rgba(207,233,245,0.85)', dy: 0 }],
      });
    }
  }
}

function drawAsteroids(ctx, game) {
  const v = game._view;
  for (const a of game.world.asteroids) {
    if (a.x + a.r < v.x0 || a.x - a.r > v.x1 || a.y + a.r < v.y0 || a.y - a.r > v.y1) continue;
    const revealed = isRevealed(game.sonar, a.x, a.y, 0);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.globalAlpha = revealed ? 0.9 : 0.16;
    const base = Math.round(120 * a.shade + 40);
    ctx.fillStyle = 'rgb(' + base + ',' + (base + 8) + ',' + (base + 18) + ')';
    ctx.strokeStyle = 'rgba(10,16,26,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i++) {
      const vt = a.verts[i];
      const px = Math.cos(vt.a) * a.r * vt.d;
      const py = Math.sin(vt.a) * a.r * vt.d;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function drawRings(ctx, game) {
  for (const ring of game.sonar.rings) {
    const p = ring.r / ring.max;
    const a = (1 - p) * 0.9 + 0.12;
    ctx.strokeStyle = 'rgba(110,231,255,' + a.toFixed(2) + ')';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(110,231,255,' + (a * 0.25).toFixed(2) + ')';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(110,231,255,0.035)';
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Capital ship (warship), drawn in code: ~210 units long, ~6x the old
// fighter, so the shape and heading read at a glance. Long hull, bridge
// tower, three engine nozzles, side sponsons and antenna masts. Faces
// local +x; the caller rotates by ship.angle. No image assets.
function drawShip(ctx, game) {
  const ship = game.ship;
  if (game.state === 'over') return;
  if (ship.invuln > 0 && Math.floor(game.time * 12) % 2 === 0 && game.state === 'play') return;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);

  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 120);
  glow.addColorStop(0, 'rgba(110,231,255,0.16)');
  glow.addColorStop(1, 'rgba(110,231,255,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 120, 0, Math.PI * 2);
  ctx.fill();

  // Engine flames (behind the hull) — three nozzles, flickering.
  if (ship.thrusting) {
    for (const ey of [-13, 0, 13]) {
      const f = 34 + Math.random() * 22;
      const fg = ctx.createLinearGradient(-116, ey, -116 - f, ey);
      fg.addColorStop(0, 'rgba(255,196,107,0.95)');
      fg.addColorStop(0.6, 'rgba(255,140,80,0.55)');
      fg.addColorStop(1, 'rgba(255,107,107,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-116, ey - 5);
      ctx.lineTo(-116 - f, ey);
      ctx.lineTo(-116, ey + 5);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Side sponsons (fins) under the hull edge.
  ctx.fillStyle = '#7e93a8';
  ctx.strokeStyle = 'rgba(110,231,255,0.5)';
  ctx.lineWidth = 1.5;
  for (const sgn of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(18, sgn * 20);
    ctx.lineTo(-28, sgn * 34);
    ctx.lineTo(-48, sgn * 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Main hull: long hexagonal warship hull.
  const hull = ctx.createLinearGradient(0, -22, 0, 22);
  hull.addColorStop(0, '#d7e2ec');
  hull.addColorStop(0.5, '#aebfce');
  hull.addColorStop(1, '#7e93a8');
  ctx.fillStyle = hull;
  ctx.strokeStyle = CFG.colors.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(105, 0);
  ctx.lineTo(78, -8);
  ctx.lineTo(40, -18);
  ctx.lineTo(-20, -22);
  ctx.lineTo(-70, -20);
  ctx.lineTo(-95, -14);
  ctx.lineTo(-105, -10);
  ctx.lineTo(-105, 10);
  ctx.lineTo(-95, 14);
  ctx.lineTo(-70, 20);
  ctx.lineTo(-20, 22);
  ctx.lineTo(40, 18);
  ctx.lineTo(78, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dorsal spine + panel seams.
  ctx.strokeStyle = 'rgba(10,20,30,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(96, 0);
  ctx.lineTo(-98, 0);
  ctx.stroke();
  const seams = [[40, 17], [-20, 21], [-70, 19]];
  for (const [px, hb] of seams) {
    ctx.beginPath();
    ctx.moveTo(px, -hb);
    ctx.lineTo(px, hb);
    ctx.stroke();
  }

  // Bridge tower: raised deck toward the stern, window strip on its bow face.
  ctx.fillStyle = '#c3d2df';
  ctx.strokeStyle = 'rgba(110,231,255,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-38, -10);
  ctx.lineTo(-52, -10);
  ctx.lineTo(-58, -6);
  ctx.lineTo(-72, -6);
  ctx.lineTo(-72, 6);
  ctx.lineTo(-58, 6);
  ctx.lineTo(-52, 10);
  ctx.lineTo(-38, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = CFG.colors.cyan;
  for (const wy of [-6, 0, 6]) ctx.fillRect(-42, wy - 2, 4, 4);

  // Antenna masts with tip lights.
  ctx.strokeStyle = 'rgba(207,233,245,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-58, -8); ctx.lineTo(-84, -26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-30, -21); ctx.lineTo(-30, -38); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-30, 21); ctx.lineTo(-30, 38); ctx.stroke();
  ctx.fillStyle = '#ff6b6b';
  ctx.beginPath(); ctx.arc(-84, -26, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = CFG.colors.cyan;
  ctx.beginPath(); ctx.arc(-30, -38, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-30, 38, 2, 0, Math.PI * 2); ctx.fill();

  // Three engine nozzles at the stern.
  for (const ey of [-13, 0, 13]) {
    ctx.fillStyle = '#3a4c5e';
    ctx.strokeStyle = 'rgba(110,231,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-118, ey - 5, 14, 10);
    ctx.strokeRect(-118, ey - 5, 14, 10);
    ctx.fillStyle = 'rgba(255,196,107,0.9)';
    ctx.beginPath();
    ctx.arc(-118, ey, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Running lights: cyan at the bow, amber at the stern quarters.
  ctx.fillStyle = CFG.colors.cyan;
  ctx.beginPath(); ctx.arc(100, 0, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = CFG.colors.amber;
  ctx.beginPath(); ctx.arc(-95, -12, 2, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(-95, 12, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSalvageBeam(ctx, game) {
  const beam = game.beam;
  if (!beam) return;
  // Pure function of beam.t, so a frozen shot frame renders mid-beam.
  const p = Math.min(1, beam.t / beam.dur);
  const fade = p < 0.15 ? p / 0.15 : 1 - Math.max(0, (p - 0.7) / 0.3);
  const ship = game.ship;
  const nx = ship.x + Math.cos(ship.angle) * 100; // ship nose
  const ny = ship.y + Math.sin(ship.angle) * 100;
  const dx = nx - beam.x;
  const dy = ny - beam.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;

  // Wide amber glow, then a bright core.
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,196,107,' + (0.16 * fade).toFixed(3) + ')';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(beam.x, beam.y);
  ctx.lineTo(nx, ny);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,196,107,' + (0.75 * fade).toFixed(3) + ')';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(beam.x, beam.y);
  ctx.lineTo(nx, ny);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,240,200,' + (0.9 * fade).toFixed(3) + ')';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(beam.x, beam.y);
  ctx.lineTo(nx, ny);
  ctx.stroke();

  // Streaming motes, wreck -> ship: position is a deterministic function
  // of beam.t, so the stream reads as motion in play and as a frozen
  // mid-stream frame in a screenshot.
  const N = 16;
  for (let i = 0; i < N; i++) {
    const f = ((i / N) + p * 1.4) % 1;
    const bx = beam.x + dx * f + px * Math.sin((i * 2.7 + p * 9)) * 7;
    const by = beam.y + dy * f + py * Math.sin((i * 2.7 + p * 9)) * 7;
    const a = (0.35 + 0.65 * f) * fade;
    ctx.fillStyle = 'rgba(255,214,140,' + a.toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(bx, by, 2.5 + f * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glow at both ends: the wreck giving up salvage, the nose taking it in.
  const g1 = ctx.createRadialGradient(beam.x, beam.y, 0, beam.x, beam.y, 46);
  g1.addColorStop(0, 'rgba(255,196,107,' + (0.5 * fade).toFixed(3) + ')');
  g1.addColorStop(1, 'rgba(255,196,107,0)');
  ctx.fillStyle = g1;
  ctx.beginPath();
  ctx.arc(beam.x, beam.y, 46, 0, Math.PI * 2);
  ctx.fill();
  const g2 = ctx.createRadialGradient(nx, ny, 0, nx, ny, 30);
  g2.addColorStop(0, 'rgba(255,240,200,' + (0.6 * fade).toFixed(3) + ')');
  g2.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.arc(nx, ny, 30, 0, Math.PI * 2);
  ctx.fill();
}

function drawScanArc(ctx, game) {
  const scan = game.scan;
  if (!scan) return;
  const s = scan.sig;
  ctx.strokeStyle = CFG.colors.cyan;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r + 16, -Math.PI / 2, -Math.PI / 2 + scan.progress * Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(110,231,255,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(s.x, s.y, s.r + 16, 0, Math.PI * 2);
  ctx.stroke();
  game._labels.push({
    wx: s.x, wy: s.y - s.r - 26,
    lines: [{ text: 'SCANNING…', font: '11px ui-monospace, Consolas, monospace', color: 'rgba(110,231,255,0.95)', dy: 0 }],
  });
}

// Fog of war: a half-resolution offscreen canvas, filled dark, with holes
// punched where sonar has revealed the sector. HUD is DOM, so it stays clear.
function drawFog(ctx, game, W, H) {
  const k = 0.5;
  if (!fogCanvas || fogW !== W || fogH !== H) {
    fogCanvas = document.createElement('canvas');
    fogCanvas.width = Math.max(2, Math.round(W * k));
    fogCanvas.height = Math.max(2, Math.round(H * k));
    fogW = W;
    fogH = H;
  }
  const f = fogCanvas.getContext('2d');
  f.setTransform(1, 0, 0, 1, 0, 0);
  f.clearRect(0, 0, fogCanvas.width, fogCanvas.height);
  f.fillStyle = 'rgba(2,5,13,0.975)';
  f.fillRect(0, 0, fogCanvas.width, fogCanvas.height);
  f.globalCompositeOperation = 'destination-out';
  const cam = game.camera;
  const punch = (wx, wy, wr) => {
    const sx = ((wx - cam.x) * cam.zoom + W / 2) * k;
    const sy = ((wy - cam.y) * cam.zoom + H / 2) * k;
    const r = wr * cam.zoom * k;
    if (sx < -r || sy < -r || sx > fogCanvas.width + r || sy > fogCanvas.height + r) return;
    const g = f.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.9)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    f.fillStyle = g;
    f.beginPath();
    f.arc(sx, sy, r, 0, Math.PI * 2);
    f.fill();
  };
  for (const d of game.sonar.discs) punch(d.x, d.y, d.r);
  punch(game.ship.x, game.ship.y, 230);
  // Once AURELIA is detected, the whole world is lit: the goal must never
  // sit half in fog, or the cover reads as a damaged planet.
  const P = game.world.planet;
  if (P.detected) punch(P.x, P.y, P.r * 1.05);
  f.globalCompositeOperation = 'source-over';
  ctx.drawImage(fogCanvas, 0, 0, W, H);
}

export function drawMinimap(mctx, game, W, H) {
  const MW = 180;
  const MH = 136;
  const sx = MW / CFG.world.w;
  const sy = MH / CFG.world.h;
  mctx.clearRect(0, 0, MW, MH);
  mctx.fillStyle = '#04101d';
  mctx.fillRect(0, 0, MW, MH);
  mctx.fillStyle = 'rgba(110,231,255,0.28)';
  for (const d of game.sonar.discs) {
    mctx.fillRect(d.x * sx - 1, d.y * sy - 1, 2, 2);
  }
  for (const s of game.world.signals) {
    if (!s.detected) continue;
    mctx.fillStyle =
      s.type === 'planet' ? CFG.colors.green :
      s.type === 'beacon' ? CFG.colors.cyan :
      s.type === 'cache' ? CFG.colors.amber :
      s.type === 'anomaly' ? CFG.colors.purple : '#9aa7b5';
    const r = s.type === 'planet' ? 5 : 2.5;
    mctx.beginPath();
    mctx.arc(s.x * sx, s.y * sy, r, 0, Math.PI * 2);
    mctx.fill();
  }
  const cam = game.camera;
  const vw = (W || 1280) / cam.zoom;
  const vh = (H || 800) / cam.zoom;
  // Clamp the viewport rect inside the minimap: the camera can sit near a
  // world edge (title screen spawns at x=320), which used to push the rect
  // half off-canvas.
  const rw = Math.min(vw * sx, MW);
  const rh = Math.min(vh * sy, MH);
  const rx = Math.max(0, Math.min(MW - rw, (cam.x - vw / 2) * sx));
  const ry = Math.max(0, Math.min(MH - rh, (cam.y - vh / 2) * sy));
  mctx.strokeStyle = 'rgba(255,255,255,0.35)';
  mctx.lineWidth = 1;
  mctx.strokeRect(rx, ry, rw, rh);
  const sh = game.ship;
  mctx.save();
  mctx.translate(sh.x * sx, sh.y * sy);
  mctx.rotate(sh.angle);
  mctx.fillStyle = '#ffffff';
  mctx.beginPath();
  mctx.moveTo(7, 0);
  mctx.lineTo(-5, 4.5);
  mctx.lineTo(-5, -4.5);
  mctx.closePath();
  mctx.fill();
  mctx.restore();
}
