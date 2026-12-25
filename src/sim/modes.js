// Extra game modes. cfg.mode: 'arena' (buy armies, best of 5 rounds), 'city' (residents + happiness, no rivals). cfg.puppet: god powers and control of every side.
import { UNITS, BUILDINGS, AGES } from './data.js';
import { setOrder } from './units.js';

// ---------------------------------------------------------------- arena
export const price = k => { const c = UNITS[k].cost; let s = 0; for (const r in c) s += c[r] * (r === 'uran' ? 2 : 1); return Math.max(5, Math.round(s / 5) * 5); };
export const arenaUnits = age => Object.keys(UNITS).filter(k => { const d = UNITS[k]; return d.age <= age && d.age >= age - 2 && !d.worker && !d.fisher && !d.naval && !d.bldOnly && !d.hero && k !== 'scout'; }).sort((a, b) => price(b) - price(a));
const BUDGET = [900, 1300, 2000, 2900, 4800, 6200, 9500, 17000], ROUNDS = 5;
const ageOf = (sim, r) => Math.round(sim.cfg.startAge + (sim.cfg.maxAge - sim.cfg.startAge) * r / (ROUNDS - 1));
export function startArena(sim) { sim.arena = { round: -1, score: [0, 0], pts: [0, 0], phase: 'buy', t: 0, bonus: 0, rounds: ROUNDS }; nextRound(sim); }
function wipe(sim, p) { for (const u of sim.units) if (!u.dead && (p === undefined || u.p === p)) { u.dead = 1; sim.ents.delete(u.id); } sim.units = sim.units.filter(u => !u.dead); if (p === undefined) { sim.projs = []; sim.strikes = []; sim.zones = []; } sim.refresh(); }
function nextRound(sim) {
  const A = sim.arena; wipe(sim); A.round++; A.phase = 'buy'; A.t = 0; const age = ageOf(sim, A.round); for (const P of sim.players) P.age = age; sim.bldVer++;
  A.pts = [BUDGET[age] + A.bonus, Math.round(BUDGET[age] * [.55, .85, 1.05, 1.3][sim.players[1].diff ?? 1])]; A.bonus = 0; autoBuy(sim, 1); sim.emit('around', { r: A.round, age });
}
function place(sim, p, k) { // rows facing the enemy: short range in front
  const me = sim.starts[p], fo = sim.starts[1 - p], a = Math.atan2(fo.x - me.x, fo.z - me.z), d = UNITS[k], row = d.rng < 1.5 ? 0 : d.fly ? 3 : d.rng < 9 ? 1 : 2, sx = Math.cos(a), sz = -Math.sin(a), w = sim.walker(p);
  let n = 0; for (const u of sim.units) if (u.p === p && u.row === row) n++; for (let i = n; i < n + 60; i++) { const g = Math.max(.95, d.r * 2.1), c = i % 9, side = (c % 2 ? 1 : -1) * Math.ceil(c / 2) * g, f = 6.5 - row * 2.8 - ((i / 9) | 0) * g, x = me.x + Math.sin(a) * f + sx * side, z = me.z + Math.cos(a) * f + sz * side; if (!sim.inMap(x, z) || (!d.fly && !w((z | 0) * sim.N + (x | 0)))) continue; const u = sim.addUnit(k, p, x, z); u.row = row; u.dir = a; u.st = 'pas'; u.val = price(k); return u; } return null;
}
function buy(sim, p, k) { const A = sim.arena, c = price(k); if (A.phase !== 'buy') return 'Wait for the next round'; if (!arenaUnits(sim.players[p].age).includes(k)) return false; if (A.pts[p] < c) return 'Not enough coins'; if (!place(sim, p, k)) return 'No room left'; A.pts[p] -= c; return true; }
function autoBuy(sim, p) { const A = sim.arena, L = arenaUnits(sim.players[p].age); if (UNITS[L[0]]) for (let i = 0; i < 80; i++) { const ok = L.filter(k => price(k) <= A.pts[p] && UNITS[k].tg !== 'a'); if (!ok.length) break; const k = ok[(Math.pow(sim.rnd(), .8) * ok.length) | 0], n = 1 + ((sim.rnd() * 3) | 0); for (let j = 0; j < n; j++) if (buy(sim, p, k) !== true) break; } sim.refresh(); }
export function arenaCmd(sim, p, c) {
  const A = sim.arena; if (!A) return false;
  if (c.c === 'abuy') { let r = false; for (let i = 0; i < (c.n || 1); i++) { const q = buy(sim, p, c.u); if (q !== true) { r = r || q; break; } r = true; } sim.refresh(); return r; }
  if (A.phase !== 'buy') return false; if (c.c === 'aauto') { autoBuy(sim, p); return true; }
  if (c.c === 'aclear') { for (const u of sim.units) if (u.p === p && !u.dead) A.pts[p] += u.val || 0; wipe(sim, p); return true; }
  if (c.c === 'afight') { if (!sim.units.some(u => u.p === p && !u.dead)) return 'Pick some troops first'; A.phase = 'fight'; A.t = 0; for (const u of sim.units) { u.st = 'agg'; const f = sim.starts[1 - u.p]; u.hx = u.x; u.hz = u.z; setOrder(u, { t: 'amove', x: f.x + (u.x - sim.starts[u.p].x) * .3, z: f.z + (u.z - sim.starts[u.p].z) * .3 }); } sim.emit('afight', {}); return true; }
  return false;
}
export function updateArena(sim) { // every 5 ticks
  const A = sim.arena; if (!A || sim.over) return; A.t += 5; const v = [0, 0]; for (const u of sim.units) if (!u.dead) v[u.p] += (u.val || 50) * u.hp / u.mhp;
  if (A.phase === 'fight') {
    if (A.t % 20 === 0) for (const u of sim.units) if (!u.dead && u.o.t === 'idle' && !u.tgt && u.st === 'agg') { let b = null, bd = 1e9; for (const e of sim.units) if (e.p !== u.p && !e.dead) { const q = (e.x - u.x) ** 2 + (e.z - u.z) ** 2; if (q < bd) { bd = q; b = e; } } if (b) setOrder(u, { t: 'amove', x: b.x, z: b.z }); }
    if (v[0] > 0 && v[1] > 0 && A.t < 1100) return; const w = v[0] === v[1] ? -1 : v[0] > v[1] ? 0 : 1; if (w >= 0) A.score[w]++; A.phase = 'end'; A.t = 0; A.bonus = w === 0 ? Math.round(v[0] * .25 / 5) * 5 : 0; sim.emit('awin', { w, r: A.round, bonus: A.bonus, score: [...A.score] });
  } else if (A.phase === 'end' && A.t >= 45) { const need = Math.ceil(ROUNDS / 2); if (A.round >= ROUNDS - 1 || A.score[0] >= need || A.score[1] >= need) sim.win(sim.players[A.score[0] > A.score[1] ? 0 : 1].team, `${A.score[0]} : ${A.score[1]} in rounds`); else nextRound(sim); }
}

// ---------------------------------------------------------------- city
export const RANKS_C = [['Settlement', 0], ['Hamlet', 50], ['Village', 130], ['Town', 280], ['City', 550], ['Metropolis', 1000], ['Megacity', 1800], ['World Capital', 3000]];
const HOMES = [12, 20, 32, 48, 80, 120, 170, 240];
export const NEEDS = { food: ['🌾', 'Food', 'Build Farms, or a Dock with fishing boats.', 'farm'], fun: ['🌳', 'Parks and fun', 'Build Parks, a Fairground, then a Stadium.', 'park'], jobs: ['💼', 'Jobs', 'Build a Market, Bank, Sawmill, workshops or factories.', 'market'], power: ['⚡', 'Electricity', 'Build a Coal Plant, Wind Turbines, Solar Array or Nuclear Plant.', 'coalplant'], clean: ['🍃', 'Clean air', 'Replace Coal Plants with Solar or Fusion, and add Parks.', 'solar'], safe: ['🚓', 'Safety', 'Build Towers, a Hospital or a Barracks.', 'tower'] };
const JOBS = { tc: 60, storehouse: 25, farm: 10, market: 90, lab: 90, dock: 60, barracks: 50, range: 40, stable: 40, siege: 60, factory: 160, airbase: 140, coalplant: 60, nuclear: 120, fusion: 160, datacenter: 150, vfarm: 50, fabricator: 250, stadium: 120, castle: 60, mill: 30, sawmill: 60, hospital: 110, bank: 120, refinery: 90, steelworks: 180, funfair: 70 };
export function startCity(sim) { sim.city = { pop: 20, cap: 0, h: .7, need: {}, rank: sim.cfg.startAge, tax: 0, low: 'fun' }; sim.city.pop = Math.max(20, RANKS_C[sim.city.rank][1]); updateCity(sim, true); }
export function updateCity(sim, first) { // once per second
  const C = sim.city, P = sim.players[0]; if (!C) return; const L = P.blds.filter(b => b.done >= 1 && !(b.emp > sim.tick)), n = t => { let k = 0; for (const b of L) if (b.type === t) k++; return k; }, c1 = v => Math.max(0, Math.min(1, v)), R = Math.max(20, C.pop);
  C.cap = 20; let jobs = 0; for (const b of L) { if (b.type === 'house') C.cap += HOMES[P.age]; else if (b.type === 'apartments') C.cap += HOMES[P.age] * 5; else if (b.type === 'tc') C.cap += 40; jobs += JOBS[b.type] || 0; }
  const eat = R * .0022 * (sim.cfg.pace || 1); if (!first) P.res.food = Math.max(0, P.res.food - eat);
  const fun = n('park') * 90 + n('stadium') * 900 + n('funfair') * 400 + n('wonder') * 1500, dirt = n('coalplant') * 150 + n('factory') * 90 + n('oilwell') * 40 + n('siege') * 30 + n('steelworks') * 110 + n('refinery') * 80;
  C.need = { food: c1(P.res.food / (60 + eat * 60)), fun: c1((fun + 25) / R), jobs: c1(jobs / (R * .55)), safe: c1((n('tower') * 220 + n('barracks') * 220 + n('castle') * 1500 + n('lasertower') * 600 + n('teslatower') * 500 + n('hospital') * 350 + 60) / R), clean: c1(1 - (dirt - n('park') * 30) / (R + 250)), ...(P.age >= 3 ? { power: P.pwUse > 0 || P.pwMake > 0 ? c1(P.pwMake / Math.max(1, P.pwUse + R * .06)) : 0 } : {}) };
  const W = { food: 3, fun: 2, jobs: 2, safe: 1, clean: 1.5, power: 2 }; let s = 0, w = 0, lo = 2; for (const k in C.need) { s += C.need[k] * W[k]; w += W[k]; if (C.need[k] < lo) { lo = C.need[k]; C.low = k; } } if (lo > .85) C.low = C.pop > C.cap * .85 ? 'homes' : ''; C.h += (s / w - C.h) * (first ? 1 : .12);
  const want = C.cap * Math.min(1, .15 + C.h * .95), g = (want - C.pop) * (want > C.pop ? .018 : .03) * Math.sqrt(sim.cfg.pace || 1); if (!first) C.pop = Math.max(10, C.pop + g + (want > C.pop + 1 ? .15 : 0)); C.tax = C.pop * .011 * (.4 + C.h) * (sim.cfg.pace || 1); if (!first) { P.res.gold += C.tax; P.res.wood += C.tax * .4; P.res.stone += C.tax * .3; if (P.age > 2) P.res.oil += C.tax * .12; if (P.age > 3) P.res.uran += C.tax * .05; }
  while (C.rank < 7 && C.rank < sim.cfg.maxAge && C.pop >= RANKS_C[C.rank + 1][1]) { C.rank++; if (P.age < C.rank) sim.setAge(P, C.rank); for (const k of ['food', 'wood', 'stone', 'gold']) P.res[k] += 150 * C.rank; sim.emit('crank', { r: C.rank }); }
}

// ---------------------------------------------------------------- god powers: hit everybody in the area, whoever they belong to
export const POWERS = {
  dino: { i: '🦖', n: 'Dinosaur', r: 2.6 }, tornado: { i: '🌪️', n: 'Tornado', r: 3 }, barrage: { i: '☄️', n: 'Meteors', r: 5 }, orbital: { i: '🛰️', n: 'Death ray', r: 3.2 }, nuke: { i: '☢️', n: 'Nuke', r: 9 }, blackhole: { i: '🌀', n: 'Black hole', r: 10 }, emp: { i: '🌩️', n: 'EMP', r: 10 },
  army: { i: '🪂', n: 'Drop army', r: 4 }, heal: { i: '💖', n: 'Heal', r: 9 }, charm: { i: '🧲', n: 'Mind control', r: 6 }, rage: { i: '🔥', n: 'Rage', r: 9 },
};
export function god(sim, p, k, x, z) {
  if (sim.stomp) return false; /* the dinosaur is not a cheat you can hand out */ const A = sim.stand, own = A && !sim.cfg.puppet, ch = !!sim.chaos; if (own && !ch && !(A.pow[k] > 0)) return 'None left'; if (!(sim.cfg.puppet || sim.city || A || ch) || !POWERS[k] || !sim.inMap(x, z)) return false; const P = sim.players[p], r = POWERS[k].r, near = f => { for (const u of sim.units) if (!u.dead && Math.hypot(u.x - x, u.z - z) < r) f(u); };
  if (k === 'heal') { near(u => { if ((own || ch) && u.p !== p) return; u.hp = u.mhp; u.emp = 0; }); for (const b of sim.blds) if (Math.hypot(b.x - x, b.z - z) < r && (!ch || b.p === p)) b.hp = b.mhp; sim.emit('ability', { x, z, k: 'nanites', p }); }
  else if (k === 'rage') { near(u => { if (!ch || u.p === p) u.buff = sim.tick + 300; }); sim.emit('ability', { x, z, k: 'rally', p }); }
  else if (k === 'charm') { let n = 0; near(u => { if (u.p === p) return; u.p = p; u.q = []; u.wave = 0; setOrder(u, { t: 'idle' }); u.hx = u.x; u.hz = u.z; n++; }); for (const u of sim.units) if (u.tgt) u.tgt = 0; sim.refresh(); sim.emit('ability', { x, z, k: 'barrage', p }); return n ? true : 'Nobody there to charm'; }
  else if (k === 'army') { const L = arenaUnits(P.age).filter(u => UNITS[u].tg !== 'a').slice(0, 7), w = sim.walker(p); let n = 0; for (let i = 0; i < 40 && n < 8; i++) { const a = i * 2.4, q = .5 * Math.sqrt(i) * 1.3, X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, u = L[(sim.rnd() * L.length) | 0]; if (!sim.inMap(X, Z) || (!UNITS[u].fly && !w((Z | 0) * sim.N + (X | 0)))) continue; sim.addUnit(u, p, X, Z); n++; } sim.refresh(); return n ? true : 'No room there'; }
  else { const dur = { nuke: 5.5, orbital: 7.5, emp: 1.5, barrage: 5, blackhole: 8, rock: .7, tornado: 12, dino: 18 }[k], hit = { rock: 500, tornado: 90, dino: 450 }[k]; sim.strikes.push({ k, p: own ? p : -1, x, z, t: 0, dur, sx: x + 25, sz: z + 25, dmg: hit ? hit * (1 + P.age * .35) : 45 + 60 * P.age, chk: 1 }); }
  if (own) A.pow[k]--; return true;
}
