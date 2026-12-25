// Dino Stomp (cfg.mode 'stomp'): 90 seconds and you are the dinosaur. No aiming, no selecting: walk into houses and they fall.
// You choose the city (cfg.build: size, kind, army), it fights back, you grow six times. Being knocked over costs time, never points.
// State: sim.stomp, plain values only, saved with the match. Deterministic: sim.rnd() only. Commands: stomp {x, z}, sroar, stail, sfire.
import { UNITS, BUILDINGS, AGE_PROJ } from './data.js';
import { arenaUnits } from './modes.js';
import { setOrder } from './units.js';
import { kill } from './combat.js';

export const STOMP = { TIME: 900, WINDOW: 25, RING: 34, PITCH: 5, EXTRA: 300, IDLE: 40 }; // EXTRA: most bonus time a round can earn. IDLE: the clock waits this long for the first move
const ACC = 18, VMAX = 11, BRK = 24, TURN = 4, DT = .1, STEP = .05; // 18 u/s², 11 u/s top, 24 u/s² brake, 4 rad/s turn; STEP = ground per tick per point of speed (5.5 tiles a second)
export const TIERS = [1, 1.2, 1.42, 1.68, 1.98, 2.3], GROW = [8, 24, 50, 85, 130], NAMES = ['Hatchling', 'Troublemaker', 'Fire breather', 'Tower toppler', 'City crusher', 'Titan'], FIRE_AT = 2;
const TOUGH = [0, 45, 95, 270, 560, 560], BITE = [30, 36, 43, 51, 60, 70]; // a building's strength by its width; what the dinosaur does to it every tick
export const CD = { roar: 90, tail: 70, fire: 170 }, FIRE = 28;
export const metres = S => Math.round(S.scale * 14), size = S => 1.15 * S.scale; // size: how big the model is drawn, and the body with it

// ---- the city builder
export const SIZES = [{ n: 'Small', r: 3.2, N: 72 }, { n: 'Big', r: 4.3, N: 88 }, { n: 'Huge', r: 5.35, N: 100 }], ARMY = [{ n: 'None', m: .5 }, { n: 'Normal', m: 1 }, { n: 'Fierce', m: 1.5 }];
export const KINDS = {
  mix: ['house', 'house', 'storehouse', 'farm', 'market', 'park', 'tower', 'barracks', 'range', 'stable', 'siege', 'castle', 'mill', 'sawmill', 'hospital', 'bank', 'apartments', 'apartments', 'factory', 'stadium', 'solar', 'windturbine', 'datacenter', 'funfair', 'steelworks', 'refinery', 'coalplant', 'nuclear', 'fusion', 'vfarm', 'fabricator'],
  homes: ['house', 'house', 'house', 'house', 'park', 'farm', 'market', 'mill', 'hospital', 'apartments'],
  centre: ['house', 'bank', 'bank', 'market', 'lab', 'hospital', 'apartments', 'apartments', 'apartments', 'apartments', 'apartments', 'stadium', 'datacenter', 'datacenter', 'vfarm', 'vfarm', 'vfarm'],
  works: ['storehouse', 'storehouse', 'house', 'mill', 'sawmill', 'siege', 'refinery', 'factory', 'factory', 'steelworks', 'coalplant', 'nuclear', 'windturbine', 'solar', 'fabricator', 'fusion'],
  fort: ['house', 'barracks', 'range', 'stable', 'tower', 'tower', 'castle', 'castle', 'siege', 'sam', 'teslatower', 'lasertower'],
  fun: ['house', 'park', 'park', 'market', 'funfair', 'funfair', 'funfair', 'stadium', 'stadium']
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (v, L, d) => (v in L ? v : d);
export function stompCfg(age, biome, seed, b = {}) {
  const build = { size: pick(b.size, SIZES, 0), kind: pick(b.kind, KINDS, 'mix'), army: pick(b.army, ARMY, 1) };
  return { mode: 'stomp', build, map: 'arena', size: SIZES[build.size].N, biome, seed, startAge: clamp(age | 0, 0, 7), maxAge: 7, startRes: 'normal', reveal: true, victory: 'sandbox', crates: false, popCap: 400, players: [{ human: true, team: 0 }, { team: 1 }] };
}
const opt = sim => sim.cfg.build || { size: 0, kind: 'mix', army: 1 };
const gap = (b, x, z) => { const s = b.s / 2; return Math.hypot(Math.max(Math.abs(b.x - x) - s, 0), Math.max(Math.abs(b.z - z) - s, 0)); };
const clear = (sim, tx, tz, s) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const c = (tz + j) * sim.N + tx + i; if (c < 0 || c >= sim.N * sim.N || sim.pass[c]) return false; const e = sim.cell[c] && sim.ents.get(sim.cell[c]); if (e) { if (e.k !== 'r') return false; sim.removeRes(e); } } return true; };
function put(sim, type, tx, tz) { const d = BUILDINGS[type]; if (!clear(sim, tx, tz, d.s)) return 0; const b = sim.addBuilding(type, 1, tx, tz, true); b.mhp = b.hp = Math.round(TOUGH[d.s] * (1 + sim.stomp.city * .4)); return 1; }

export function startStomp(sim) {
  const c = sim.N / 2, r0 = SIZES[opt(sim).size].r * STOMP.PITCH;
  sim.stomp = { t: STOMP.TIME, on: 0, phase: 'play', x: c, z: c + r0, dx: 0, dz: -1, yaw: Math.PI, v: 0, score: 0, combo: 0, ct: -99, best: 0, n: 0, units: 0, tier: 0, scale: 1, sz: 1.15, psz: 1.15, power: 1, cd: { roar: 0, tail: 0, fire: 0 }, foot: 0, feet: 0, hp: 100, hurtT: -99, stun: 0, safe: 0, kos: 0, bite: -99, hitT: -99, slowT: 0, shellT: 120, shells: [], waveT: 90, fire: 0, gold: 0, goldT: 60, extra: 0, city: 0, left: 0, rebuild: 0, total: 0, wait: 0, up: 0, intro: 0 };
  for (const p of sim.players) p.home = { x: c, z: c };
  const S = sim.stomp, w = sim.walker(1); // the south edge of the city, on dry walkable ground: the first house is two seconds away
  newCity(sim); S.gk = Math.max(1, Math.round(Math.sqrt(S.total / 91) * 100) / 100);
  for (let r = Math.round(r0) + 4; r >= 4; r--) for (let k = 0; k <= 6; k++) for (const g of k ? [1, -1] : [0]) {
    const x = c + g * k * 1.5, z = c + r, i = (z | 0) * sim.N + (x | 0); if (Math.hypot(x - c, z - c) > STOMP.RING - 3 || !free(sim, x, z) || !w(i) || sim.cell[i]) continue;
    S.x = x; S.z = z; S.px = x; S.pz = z; S.pyaw = S.yaw; return;
  }
}
export function newCity(sim) { // complete buildings owned by player 1 (a prop, never a rival), and the troops between them
  const S = sim.stomp, B = opt(sim), R = SIZES[B.size].r, m = Math.ceil(R), c = sim.N / 2 | 0, age = Math.min(sim.cfg.maxAge, sim.cfg.startAge + S.city); sim.players[1].age = age;
  for (const u of sim.units) if (!u.dead) { u.dead = 1; sim.ents.delete(u.id); } sim.units = sim.units.filter(u => !u.dead);
  const ok = KINDS[B.kind].filter(k => { const d = BUILDINGS[k]; return d.age <= age && d.s <= 4; }), bag = []; let plants = 0; if (B.kind === 'centre' && age > 2) while (ok.includes('house')) ok.splice(ok.indexOf('house'), 1);
  for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
    if (Math.hypot(i, j) > R) continue; const x = c + i * STOMP.PITCH - 2, z = c + j * STOMP.PITCH - 2; if (S.city && Math.hypot(x + 2 - S.x, z + 2 - S.z) < 5) continue; /* not on top of the dinosaur */
    if (!bag.length) bag.push(...ok); let k = bag.splice(sim.rnd() * bag.length | 0, 1)[0]; if (BUILDINGS[k].melt && ++plants > 2) k = 'house';
    if (!i && !j && age && B.kind !== 'fun') k = 'castle'; const s = BUILDINGS[k].s;
    if (s === 1) { for (const [a, b] of [[0, 0], [3, 0], [0, 3], [3, 3]]) put(sim, k, x + a, z + b); continue; }
    if (s === 2) { const one = k !== 'house' && k !== 'storehouse'; for (const [a, b] of [[0, 0], [2, 0], [0, 2], [2, 2]]) put(sim, one && a !== b ? 'house' : k, x + a, z + b); continue; }
    put(sim, k, x + (4 - s >> 1), z + (4 - s >> 1));
  }
  troops(sim, [6, 9, 14][B.army], 1); S.total = sim.blds.length; S.left = S.total; S.gold = 0; S.goldT = 60; sim.refresh(); sim.bldVer++; sim.emit('scity', { n: S.city, age });
}
function troops(sim, n, inside) { // in the streets at first, later from the edge of the map
  const S = sim.stomp, c = sim.N / 2, age = sim.players[1].age, fierce = opt(sim).army > 1, w = sim.walker(1); let air = sim.units.filter(u => UNITS[u.type].fly).length;
  const L = arenaUnits(age).filter(k => { const d = UNITS[k]; return d.age >= age - 2 && (!d.fly || (fierce && d.fly === 'hover' && k !== 'mothership')); }); if (!L.length) return;
  for (let i = 0; i < 90 && n > 0; i++) {
    const a = sim.rnd() * 6.283, r = inside ? 4 + sim.rnd() * (SIZES[opt(sim).size].r * 5) : Math.min(STOMP.RING, c - 7) - 1, x = c + Math.cos(a) * r, z = c + Math.sin(a) * r, k = L[sim.rnd() * L.length | 0], f = UNITS[k].fly;
    if (!sim.inMap(x, z) || Math.hypot(x - S.x, z - S.z) < 7 || (f && air > 2)) continue; const q = (z | 0) * sim.N + (x | 0); if (!f && (!w(q) || sim.cell[q])) continue;
    const u = sim.addUnit(k, 1, x, z); u.st = 'pas'; u.tgt = 0; n--; if (f) air++;
  }
}

// ---- the dinosaur. It is not a unit: brains, god, army and victory logic never see it.
function free(sim, x, z) { // may it stand here? Its size does not matter, so growing can never lock it in
  if (!sim.inMap(x, z)) return false; const N = sim.N;
  for (let k = 0; k < 8; k++) { const a = k * .785, X = (x + Math.cos(a) * 1.6) | 0, Z = (z + Math.sin(a) * 1.6) | 0; if (X < 0 || Z < 0 || X >= N || Z >= N || sim.pass[Z * N + X]) return false; }
  return true;
}
function move(sim, S, c, hold) {
  if (S.up) {
    const L = Math.hypot(S.dx, S.dz) || 1, want = Math.atan2(S.dx / L, S.dz / L); let d = want - S.yaw;
    while (d > Math.PI) d -= 6.2832; while (d < -Math.PI) d += 6.2832; const m = TURN * DT * (S.fire ? .6 : 1); S.yaw += clamp(d, -m, m);
    S.v = Math.min(VMAX, S.v + ACC * DT);
  } else if (S.v > 0) S.v = Math.max(0, S.v - BRK * DT);
  if (S.v <= 0) return;
  const k = S.v * STEP * (1 + .09 * S.tier) * hold * (S.slowT > 0 ? .6 : 1), dx = Math.sin(S.yaw) * k, dz = Math.cos(S.yaw) * k, x0 = S.x, z0 = S.z;
  const ok = (x, z) => free(sim, x, z) && Math.hypot(x - c, z - c) <= STOMP.RING;
  if (ok(S.x + dx, S.z + dz)) { S.x += dx; S.z += dz; }
  else if (Math.abs(dx) > 1e-9 && ok(S.x + dx, S.z)) S.x += dx; // slide along the coast
  else if (Math.abs(dz) > 1e-9 && ok(S.x, S.z + dz)) S.z += dz;
  else S.v = 0;
  S.foot += Math.hypot(S.x - x0, S.z - z0) / (2.03 * S.sz) * Math.PI; // the legs follow the ground, so the feet never slide
  if (Math.floor(S.foot / Math.PI + .5) !== S.feet) { S.feet = Math.floor(S.foot / Math.PI + .5); const s = S.feet % 2 ? .55 : -.55; sim.emit('stomp', { x: S.x + (Math.sin(S.yaw) * .9 - Math.cos(S.yaw) * s) * S.sz, z: S.z + (Math.cos(S.yaw) * .9 + Math.sin(S.yaw) * s) * S.sz, s: S.sz }); }
}
function smash(sim, b, dmg) { if (b.dead) return; b.hp -= dmg; b.hit = sim.tick; if (b.hp <= 0) kill(sim, b, b.p); }
function begin(sim) { const S = sim.stomp; if (!S.on) { S.on = 1; sim.emit('sgo', {}); } }
const more = (S, n) => { const k = Math.min(n, STOMP.EXTRA - S.extra); S.extra += k; S.t += k; return Math.round(k / 10); };

export function updateStomp(sim) { // every tick, and the only place the clock moves
  const S = sim.stomp; if (!S) return; S.px = S.x; S.pz = S.z; S.pyaw = S.yaw; S.psz = S.sz; /* last tick's spot, so the renderer can blend between ticks */ if (S.phase === 'done' || S.on < 0) return; /* after the card, and while the city is only being shown, nothing moves or scores */
  const T = sim.tick, c = sim.N / 2, B = opt(sim), out = S.stun > T; S.sz += clamp(size(S) - S.sz, 0, .05);
  if (!S.on) { if (T >= STOMP.IDLE) begin(sim); else if (!S.up) return; else begin(sim); }
  if (S.combo && T - S.ct >= STOMP.WINDOW) S.combo = 0;
  for (const k in S.cd) if (S.cd[k] > 0) S.cd[k]--; if (S.slowT > 0) S.slowT--; if (S.stun === T) { S.hp = 100; S.safe = T + 25; sim.emit('sup', { x: S.x, z: S.z }); }
  if (S.t > 0) { S.t--; if (S.t === 100) sim.emit('slast', {}); }
  if (!sim.blds.length) { if (S.rebuild > 0) { if (--S.rebuild === 0) newCity(sim); } else { const pts = 2500 * (S.city + 1); S.score += pts; S.city++; S.rebuild = 14; const s = more(S, 50); sim.emit('sflat', { n: S.city, pts, s, x: S.x, z: S.z }); } }
  // it tramples with its body and with its chest, and chews its way through what does not fall at once
  let hold = 1; if (!out) {
    const R = .5 + .85 * S.sz, hx = S.x + Math.sin(S.yaw) * S.sz * 1.15, hz = S.z + Math.cos(S.yaw) * S.sz * 1.15;
    for (const b of [...sim.blds]) if (!b.dead && (gap(b, S.x, S.z) < R || gap(b, hx, hz) < R * .8)) { smash(sim, b, BITE[S.tier]); if (!b.dead) { hold = .3; S.bite = T; } }
    for (const u of [...sim.units]) if (!u.dead && (!UNITS[u.type].fly || S.tier > 2) && (Math.hypot(u.x - S.x, u.z - S.z) < R || Math.hypot(u.x - hx, u.z - hz) < R * .8)) kill(sim, u, 1);
    move(sim, S, c, hold);
  } else S.v = 0;
  if (S.fire > 0) { S.fire--; if (!out) burn(sim, S); }
  gold(sim, S, T); fight(sim, S, T, B, out);
  if (T - S.hurtT > 30 && !out) S.hp = Math.min(100, S.hp + .4);
  if (S.t <= 0) { if (S.shells.length) { S.wait++; return; } /* wait for the last shell, at most 14 ticks */ S.phase = 'done'; S.shells.length = 0; S.fire = 0; for (const q of sim.projs) q.dn = 0; if (!sim.over) sim.win(0, 'Time!'); sim.emit('sover', { score: S.score, n: S.n, best: S.best }); }
}

// ---- one building in the city shines: knock it down for three extra seconds and fresh powers
function gold(sim, S, T) {
  if (S.gold) return; if (--S.goldT > 0 || sim.blds.length < 4) return;
  const L = sim.blds.filter(b => b.s > 1 && Math.hypot(b.x - S.x, b.z - S.z) > 7), N = L.length ? L : sim.blds, b = N.map(b => [Math.hypot(b.x - S.x, b.z - S.z) + sim.rnd() * 8, b]).sort((a, b) => a[0] - b[0])[0][1]; S.gold = b.id; sim.emit('sgold', { x: b.x, z: b.z });
}

// ---- the city fights back: marked shells to walk away from, and shots that sting whoever stands still
function hurtMe(sim, S, n) {
  const T = sim.tick; if (S.phase !== 'play' || S.stun > T || S.safe > T) return; S.hp -= n; S.hurtT = T;
  if (S.hp <= 0) { S.hp = 0; S.kos++; S.stun = T + 20; S.combo = 0; S.v = 0; S.fire = 0; sim.emit('sko', { x: S.x, z: S.z }); }
}
function shoot(sim, S, s, k, y) { // only for show until it lands: a shot flies to where the dinosaur was
  const d = Math.hypot(S.x - s.x, S.z - s.z), dur = clamp(d / ({ arrow: 13, crossbow: 13, boulder: 8, bomb: 9, beam: 60 }[k] || 16), .2, 1.2), a = Math.atan2(S.x - s.x, S.z - s.z), y1 = 1.7 * S.sz, id = sim.nextId++;
  if (s.k === 'u') { s.dir = a; s.tur = a; } else s.dir = Math.atan2(S.z - s.z, S.x - s.x); s.atkT = sim.tick;
  sim.projs.push({ k, p: 1, sid: s.id, tid: 0, x: s.x, z: s.z, y: Math.max(0, sim.height(s.x, s.z)) + y, tx: S.x, tz: S.z, y1, t: 0, dur, arc: k === 'arrow' || k === 'farrow' ? d * .12 : k === 'bomb' || k === 'boulder' ? d * .3 : 0, atk: 0, dt: 'bomb', spl: 0, air: false, id, r: sim.rnd(), dn: s.k === 'u' && UNITS[s.type].cls !== 'inf' ? 2.6 : 1.4 });
  sim.emit('fire', { x: s.x, z: s.z, y, k, d: a, tx: S.x, tz: S.z, y1, u: s.type });
}
function fight(sim, S, T, B, out) {
  for (const q of sim.projs) if (q.dn && q.t + .15 >= q.dur) { if (Math.hypot(q.tx - S.x, q.tz - S.z) < .55 + .5 * S.sz) hurtMe(sim, S, q.dn * (B.army > 1 ? 2 : 1)); q.dn = 0; }
  for (let i = S.shells.length - 1; i >= 0; i--) {
    const q = S.shells[i]; if (q.t < 14) q.t++; if (T <= q.at) continue; S.shells.splice(i, 1);
    const hit = Math.hypot(S.x - q.tx, S.z - q.tz) < 3.5 && T - S.hitT > 10 && S.safe <= T;
    if (hit) { S.combo = 0; S.slowT = 3; S.hitT = T; hurtMe(sim, S, 26); } // it breaks the combo and hurts; no points are ever taken away
    for (const b of [...sim.blds]) if (gap(b, q.tx, q.tz) < 2.6) smash(sim, b, 260); // their own shells hit their own houses
    sim.emit('shell', { ph: hit ? 'hit' : 'miss', x: q.tx, z: q.tz, r: 3.5 });
  }
  if (!B.army) { for (const u of sim.units) if (!u.dead) stroll(sim, S, u, T); return; }
  if (--S.shellT <= 0 && S.t > 0) { // from 12 s: slow shells, each with a red ring
    S.shellT = B.army > 1 ? 26 : 50; const L = [...sim.units.filter(u => !u.dead), ...sim.blds.filter(b => b.s > 2)];
    if (S.shells.length < (B.army > 1 ? 6 : 4) && L.length && !out) { const u = L[sim.rnd() * L.length | 0], lead = B.army > 1 && sim.rnd() < .5 ? S.v * STEP * 9 : 0, tx = S.x + Math.sin(S.yaw) * lead, tz = S.z + Math.cos(S.yaw) * lead; S.shells.push({ x: u.x, z: u.z, tx, tz, t: 0, at: T + 14 }); sim.emit('shell', { ph: 'warn', x: u.x, z: u.z, tx, tz, r: 3.5 }); }
  }
  if (--S.waveT <= 0) { S.waveT = B.army > 1 ? 60 : 90; const n = Math.min(4 + S.tier + B.army, (B.army > 1 ? 30 : 20) - sim.units.length); if (n > 0) troops(sim, n, 0); }
  let air = sim.projs.length; const far = S.on > 0 && T > 30, k0 = AGE_PROJ[sim.players[1].age], most = B.army > 1 ? 18 : 12;
  for (const u of sim.units) { if (u.dead) continue; u.tgt = 0; stroll(sim, S, u, T); if (u.emp > T) continue; const d = Math.hypot(u.x - S.x, u.z - S.z), U = UNITS[u.type]; if (far && d < 12 && d > 2 && (T + u.id * 7) % 24 === 0 && air < most) { air++; shoot(sim, S, u, U.proj && U.proj !== 'arc' && U.proj !== 'flame' ? U.proj : k0, U.fly ? 4 : .8); } }
  if (far) for (const b of sim.blds) if ((b.type === 'tower' || b.type === 'castle') && (T + b.id * 5) % 26 === 0 && air < most && Math.hypot(b.x - S.x, b.z - S.z) < 10) { air++; shoot(sim, S, b, k0, b.type === 'castle' ? 4 : 3.2); }
}
function stroll(sim, S, u, T) { // troops keep a little distance and run when it comes close
  if ((T + u.id * 7) % 14) return; const d = Math.hypot(u.x - S.x, u.z - S.z), run = d < 3.5 + S.sz, a = Math.atan2(u.x - S.x, u.z - S.z) + (sim.rnd() - .5) * (run ? .8 : 1.6), r = run ? d + 5 : 5 + S.sz * 1.4;
  if (run || d > r + 2) { u.q = []; setOrder(u, { t: 'move', x: clamp(S.x + Math.sin(a) * r, 3, sim.N - 3), z: clamp(S.z + Math.cos(a) * r, 3, sim.N - 3), run: 1 }); }
}

// ---- points and growing
export const mult = S => Math.min(5, 1 + (S.combo / 5 | 0));
const step = (S, i) => Math.round(GROW[i] * (S.gk || 1)); // the steps fit the size of the city you chose
export const growth = S => { const a = S.tier ? step(S, S.tier - 1) : 0, b = S.tier < GROW.length ? step(S, S.tier) : undefined; return b === undefined ? 1 : clamp((S.n - a) / (b - a), 0, 1); }; // 0..1 on the way to the next size
export const flat = S => S.total ? Math.floor((1 - S.left / S.total) * 100) : 0; // how much of this city is down, in percent
export function stomped(sim, e) { // called from kill() for every death
  const S = sim.stomp; if (!S || S.phase === 'done' || e.p === 0) return;
  S.combo = sim.tick - S.ct < STOMP.WINDOW ? S.combo + 1 : 1; S.ct = sim.tick; S.best = Math.max(S.best, S.combo); S.bite = sim.tick;
  const m = mult(S) * ARMY[opt(sim).army].m;
  if (e.k === 'b') {
    const g = e.id === S.gold; S.n++; S.left = Math.max(0, S.left - 1); const pts = Math.round(60 * Math.pow(e.s, 1.35) * m) * (g ? 5 : 1); S.score += pts; sim.emit('spts', { x: e.x, z: e.z, n: pts, m, b: e.s });
    if (g) { S.gold = 0; S.goldT = 130; S.cd.roar = S.cd.tail = S.cd.fire = 0; S.hp = 100; sim.emit('sgot', { x: e.x, z: e.z, s: more(S, 30), n: pts }); }
    let t = 0; while (t < GROW.length && S.n >= step(S, t)) t++;
    if (t > S.tier) { S.tier = t; S.scale = TIERS[t]; S.power = 1 + .2 * t; S.hp = 100; S.safe = Math.max(S.safe, sim.tick + 12); sim.emit('sbig', { tier: t, scale: S.scale, x: S.x, z: S.z }); }
  } else { const pts = Math.round((UNITS[e.type].cls === 'inf' ? 20 : 60) * m); S.units++; S.score += pts; S.hp = Math.min(100, S.hp + 6); sim.emit('spts', { x: e.x, z: e.z, n: pts, m }); }
}

// ---- powers
const inCone = (S, x, z, r, w = .5) => { const dx = x - S.x, dz = z - S.z, d = Math.hypot(dx, dz) || 1; return d <= r && (dx * Math.sin(S.yaw) + dz * Math.cos(S.yaw)) / d >= w; };
const ready = (sim, k) => { const S = sim.stomp; if (!S || S.phase === 'done' || S.cd[k] > 0 || S.stun > sim.tick) return false; begin(sim); S.cd[k] = CD[k]; return S; };
export function roar(sim) { // 120° cone: buildings fall, soldiers fly, the rest is stunned, shells in the air are blown away
  const S = ready(sim, 'roar'); if (!S) return false; const r = 5.5 + 3 * S.scale, dmg = 150 * S.power;
  for (const b of [...sim.blds]) if (gap(b, S.x, S.z) <= r && inCone(S, b.x, b.z, r + b.s)) smash(sim, b, dmg);
  for (const u of [...sim.units]) if (!u.dead && inCone(S, u.x, u.z, r)) { if (UNITS[u.type].cls === 'inf') kill(sim, u, 1); else { u.emp = sim.tick + 30; u.tgt = 0; } }
  S.shells = S.shells.filter(q => !(inCone(S, q.x, q.z, r) || inCone(S, q.tx, q.tz, r))); for (const q of sim.projs) q.dn = 0;
  S.roarT = sim.tick; sim.emit('roar', { x: S.x, z: S.z, r, yaw: S.yaw }); return true;
}
export function tail(sim) { // a sweep all round
  const S = ready(sim, 'tail'); if (!S) return false; const r = 1 + 2.4 * S.scale, dmg = 190 * S.power;
  for (const b of [...sim.blds]) if (gap(b, S.x, S.z) < r) smash(sim, b, dmg);
  for (const u of [...sim.units]) if (!u.dead && Math.hypot(u.x - S.x, u.z - S.z) < r) kill(sim, u, 1);
  S.tailT = sim.tick; sim.emit('stail', { x: S.x, z: S.z, r }); return true;
}
export function fire(sim) { // three seconds of flames, while you keep walking
  if (sim.stomp.tier < FIRE_AT) return false; const S = ready(sim, 'fire'); if (!S) return false; S.fire = FIRE; sim.emit('sfire', { x: S.x, z: S.z }); return true;
}
export const reach = S => 4 + 3.4 * S.scale;
function burn(sim, S) {
  const r = reach(S), d = 11 * S.power; for (const b of [...sim.blds]) if (gap(b, S.x, S.z) <= r && inCone(S, b.x, b.z, r + b.s, .86)) smash(sim, b, d);
  for (const u of [...sim.units]) if (!u.dead && inCone(S, u.x, u.z, r, .86)) kill(sim, u, 1);
}
export function stompCmd(sim, p, c) { // every action goes through sim.cmd. x, z is a direction, not a place; no direction means stop
  const S = sim.stomp, P = sim.players[p]; if (!S || !P || !P.alive || p !== 0) return false;
  const k = { sroar: 'roar', stail: 'tail', sfire: 'fire' }[c.c] || c.k;
  if (k === 'show') { if (sim.tick > 1) return false; S.on = -1; return true; } // the city builder only looks at it
  if (k === 'roar') return roar(sim); if (k === 'tail') return tail(sim); if (k === 'fire') return fire(sim);
  if (S.phase === 'done') return false; const x = +c.x, z = +c.z;
  if (!Number.isFinite(x) || !Number.isFinite(z) || (!x && !z)) { S.up = 0; return true; }
  const L = Math.hypot(x, z); S.dx = x / L; S.dz = z / L; S.up = 1; return true;
}
