// Chaos (cfg.chaos): Blitz, plus something wild every 25 seconds: a dinosaur, a tornado, meteors, an EMP, a black hole, or a gift.
// Always announced five seconds ahead at a marked place on the map, so the player can run away, or lure the enemy into it.
import { BLITZ, points } from './blitz.js';
import { UNITS } from './data.js';
import { POWERS, god } from './modes.js';
export const CHAOS = { ...BLITZ, chaos: true };
export const EVENTS = {
  barrage: { i: POWERS.barrage.i, n: POWERS.barrage.n, d: 'Get your troops out of the circle!', good: false },
  tornado: { i: POWERS.tornado.i, n: POWERS.tornado.n, d: 'Run! The tornado is coming through.', good: false },
  dino: { i: POWERS.dino.i, n: POWERS.dino.n, d: 'A hungry dinosaur lands there. Move!', good: false },
  emp: { i: POWERS.emp.i, n: POWERS.emp.n, d: 'Machines in the circle will freeze.', good: false },
  blackhole: { i: POWERS.blackhole.i, n: POWERS.blackhole.n, d: 'A black hole opens there. Run away!', good: false },
  heal: { i: POWERS.heal.i, n: POWERS.heal.n, d: 'Healing light for one side. Stand in it!', good: true },
  rage: { i: POWERS.rage.i, n: POWERS.rage.n, d: 'Fighting fury for one side. Charge in!', good: true },
  army: { i: POWERS.army.i, n: 'Drop army', d: 'Free troops for whoever is behind.', good: true },
};
const RING = [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2], [1.5, 1.5], [-1.5, 1.5], [1.5, -1.5], [-1.5, -1.5]]; // ground troops must be able to stand here for the free army
const sol = u => { const d = UNITS[u.type]; return !u.dead && !d.worker && !d.fisher && !d.naval && u.type !== 'scout'; };
const mach = u => { const d = UNITS[u.type]; return !u.dead && (d.cls === 'veh' || d.cls === 'air' || d.age > 4); }; // what empPulse really stuns
function warn(sim) { // pick the kind, the place and the gift owner now, so the hit five seconds later is the same
  const C = sim.chaos, tcs = sim.players.map(P => P.blds.find(b => b.type === 'tc') || P.home), away = (x, z) => tcs.every(t => Math.hypot(x - t.x, z - t.z) >= 12), out = u => away(u.x, u.z);
  const S = sim.units.filter(u => sol(u) && out(u)), M = sim.units.filter(u => mach(u) && out(u)), p = points(sim.players[1]) < points(sim.players[0]) ? 1 : 0, own = sim.players[p].units.filter(sol);
  const ks = Object.keys(EVENTS).filter(k => k !== C.last && !(k === 'emp' && !M.length) && !(EVENTS[k].good && k !== 'army' && !own.length)); if (!ks.length) return false;
  const put = k => { const L = k === 'emp' ? M : k === 'army' ? own.concat(S) : EVENTS[k].good ? own : S; if (!L.length) return false; const w = sim.walker(p);
    for (let i = 0; i < 30; i++) { const u = L[(sim.rnd() * L.length) | 0], a = sim.rnd() * 6.283, r = sim.rnd() * (k === 'heal' || k === 'rage' ? 2 : 2.5), x = u.x + Math.cos(a) * r, z = u.z + Math.sin(a) * r;
      if (!sim.inMap(x, z) || (k !== 'heal' && k !== 'rage' && !away(x, z))) continue; if (k === 'army' && !RING.every(([q, s]) => sim.inMap(x + q, z + s) && w(((z + s) | 0) * sim.N + ((x + q) | 0)))) continue;
      C.k = k; C.x = x; C.z = z; C.p = EVENTS[k].good ? p : -1; sim.emit('chaos', { ph: 'warn', k, x, z }); return true; } return false; };
  for (let i = 0; i < 3 && !C.k; i++) put(ks[(sim.rnd() * ks.length) | 0]);
  if (!C.k) for (let i = 0; i < 40; i++) { const x = sim.rnd() * sim.N, z = sim.rnd() * sim.N; if (away(x, z)) { C.k = 'barrage'; C.x = x; C.z = z; C.p = -1; sim.emit('chaos', { ph: 'warn', k: 'barrage', x, z }); return true; } }
  return false;
}
export function startChaos(sim) { sim.chaos = { n: 0, at: 300 + 5 * (sim.rnd() * 21 | 0), k: '', x: 0, z: 0, last: '', p: -1 }; }
export function updateChaos(sim) { // every 5 ticks. One warning, then the hit at the same place, then on to the next
  if (sim.over || !sim.cfg.chaos || !sim.chaos) return; const C = sim.chaos, T = sim.tick, L = sim.cfg.timeLimit * 600;
  if (!C.k && C.at <= L - 50 && T >= C.at - 50 && T < C.at) warn(sim);
  else if (C.k && T >= C.at) { god(sim, C.p < 0 ? 0 : C.p, C.k, C.x, C.z); sim.emit('chaos', { ph: 'hit', k: C.k, x: C.x, z: C.z, p: C.p }); C.n++; C.last = C.k; C.k = ''; C.at += 200 + 5 * (sim.rnd() * 21 | 0); }
}