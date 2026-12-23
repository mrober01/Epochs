// Last Stand (cfg.mode 'stand'): hold the Town Center against waves from every side. Player 0 = you, player 1 = the Horde (no base, no brain).
// Loop: calm countdown -> wave -> all dead: survivors re-equipped, pick 1 of 3 perks and stay in this age or move up -> calm. State is in sim.stand (saved).
// Also: supply crates for all normal games (sim.crates).
import { UNITS, BUILDINGS, DIFFS } from './data.js';
import { arenaUnits, price } from './modes.js';
import { setOrder } from './units.js';
import { TWISTS } from './daily.js';
import { soldiersOf } from './review.js';

export const WAVES = 12;
const CALM = 300, FIRST = 450, LIMIT = 1500; // ticks: pause between waves, before the first one, and the longest a wave may hold up the next
const BUDGET = [190, 300, 520, 850, 1700, 2300, 3700, 4800], HARD = [.6, 1.1, 1.6, 2.1], GROW = [0, .025, .075, .13];
const BOSS = ['king', 'king', 'king', 'general', 'tank', 'robotank', 'mech', 'titan'], BOSS_HP = [1.2, 1.6, 2.6, 3, 4, 5, 3.5, 1.6];

// what a perk does, in one short line. f(sim, P). pow = a one-shot power you aim yourself.
export const PERKS = {
  squad: { i: '🪖', n: 'Reinforcements', d: 'Eight fresh soldiers join you now', f: (s, P) => army(s, P, 8) },
  hero: { i: '👑', n: 'A hero arrives', d: 'A hero who makes nearby troops stronger', ok: (s, P) => !P.units.some(u => UNITS[u.type].hero), f: (s, P) => drop(s, P, P.age < 3 ? 'king' : P.age < 6 ? 'general' : 'overmind', 1) },
  towers: { i: '🗼', n: 'Instant towers', d: 'Three towers appear around your base', f: (s, P) => { for (let i = 0; i < 3; i++) raise(s, P, 'tower', 7, 14); } },
  fury: { i: '🔥', n: 'Fury', d: 'All troops hit 20% harder, for good', f: (s, P) => mul(P, ['a_inf', 'a_cav', 'a_veh', 'a_siege', 'a_air', 'a_ship'], 1.2) },
  armor: { i: '🛡️', n: 'Thick armor', d: 'All troops get 25% more health', f: (s, P) => { mul(P, ['h_inf', 'h_cav', 'h_veh', 'h_siege', 'h_air', 'h_ship'], 1.25); for (const u of P.units) { const m = s.unitHp(u.type, P.i) * (u.big || 1); u.hp *= m / u.mhp; u.mhp = m; } } },
  walls: { i: '🧱', n: 'Fortify', d: 'Buildings repaired and 30% tougher', f: (s, P) => { mul(P, ['h_bld'], 1.3); for (const b of P.blds) if (b.done >= 1) b.hp = b.mhp = s.bldHp(b.type, P.i); } },
  range: { i: '🎯', n: 'Eagle eyes', d: 'Troops and towers shoot 15% farther', f: (s, P) => mul(P, ['rng'], 1.15) },
  drill: { i: '🥁', n: 'Boot camp', d: 'Troops train 50% faster', f: (s, P) => mul(P, ['tspd'], 1.5) },
  loot: { i: '💰', n: 'War chest', d: 'A big pile of every resource', f: (s, P) => { const n = 500 + 350 * P.age; for (const k of ['food', 'wood', 'stone', 'gold']) P.res[k] += n; if (P.age > 2) P.res.oil += n * .4; if (P.age > 3) P.res.uran += n * .15; } },
  workers: { i: '🌾', n: 'Boom years', d: 'Everyone gathers 35% faster', f: (s, P) => mul(P, ['gather'], 1.35) },
  barrage: { i: '☄️', n: 'Meteor strikes', d: 'Two meteor showers to aim yourself', pow: 2 },
  orbital: { i: '🛰️', n: 'Death ray', d: 'One beam from the sky to aim yourself', pow: 1 },
  heal: { i: '💖', n: 'Healing light', d: 'Two heals for troops and buildings', pow: 2 },
  nuke: { i: '☢️', n: 'The Bomb', d: 'One nuke. Keep it away from home!', pow: 1, min: 6 },
};
const mul = (P, ks, v) => { for (const k of ks) P.mul[k] = (P.mul[k] || 1) * v; };
export const waveAge = (sim, w) => { const a = sim.cfg.startAge, b = sim.cfg.maxAge; return Math.min(b, a + Math.floor((Math.max(1, w) - 1) * (b - a + .99) / (WAVES - 1))); };
// The Horde's age. After every wave the player decides: stay in this age, or move up (both sides). Buying an age yourself puts you at most one ahead.
export const era = sim => Math.max(sim.stand.era ?? waveAge(sim, sim.stand.wave), sim.players[0].age - 1);
export const suggestUp = sim => era(sim) < waveAge(sim, sim.stand.wave + 1);

function drop(sim, P, type, n) { // free units next to home
  const w = sim.walker(P.i), h = P.home; let k = 0; for (let i = 0; i < 90 && k < n; i++) { const a = i * 2.4, r = 3.6 + Math.sqrt(i) * .55, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r; if (!sim.inMap(x, z) || (!UNITS[type].fly && !w((z | 0) * sim.N + (x | 0)))) continue; sim.emit('spawn', { x, z, p: P.i, k: type }); sim.addUnit(type, P.i, x, z); k++; } sim.refresh();
}
function army(sim, P, n) { const L = arenaUnits(P.age).filter(k => UNITS[k].tg !== 'a' && !UNITS[k].bldOnly && UNITS[k].pop < 4 && UNITS[k].cls !== 'siege' && UNITS[k].age >= P.age - 1); for (let i = 0; i < n; i++) drop(sim, P, L[(sim.rnd() * L.length) | 0], 1); }
function raise(sim, P, type, r0, r1) { // free finished building near home
  const s = BUILDINGS[type].s, a0 = sim.rnd() * 6.283; for (let r = r0; r <= r1; r++) for (let i = 0; i < 24; i++) { const a = a0 + i * 2.4, x = Math.round(P.home.x + Math.cos(a) * r - s / 2), z = Math.round(P.home.z + Math.sin(a) * r - s / 2); let ok = sim.canPlace(type, P.i, x, z); for (let j = -1; ok && j <= s; j++) for (let k = -1; k <= s; k++) if (sim.cell[(z + j) * sim.N + x + k]) { ok = false; break; } if (!ok) continue; const b = sim.addBuilding(type, P.i, x, z, true); sim.emit('built', { x: b.x, z: b.z, p: P.i, k: type, s, id: b.id }); return b; } return null;
}
// Survivors get the newest gear their own building offers, so an army lasts the whole game.
export function modernize(sim, P) {
  let n = 0; for (const u of [...P.units, ...P.blds.flatMap(b => b.gar || [])]) { const d = UNITS[u.type]; if (u.dead || d.worker || d.fisher || d.hero || d.nuke || u.type === 'scout' || d.age >= P.age) continue;
    const c = Object.keys(UNITS).filter(k => { const e = UNITS[k]; return e.from === d.from && e.age <= P.age && e.age > d.age && !e.hero && !e.nuke && !e.naval === !d.naval && !e.fly === !d.fly && e.tg !== 'a' && !e.bldOnly && e.pop <= d.pop + 1; }).sort((a, b) => UNITS[b].age - UNITS[a].age || (UNITS[a].dt === d.dt ? -1 : 0))[0]; if (!c) continue;
    const f = u.hp / u.mhp; u.type = c; u.mhp = sim.unitHp(c, P.i); u.hp = u.mhp * Math.min(1, f + .25); u.tgt = 0; u.cd = 0; u.tur = u.dir; sim.emit('rank', { x: u.x, z: u.z, p: P.i, k: c, r: 1 }); n++; }
  sim.refresh(); return n;
}

export function startStand(sim) {
  const P = sim.players[0]; sim.stand = { wave: 0, phase: 'calm', t: FIRST, total: WAVES, picks: null, pow: { barrage: 1 }, from: [], left: 0, took: [], done: 0 };
  raise(sim, P, 'barracks', 6, 13); raise(sim, P, 'tower', 5, 10); raise(sim, P, 'house', 6, 14); raise(sim, P, 'house', 6, 14); army(sim, P, 5); const T = TWISTS[sim.cfg.twist]; for (let i = 0; T && i < (T.towers || 0); i++) raise(sim, P, 'tower', 7, 14); plan(sim);
}
function plan(sim) { // choose where the next wave comes from, early enough to warn the player
  const A = sim.stand, w = A.wave + 1, P = sim.players[0], h = P.home, W = sim.walker(1), n = w < 4 ? 1 : w < 8 ? 2 : 3; A.from = []; const tc = P.blds.find(b => b.type === 'tc') || h, s = 2;
  for (let i = 0; i < 80 && A.from.length < n; i++) { const a = sim.rnd() * 6.283, r = 25 + sim.rnd() * 9, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r; if (x < 4 || z < 4 || x > sim.N - 4 || z > sim.N - 4 || !W((z | 0) * sim.N + (x | 0)) || A.from.some(f => Math.hypot(f.x - x, f.z - z) < 20)) continue;
    if (sim.pf.find(x, z, [tc.x - s, tc.z - s, tc.x + s, tc.z + s], 3, W, 1e5).ok) A.from.push({ x, z }); }
  if (!A.from.length) A.from.push({ x: sim.starts[1].x, z: sim.starts[1].z });
}
const FAST = age => { const v = arenaUnits(age).filter(k => UNITS[k].tg !== 'a' && UNITS[k].pop < 8 && UNITS[k].age >= age - 1).map(k => UNITS[k].spd).sort((a, b) => a - b); return v[v.length * .6 | 0]; }; // the faster part of an age
function spawnWave(sim) {
  const A = sim.stand; A.wave++; A.had = soldiersOf(sim.players[0]); A.phase = 'fight'; A.t = 0; const E = sim.players[1], was = A.last ?? sim.cfg.startAge, age = era(sim); A.last = age; const diff = E.diff ?? 1; E.age = age; for (const k of ['inf', 'cav', 'veh', 'siege', 'air']) E.mul['a_' + k] = E.mul['h_' + k] = 1 + GROW[diff] * (A.wave - 1); // later waves are tougher, not only bigger
  const T = TWISTS[sim.cfg.twist] || {}, boss = T.boss || A.wave % 4 === 0 || A.wave === WAVES;
  let pts = BUDGET[age] * (.22 + .1 * A.wave + .034 * A.wave * A.wave) * HARD[diff] * (T.size || 1); const L = arenaUnits(age).filter(k => { const d = UNITS[k]; if (T.fast && d.spd < FAST(age)) return false; return d.tg !== 'a' && d.age >= age - 1 && d.pop < 8 && !d.nuke && (!d.fly || A.wave > 3); }), W = sim.walker(1), step = was < age ? .8 : 1; pts *= step * .82 ** Math.max(0, waveAge(sim, A.wave) - age); // staying behind: old weapons kill slowly, so the crowd is smaller
  const put = (k, F, i) => { const d = UNITS[k]; for (let j = 0; j < 40; j++) { const a = (i + j) * 2.4, r = Math.sqrt(i + j) * Math.max(.7, d.r * 1.3), x = F.x + Math.cos(a) * r, z = F.z + Math.sin(a) * r; if (!sim.inMap(x, z) || (!d.fly && !W((z | 0) * sim.N + (x | 0)))) continue; const u = sim.addUnit(k, 1, x, z); u.hx = u.x; u.hz = u.z; return u; } };
  const top = Math.min(pts, Math.max(...L.map(price)) * 30); let i = 0, left = pts, sent = []; for (const F of A.from) { let p = pts / A.from.length; for (let g = 0; g < 40 && p > 0; g++) { let ok = L.filter(k => price(k) <= Math.max(p, 60) && price(k) * 45 > pts); if (!ok.length) { ok = L.filter(k => price(k) * 45 > top); if (!ok.length || p < price(ok[0]) * .3) break; } const k = ok[(sim.rnd() * ok.length) | 0]; const u = put(k, F, i++); if (!u) break; if (T.big) { u.big = T.big; u.hp = u.mhp = Math.round(u.mhp * T.big); } if (T.hp) u.hp = u.mhp = Math.round(u.mhp * T.hp); p -= price(k); left -= price(k); sent.push(u); if (i > 110) break; } }
  if (A.wave > WAVES && sent.length && left > pts * .1) { const f = Math.min(6, pts / Math.max(1, pts - left)); for (const u of sent) u.hp = u.mhp = Math.round(u.mhp * f); } // endless waves: no room for more bodies, so each one gets tougher
  if (boss) { const u = put(BOSS[age], A.from[0], 0); if (u) { u.big = BOSS_HP[age] * HARD[diff] * (T.boss && A.wave % 4 ? .45 + A.wave * .03 : 1) * (A.wave > WAVES ? 1 + (A.wave - WAVES) * .15 : 1); u.boss = 1; u.hp = u.mhp = Math.round(u.mhp * u.big); } }
  sim.refresh(); march(sim, true); A.left = E.units.length; sim.emit('swave', { n: A.wave, c: A.left, boss, x: A.from[0].x, z: A.from[0].z, from: A.from });
}
function march(sim, all) { const h = sim.players[0].home; for (const u of sim.units) if (u.p === 1 && !u.dead && (all || (u.o.t === 'idle' && !u.tgt))) { let b = h, bd = 1e9; if (!all) for (const e of sim.players[0].blds) { if (BUILDINGS[e.type].wall || e.type === 'farm') continue; const q = Math.hypot(e.x - u.x, e.z - u.z); if (q < bd) { bd = q; b = e; } } setOrder(u, { t: 'amove', x: b.x, z: b.z }); } }
function offer(sim) { const A = sim.stand, P = sim.players[0], L = Object.keys(PERKS).filter(k => { const q = PERKS[k]; return (!q.min || A.wave >= q.min) && (!q.ok || q.ok(sim, P)) && !(k === 'nuke' && !sim.cfg.nukes); }); A.picks = []; while (A.picks.length < 3 && L.length) A.picks.push(L.splice((sim.rnd() * L.length) | 0, 1)[0]); }

export function standCmd(sim, p, c) {
  const A = sim.stand; if (!A || p !== 0) return false;
  if (c.c === 'perk') { if (!A.picks || !A.picks.includes(c.k)) return false; const q = PERKS[c.k], P = sim.players[0], e = era(sim), up = c.up ?? suggestUp(sim); A.picks = null; A.era = e; if (up && e < sim.cfg.maxAge) { A.era = e + 1; if (P.age < A.era) sim.setAge(P, A.era); modernize(sim, P); } A.took.push(c.k); if (q.pow) A.pow[c.k] = (A.pow[c.k] || 0) + q.pow; else q.f(sim, sim.players[0]); return true; }
  if (c.c === 'wavenow') { if (A.phase !== 'calm' || A.t < 20) return false; const n = Math.round(A.t / 10) * (2 + sim.players[0].age * 2); sim.players[0].res.gold += n; A.t = 0; return true; }
  return false;
}
export function updateStand(sim) { // every 5 ticks
  const A = sim.stand, P = sim.players[0]; if (!A || A.phase === 'lost') return;
  if (!P.blds.some(b => b.type === 'tc' && b.done >= 1)) { A.phase = 'lost'; A.picks = null; const won = sim.over; sim.emit('slost', { w: A.wave }); if (!won) sim.win(sim.players[1].team, `Your Town Center fell in wave ${A.wave}`); return; }
  A.t += A.phase === 'calm' ? -5 : 5; if (A.phase === 'calm') { if (A.t <= 0 && !A.picks) spawnWave(sim); return; }
  if (sim.cfg.twist === 'sky' && A.t % 130 === 0) { const h = P.home, a = sim.rnd() * 6.283, d = 9 + sim.rnd() * 13, x = Math.max(3, Math.min(sim.N - 3, h.x + Math.cos(a) * d)), z = Math.max(3, Math.min(sim.N - 3, h.z + Math.sin(a) * d)); sim.strikes.push({ k: 'barrage', p: -1, x, z, t: 0, dur: 4, sx: x + 25, sz: z + 25, dmg: 30 + 40 * P.age, chk: 1 }); }
  A.left = 0; for (const u of sim.units) if (u.p === 1 && !u.dead) A.left++; if (A.t % 20 === 0) march(sim); if (A.left && A.t < LIMIT) return;
  const g = 60 + 45 * A.wave + 60 * P.age; P.res.gold += g; P.res.food += g; sim.emit('sclear', { n: A.wave, g }); modernize(sim, P); A.done = A.wave;
  A.phase = 'calm'; A.t = CALM; if (A.wave === WAVES) sim.win(P.team, `You held out through all ${WAVES} waves`); offer(sim); plan(sim);
}
export { DIFFS };

// ---------------------------------------------------------------- supply crates: run any unit over one to open it
export const LOOT = { res: ['📦', 'Supplies'], gold: ['🪙', 'Gold'], squad: ['🪖', 'Volunteers join you'], heal: ['💖', 'Everyone nearby is healed'], vet: ['🎖️', 'Nearby troops are promoted'], powder: ['🛢️', 'Powder secured'], rage: ['🔥', 'Nearby troops hit 50% harder for 40 seconds'] };
export function updateCrates(sim) { // every 5 ticks
  const h = sim.human; if (h < 0 || sim.arena || sim.city || sim.cfg.crates === false || sim.over) return; const L = sim.crates, P = sim.players[h], T = sim.tick; if (sim.crT === undefined) sim.crT = T + 400;
  if (T >= sim.crT) { sim.crT = T + (450 + sim.rnd() * 350) / Math.sqrt(sim.cfg.pace || 1); if (L.length < 3 && P.alive) { const w = sim.walker(h), tc = P.blds.find(b => b.type === 'tc'); for (let i = 0; tc && i < 30; i++) { const a = sim.rnd() * 6.283, r = 9 + sim.rnd() * 20, x = (P.home.x + Math.cos(a) * r | 0) + .5, z = (P.home.z + Math.sin(a) * r | 0) + .5, c = (z | 0) * sim.N + (x | 0); if (!sim.inMap(x, z) || !w(c) || sim.cell[c] || !sim.fog[c]) continue; if (!sim.pf.find(x, z, [tc.x - 2, tc.z - 2, tc.x + 2, tc.z + 2], 1.5, w, 3e4).ok) continue; L.push({ x, z, t: T }); sim.emit('crateup', { x, z }); break; } } }
  for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; let u = null; sim.forNear(c.x, c.z, 1.2, e => { const d = UNITS[e.type]; if (!u && !d.naval && d.fly !== 'plane' && !(sim.stand && e.p === 1) && Math.hypot(e.x - c.x, e.z - c.z) < 1.1 + d.r) u = e; }); if (u) { L.splice(i, 1); open(sim, c, sim.players[u.p]); } else if (T - c.t > 1500) L.splice(i, 1); }
}
function open(sim, c, P) {
  const near = r => P.units.filter(u => !u.dead && !UNITS[u.type].worker && !UNITS[u.type].fisher && Math.hypot(u.x - c.x, u.z - c.z) < r), n = 100 + 70 * P.age, fight = near(8).length > 2; let k = ['res', 'gold', 'squad', 'res', ...(fight ? ['heal', 'vet', 'rage'] : [])][(sim.rnd() * (fight ? 7 : 4)) | 0]; if (k === 'squad' && P.pop + 4 > P.cap) k = 'gold';
  if (k === 'res') { for (const r of ['food', 'wood', 'stone']) P.res[r] += n; if (P.age > 2) P.res.oil += n / 2; } else if (k === 'gold') P.res.gold += n * 2; else if (k === 'heal') for (const u of near(12)) u.hp = u.mhp; else if (k === 'vet') for (const u of near(8)) u.kills = Math.max(u.kills + 3, u.kills < 3 ? 3 : 7); else if (k === 'rage') for (const u of near(12)) u.buff = sim.tick + 400;
  else { const L = arenaUnits(P.age).filter(u => UNITS[u].cls === 'inf' && UNITS[u].pop === 1), W = sim.walker(P.i); for (let i = 0, m = 0; i < 20 && m < 3 && L.length; i++) { const x = c.x + Math.cos(i * 2.4) * .8, z = c.z + Math.sin(i * 2.4) * .8; if (!W((z | 0) * sim.N + (x | 0))) continue; const u = sim.addUnit(L[0], P.i, x, z); u.hx = x; u.hz = z; m++; } sim.refresh(); }
  sim.emit('crate', { x: c.x, z: c.z, p: P.i, k, n: k === 'gold' ? n * 2 : n });
}
