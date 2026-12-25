// Who Would Win? (cfg.mode 'who'): two silly armies, one guess, a short close fight. Deterministic, no DOM.
// sim.who = { phase: 'ready'|'fight'|'end', t, n: [alive, alive], hp: [share, share], w: -1 }
import { UNITS, DMG } from './data.js';
import { makeRng, BIOMES } from './map.js';
import { setOrder } from './units.js';
import { Sim } from './sim.js';

export const ROSTER = Object.keys(UNITS).filter(k => !UNITS[k].naval && !UNITS[k].bldOnly);
export const most = k => Math.min(100, Math.floor(200 / UNITS[k].pop));
const hits = (a, b) => UNITS[a].tg === 'b' || (UNITS[a].tg === 'a') === !!UNITS[b].fly;
export const canFight = (a, b) => hits(a, b) || hits(b, a);
const PLURAL = { swordsman: 'Swordsmen', spearman: 'Spearmen', rifleman: 'Riflemen', crossbow: 'Crossbowmen', buggy: 'Attack Buggies', landship: 'Mk I Landships', robowolf: 'Robot Wolves', militia: 'Militia', powerarmor: 'Power Armor', mlrs: 'Rocket Artillery' };
const plural = k => PLURAL[k] || UNITS[k].n + 's';
export const many = (k, n) => `${n} ${n === 1 ? UNITS[k].n : plural(k)}`;

const BIOME_KEYS = Object.keys(BIOMES);
export function whoCfg(f) {
  return { seed: f.seed, mode: 'who', map: 'arena', size: 72, biome: BIOME_KEYS[f.seed % BIOME_KEYS.length], reveal: true, victory: 'sandbox', crates: false, popCap: 300, who: f, players: [{ team: 0 }, { team: 1 }] };
}

export function startWho(sim) {
  const f = sim.cfg.who, c = sim.N / 2, s = sim.starts[0];
  let ux = s.x - c, uz = s.z - c; const L = Math.hypot(ux, uz) || 1; ux /= L; uz /= L; const px = -uz, pz = ux;
  const armies = [[f.a[0], f.a[1], 0, 1], [f.b[0], f.b[1], 1, -1]].map(([k, n, p, sgn]) => {
    const r = UNITS[k].r, sp = Math.max(.95, 2.1 * r), w = Math.ceil(Math.sqrt(2 * n)), slots = [];
    for (let row = 0; slots.length < n && row < 40; row++) for (let col = 0; col < w && slots.length < n; col++) {
      const along = 9 + r + row * sp, across = (col - (w - 1) / 2) * sp;
      slots.push([c + ux * sgn * along + px * across, c + uz * sgn * along + pz * across]);
    }
    return { k, n, p, sgn, slots, at: 0, done: 0 };
  });
  for (let guard = 0; guard < 4000 && armies.some(A => A.done < A.n); guard++) for (const A of armies) {
    if (A.done >= A.n) continue;
    const free = (x, z) => sim.inMap(x, z) && (UNITS[A.k].fly || sim.walker(A.p)((z | 0) * sim.N + (x | 0)));
    while (A.at < A.slots.length) { const [x, z] = A.slots[A.at++]; if (!free(x, z)) continue; const u = sim.addUnit(A.k, A.p, x, z); u.dir = A.sgn > 0 ? Math.atan2(-ux, -uz) : Math.atan2(ux, uz); A.done++; break; }
  }
  for (const u of sim.units) { u.st = 'pas'; u.o = { t: 'idle' }; u.hp = u.mhp = u.mhp * 3; }
  sim.players[0].age = UNITS[f.a[0]].age; sim.players[1].age = UNITS[f.b[0]].age;
  sim.who = { phase: 'ready', t: 30, n: [f.a[1], f.b[1]], n0: [f.a[1], f.b[1]], hp: [1, 1], w: -1, rush: 0 };
}

const shares = sim => { const s = [0, 0]; for (const u of sim.units) if (!u.dead) s[u.p] += u.hp / u.mhp; const W = sim.who; return [s[0] / W.n0[0], s[1] / W.n0[1]]; };
function endWho(sim, w, how) { const W = sim.who; W.phase = 'end'; W.w = w; W.hp = shares(sim); sim.emit('whoend', { w }); sim.win(w, how); }
const nearestFoe = (sim, u) => { let best = null, bd = 1e9; for (const e of sim.units) { if (e.dead || !sim.enemy(u.p, e.p) || !canFight(u.type, e.type)) continue; const d = Math.hypot(e.x - u.x, e.z - u.z); if (d < bd) { bd = d; best = e; } } return best; };

export function updateWho(sim) {
  const W = sim.who; if (!W || W.phase === 'end') return;
  const T = sim.tick, c = sim.N / 2, n = [0, 0];
  for (const u of sim.units) if (!u.dead) n[u.p]++;
  W.n = n;
  if (W.phase === 'ready') {
    W.t = Math.max(0, 30 - T);
    for (const u of sim.units) u.st = 'pas';
    if (T < 30) return;
    W.phase = 'fight'; W.t = 0; sim.emit('whogo', {});
    if (!canFight(sim.cfg.who.a[0], sim.cfg.who.b[0])) return endWho(sim, -1, 'These two can never hurt each other');
    for (const u of sim.units) { u.st = 'agg'; setOrder(u, { t: 'amove', x: 2 * c - u.x, z: 2 * c - u.z }); }
    return;
  }
  W.t = T - 30;
  if (W.t % 20 === 0) for (const u of sim.units) if (!u.dead && u.o.t === 'idle') { const e = nearestFoe(sim, u); if (e) setOrder(u, { t: 'amove', x: e.x, z: e.z }); }
  if (W.t >= 400 && W.t % 50 === 0) { for (const u of sim.units) if (!u.dead) { u.hp = Math.max(1, u.hp / 2); u.mhp = u.mhp / 2; } if (!W.rush) { W.rush = 1; sim.emit('wrush', {}); } }
  W.hp = shares(sim);
  if (!n[0] || !n[1]) return endWho(sim, n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1, 'One army is gone');
  if (T >= 750) { const h = W.hp; return endWho(sim, Math.abs(h[0] - h[1]) < .02 ? -1 : h[0] > h[1] ? 0 : 1, 'Time is up'); }
}

// ---- the game's own matchups, by theme. All were tried with five seeds: a real show of about 15-70 s, not over in a blink
export const THEMES = [{ i: '⏳', n: 'Old or new' }, { i: '🐺', n: 'Animals' }, { i: '🛸', n: 'Giants' }, { i: '✈️', n: 'In the sky' }, { i: '👑', n: 'Silly' }, { i: '⚖️', n: 'Close calls' }];
export const FIGHTS = [
  { t: 0, i: '🐴', n: 'Horse power', a: ['knight', 100], b: ['tank', 3] },
  { t: 0, i: '🏹', n: 'Helicopter hunt', a: ['archer', 100], b: ['heli', 1] },
  { t: 0, i: '🛩️', n: 'Old against new', a: ['jet', 4], b: ['biplane', 60] },
  { t: 0, i: '🚂', n: 'The first tank', a: ['knight', 100], b: ['landship', 3] },
  { t: 0, i: '🔱', n: 'Sticks or guns', a: ['spearman', 100], b: ['rifleman', 12] },
  { t: 0, i: '🗡️', n: 'Secret agents', a: ['swordsman', 80], b: ['commando', 8] },
  { t: 1, i: '🐺', n: 'Good dogs', a: ['robowolf', 10], b: ['knight', 40] },
  { t: 1, i: '🐾', n: 'Wolf pack', a: ['robowolf', 30], b: ['tank', 4] },
  { t: 1, i: '💨', n: 'Charge!', a: ['scout', 60], b: ['cannon', 5] },
  { t: 1, i: '🏇', n: 'Horse race', a: ['knight', 60], b: ['cuirassier', 25] },
  { t: 1, i: '🐎', n: 'Fast or strong', a: ['scout', 40], b: ['knight', 12] },
  { t: 1, i: '🚗', n: 'Horses or wheels', a: ['scout', 100], b: ['armoredcar', 2] },
  { t: 2, i: '🛸', n: 'Clash of giants', a: ['mothership', 1], b: ['titan', 1] },
  { t: 2, i: '🎯', n: 'Giant hunters', a: ['railgun', 10], b: ['titan', 1] },
  { t: 2, i: '👽', n: 'Welcome to Earth', a: ['mothership', 1], b: ['flak', 30] },
  { t: 2, i: '🤖', n: 'Robots or tanks', a: ['mech', 8], b: ['tank', 20] },
  { t: 2, i: '🧠', n: 'Three big brains', a: ['overmind', 3], b: ['titan', 1] },
  { t: 2, i: '🦿', n: 'Two titans', a: ['titan', 2], b: ['mech', 10] },
  { t: 3, i: '✈️', n: 'Fly swatters', a: ['crossbow', 100], b: ['jet', 3] },
  { t: 3, i: '🚁', n: 'Rockets away', a: ['heli', 10], b: ['rocketeer', 20] },
  { t: 3, i: '👻', n: 'Now you see me', a: ['stealth', 4], b: ['flak', 12] },
  { t: 3, i: '💥', n: 'Flak alley', a: ['jet', 12], b: ['flak', 6] },
  { t: 3, i: '👴', n: 'Grandpa flies', a: ['biplane', 40], b: ['starfighter', 2] },
  { t: 3, i: '🐝', n: 'Buzz off', a: ['drone', 30], b: ['commando', 20] },
  { t: 4, i: '🌾', n: 'Farmers in revolt', a: ['villager', 60], b: ['swordsman', 10] },
  { t: 4, i: '👑', n: 'Twenty kings', a: ['king', 20], b: ['tank', 3] },
  { t: 4, i: '🔥', n: 'Too hot', a: ['villager', 100], b: ['flamer', 1] },
  { t: 4, i: '🏘️', n: 'The whole village', a: ['villager', 100], b: ['tank', 1] },
  { t: 4, i: '⚡', n: 'Shocking', a: ['tesla', 10], b: ['swordsman', 80] },
  { t: 4, i: '🍖', n: 'Royal hunt', a: ['king', 12], b: ['robowolf', 6] },
  { t: 5, i: '🔱', n: 'Pointy sticks', a: ['spearman', 50], b: ['knight', 25] },
  { t: 5, i: '💣', n: 'Five with bombs', a: ['swordsman', 40], b: ['grenadier', 5] },
  { t: 5, i: '🧨', n: 'Big guns', a: ['cannon', 24], b: ['tank', 4] },
  { t: 5, i: '🪨', n: 'Stone or steel', a: ['trebuchet', 30], b: ['howitzer', 10] },
  { t: 5, i: '🛞', n: 'Rusty tanks', a: ['landship', 10], b: ['tank', 3] },
  { t: 5, i: '🎖️', n: 'Reload!', a: ['crossbow', 80], b: ['musketeer', 40] },
];

// ---- random matchups: close, honest, repeatable
const power = (a, b) => { const A = UNITS[a]; return A.hp * Math.max(.12 * A.atk, A.atk * (DMG[A.dt][UNITS[b].cls] ?? 1) - (UNITS[b].arm || 0)) * (A.burst || 1) / A.cd; };
export function randomFight(seed) {
  const rng = makeRng(seed);
  const n = 1 + (rng() * rng() * 24 | 0); // the smaller side
  let a = '', b = '';
  for (let i = 0; i < 90; i++) { // two kinds that can hurt each other, and counts that can come close
    const ka = ROSTER[rng() * ROSTER.length | 0], kb = ROSTER[rng() * ROSTER.length | 0];
    if (ka === kb || !hits(ka, kb) || !hits(kb, ka)) continue;
    const r = power(ka, kb) / power(kb, ka), big = r >= 1 ? Math.round(n * r) : Math.round(n / r);
    if (big > most(r >= 1 ? kb : ka) || n + big > 60) continue;
    a = ka; b = kb; break;
  }
  if (!a) return { a: ['knight', 30], b: ['swordsman', 30], seed };
  const q0 = Math.sqrt(power(a, b) / power(b, a));
  const counts = q => { // the smaller side gets n, the other side q*q times as many (power balance)
    const r = q * q; let na = r >= 1 ? n : Math.round(n / r), nb = r >= 1 ? Math.round(n * r) : n;
    na = Math.min(na, most(a)); nb = Math.min(nb, most(b));
    let tot = na + nb, k = 5 - tot; while (k > 0) { if (na < most(a)) { na++; k--; } else if (nb < most(b)) { nb++; k--; } else break; }
    while (tot > 60) { if (na >= nb && na > 1) { na--; tot--; } else if (nb > 1) { nb--; tot--; } else break; }
    return [na, nb];
  };
  const trial = q => { const [na, nb] = counts(q), s = new Sim(whoCfg({ a: [a, na], b: [b, nb], seed })); while (!s.over && s.tick < 751) { s.step(); s.ev.length = 0; } return { q, na, nb, w: s.who.w, t: s.tick, left: Math.max(...s.who.hp) }; };
  const bad = r => !(r.left < .6 && r.t >= 180 && r.t <= 750), score = r => Math.abs(r.left - .4) + Math.max(0, 200 - r.t) / 200 + Math.max(0, r.t - 750) / 100;
  let q = q0, best = null, prev = null;
  for (let i = 0; i < 8; i++) {
    const r = trial(q); const d = score(r); if (!best || d < best.d) best = { d, r };
    if (!bad(r)) break;
    const s = r.w === 0 ? 1 : r.w === 1 ? -1 : i % 2 ? 1 : -1; // a too strong -> b needs more -> q up
    const nq = prev && prev.s * s < 0 ? (prev.q + q) / 2 : q * (s > 0 ? 1.6 : 1 / 1.6);
    prev = { q, s }; q = nq;
  }
  return { a: [a, best.r.na], b: [b, best.r.nb], seed };
}

// ---- links and guesses
export const packWho = f => `${f.a[0]}.${f.a[1]}-${f.b[0]}.${f.b[1]}-${f.seed}`;
export function readWho(s) {
  if (typeof s !== 'string' || !/^[\w.-]{5,80}$/.test(s)) return null;
  const m = /^(\w+)\.(\d+)-(\w+)\.(\d+)-(\d+)$/.exec(s); if (!m) return null;
  const [k1, n1, k2, n2, sd] = [m[1], +m[2], m[3], +m[4], +m[5]];
  if (sd < 1) return null;
  for (const [k, n] of [[k1, n1], [k2, n2]]) { if (!Object.hasOwn(UNITS, k)) return null; const d = UNITS[k]; if (d.naval || d.bldOnly || n < 1) return null; }
  if (!canFight(k1, k2)) return null;
  return { a: [k1, Math.min(n1, most(k1))], b: [k2, Math.min(n2, most(k2))], seed: sd };
}

const mkey = f => { const a = `${f.a[0]}.${f.a[1]}`, b = `${f.b[0]}.${f.b[1]}`; return a < b ? a + '|' + b : b + '|' + a; };
export function scoreGuess(prev, f, w, g) {
  const S = prev && typeof prev === 'object' && Number.isFinite(prev.streak) ? { streak: prev.streak | 0, best: prev.best | 0, seen: typeof prev.seen === 'string' ? prev.seen : '' } : { streak: 0, best: 0, seen: '' };
  const k = mkey(f), seen = S.seen ? S.seen.split(',') : [], again = seen.includes(k);
  const ok = w < 0 ? null : g === w;
  if (!again && w >= 0) { if (g === w) { S.streak++; S.best = Math.max(S.best, S.streak); } else S.streak = 0; seen.push(k); while (seen.length > 200 || seen.join(',').length > 5000) seen.shift(); S.seen = seen.join(','); }
  return { ok, streak: S.streak, best: S.best, again, seen: S.seen };
}

export function why(f, w) {
  const [ka, na] = f.a, [kb, nb] = f.b;
  if (w < 0) return 'Nobody could finish the other. A draw.';
  const wk = w === 0 ? ka : kb, lk = w === 0 ? kb : ka, W = UNITS[wk], L = UNITS[lk];
  if (!hits(lk, wk)) return `${plural(lk)} can't hit aircraft.`;
  if (L.atk * (DMG[L.dt][W.cls] ?? 1) - (W.arm || 0) <= L.atk * .12) return `${plural(lk)} just bounce off the armour.`;
  if (W.spl >= 1) return `One blast hits many at a time.`;
  if (W.rng > L.rng * 1.8 + 2) return `Outranged: ${plural(wk)} fight from far away.`;
  if ((DMG[W.dt][L.cls] ?? 1) >= 1.5) return `${plural(wk)} are made to beat ${plural(lk).toLowerCase()}.`;
  return `${plural(wk)} were stronger in total.`;
}