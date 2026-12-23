// Smash! (cfg.mode 'smash'): 90 seconds of knocking a city down. Every tap is a meteor, specials charge up as things fall,
// and a flattened city brings the next age's city plus extra time. Nobody can lose. State: sim.smash (plain values, saved).
import { UNITS, BUILDINGS } from './data.js';
import { arenaUnits, POWERS } from './modes.js';
import { setOrder } from './units.js';

export const SPECIALS = ['tornado', 'dino', 'orbital', 'blackhole', 'nuke'];
export const TIME = 900, FRENZY = 100, WINDOW = 28; // ticks: length of a round, "everything free" at the end, how long a combo survives
const PITCH = 5, BONUS = [200, 150, 120, 100, 80, 60]; // one city block, and extra time after city 1, 2, 3...
const MIX = ['homes', 'homes', 'homes', 'market', 'lab', 'barracks', 'range', 'stable', 'tower', 'storehouse', 'siege', 'farm', 'castle', 'apartments', 'apartments', 'factory', 'coalplant', 'nuclear', 'stadium', 'airbase4', 'solar', 'datacenter', 'vfarm', 'vfarm', 'fusion', 'fabricator', 'uplink', 'horizon', 'park', 'mill', 'sawmill', 'bank', 'bank', 'hospital', 'refinery', 'steelworks', 'funfair'];

export function smashCfg(age, biome, seed) {
  return { mode: 'smash', map: 'arena', size: 72, biome, seed, startAge: age, maxAge: 7, startRes: 'normal', reveal: true, victory: 'sandbox', crates: false, popCap: 400, players: [{ human: true, team: 0 }, { team: 1 }, { team: 1 }, { team: 1 }] };
}
export function startSmash(sim) {
  sim.smash = { t: TIME, on: 0, free: 0, phase: 'play', score: 0, combo: 0, ct: 0, best: 0, n: 0, units: 0, city: 0, total: 0, chg: 0, need: 16, next: 0, wait: 0, pow: { tornado: 1, dino: 1, orbital: 1, blackhole: 1, nuke: 1 } };
  const c = sim.N / 2; for (const p of sim.players) p.home = { x: c, z: c }; newCity(sim);
}
const clear = (sim, tx, tz, s) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const c = (tz + j) * sim.N + tx + i, e = sim.cell[c] && sim.ents.get(sim.cell[c]); if (sim.pass[c]) return false; if (e) { if (e.k !== 'r') return false; sim.removeRes(e); } } return true; };
function put(sim, type, tx, tz) { const d = BUILDINGS[type]; if (!clear(sim, tx, tz, d.s)) return; const b = sim.addBuilding(type, 1 + (sim.rnd() * 3 | 0), tx, tz, true); b.mhp = b.hp = Math.round(165 * Math.pow(d.s, 1.6) * (1 + sim.smash.city * .12)); return b; }
function newCity(sim) {
  const A = sim.smash, c = sim.N / 2 | 0, age = Math.min(7, sim.cfg.startAge + A.city); for (const P of sim.players) P.age = age;
  for (const u of sim.units) if (!u.dead) { u.dead = 1; sim.ents.delete(u.id); } sim.units = sim.units.filter(u => !u.dead);
  for (const r of [...sim.res]) if (r.type !== 'tree' && Math.hypot(r.x - c, r.z - c) < 24) sim.removeRes(r); // nothing but trees inside the city
  const ok = MIX.filter(k => { const d = BUILDINGS[k === 'homes' ? 'house' : k === 'airbase4' ? 'airbase' : k]; return d.age <= age && d.s < 5; }), bag = []; let plants = 0;
  for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
    if (Math.hypot(i, j) > 3.7) continue; const x = c + i * PITCH - 2, z = c + j * PITCH - 2; if (!i && !j) { put(sim, age ? 'castle' : 'tc', x, z); continue; }
    if (!bag.length) bag.push(...ok); let k = bag.splice(sim.rnd() * bag.length | 0, 1)[0]; if (BUILDINGS[k]?.melt && ++plants > 3) k = 'homes';
    if (k === 'homes') { for (const [a, b] of [[0, 0], [2, 0], [0, 2], [2, 2]]) put(sim, 'house', x + a, z + b); continue; }
    const s = BUILDINGS[k].s; if (k === 'tower') { for (const [a, b] of [[0, 0], [3, 0], [0, 3], [3, 3]]) put(sim, 'tower', x + a, z + b); continue; } put(sim, k, x + (4 - s >> 1), z + (4 - s >> 1));
  }
  const L = arenaUnits(age).filter(k => UNITS[k].fly !== 'plane'), w = sim.walker(1), street = () => { const l = c + ((sim.rnd() * 6 | 0) - 3) * PITCH + 2.5, q = c + (sim.rnd() * 34 - 17); return sim.rnd() < .5 ? [l, q] : [q, l]; };
  for (let i = 0, n = 0; i < 90 && n < 26; i++) { const [x, z] = street(); if (!sim.inMap(x, z) || !w((z | 0) * sim.N + (x | 0))) continue; const u = sim.addUnit(L[sim.rnd() * L.length | 0], 1 + n % 3, x, z), [a, b] = street(); u.st = 'pas'; setOrder(u, { t: 'patrol', x: a, z: b, bx: x, bz: z }); n++; }
  A.total = sim.blds.length; A.phase = 'play'; sim.refresh(); sim.bldVer++; sim.emit('scity', { n: A.city, age });
}
export const mult = A => Math.min(10, 1 + (A.combo / 3 | 0));
export function smashed(sim, e) { // called by kill() for everything that falls
  const A = sim.smash; if (e.p === 0 || A.phase === 'done' && !A.free) return; const isB = e.k === 'b'; A.combo = sim.tick - A.ct < WINDOW ? A.combo + 1 : 1; A.ct = sim.tick; A.best = Math.max(A.best, A.combo);
  const pts = (isB ? 50 * e.s : 10) * mult(A); A.score += pts; isB ? A.n++ : A.units++; sim.emit('spts', { x: e.x, z: e.z, n: pts, m: mult(A), b: isB ? e.s : 0 });
  if (isB && !A.free && (A.chg += e.s) >= A.need) { A.chg = 0; A.need = Math.min(45, A.need + 2); const k = SPECIALS[A.next++ % SPECIALS.length]; A.pow[k]++; sim.emit('sgift', { k }); }
}
export const unlimited = A => !!A.free || (A.on && A.t <= FRENZY);
export function smashCmd(sim, c) {
  const A = sim.smash; if (!A) return false;
  if (c.c === 'sfree') { A.free = 1; A.on = 1; if (A.phase === 'done') A.phase = 'play'; return true; } // no clock, everything unlimited
  if (A.phase === 'done' || !sim.inMap(c.x, c.z) || !Number.isFinite(c.x + c.z)) return false; const k = c.k; if (k !== 'rock' && !SPECIALS.includes(k)) return false;
  if (k !== 'rock' && !unlimited(A)) { if (!(A.pow[k] > 0)) return 'Smash more to charge it up'; A.pow[k]--; } if (k !== 'rock' && sim.strikes.filter(s => s.k === k).length > 3) return 'Easy! One moment'; if (!A.on) A.on = 1;
  const dur = { rock: .7, tornado: 9, dino: 15, orbital: 7.5, blackhole: 6, nuke: 2.6 }[k]; sim.strikes.push({ k, p: 0, x: c.x, z: c.z, t: 0, dur, sx: c.x + 14, sz: c.z + 14, dmg: k === 'dino' ? 420 : k === 'tornado' ? 75 : 460, chk: 1 }); return true;
}
export function updateSmash(sim) { // every tick
  const A = sim.smash; if (A.combo && sim.tick - A.ct >= WINDOW) A.combo = 0; if (A.phase === 'done') return;
  if (A.phase === 'next') { if (--A.wait <= 0) { A.city++; newCity(sim); } return; } // the clock waits while a new city goes up
  if (!sim.blds.length) { A.phase = 'next'; A.wait = 22; const b = BONUS[Math.min(A.city, BONUS.length - 1)]; if (!A.free) A.t += b; A.score += 1000 * (A.city + 1); sim.emit('sflat', { n: A.city + 1, t: b / 10, pts: 1000 * (A.city + 1) }); return; }
  if (!A.on || A.free) return; if (A.t === FRENZY + 1) sim.emit('sfrenzy', {});
  if (A.t > 0) { A.t--; return; } if (sim.strikes.length && A.wait > -60) { A.wait--; return; } // let the last ones land
  A.phase = 'done'; sim.win(0, 'Time!');
}
