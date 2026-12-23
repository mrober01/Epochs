// First Battle (cfg.first): a real match made short and winnable for someone new. You start with a small army; the rival has a weak camp, one small raid and no plans.
// Take the rival Town Center to win. No extra state is saved: everything follows from the clock.
import { UNITS } from './data.js';
import { setOrder } from './units.js';
import { build, free } from './story.js';
import { soldiersOf } from './review.js';
export const FIRST = { first: true, size: 80, map: 'plains', biome: 'temperate', startAge: 1, maxAge: 2, startRes: 'high', res: 'high', pace: 3, popCap: 60, timeLimit: 8, victory: 'conquest', reveal: true, crates: false, nukes: false };
export const SEEDS = [3, 5, 8, 11, 14, 21, 34, 40]; // maps the test has played
export const firstCfg = (i = 0) => ({ ...FIRST, seed: SEEDS[i % SEEDS.length], players: [{ human: true, team: 0, auto: { workers: 1, balance: 1, build: 1, defend: 1, scout: 1 } }, { team: 1, diff: 0, name: 'Red camp' }] });
const RAID = 1100, HELP = 400; // 1 min 50 s; volunteers at most every 40 s

function put(sim, p, list, x, z, o) { for (const k in list) for (let n = 0; n < list[k]; n++) { const [X, Z] = free(sim, p, k, x, z), u = sim.addUnit(k, p, X, Z); u.hx = X; u.hz = Z; if (o) setOrder(u, { ...o }); else if (p) u.st = 'def'; sim.refresh(); } }
export function startFirst(sim) {
  const [a, b] = sim.players, h = a.home, e = b.home; for (const k in b.auto) b.auto[k] = k === 'workers' || k === 'balance' || k === 'defend';
  build(sim, 0, 'barracks', h.x - 7, h.z + 3); build(sim, 0, 'range', h.x + 7, h.z + 3); build(sim, 0, 'house', h.x - 3, h.z - 8); build(sim, 0, 'house', h.x + 2, h.z - 8); put(sim, 0, { swordsman: 6, archer: 4 }, h.x, h.z + 6);
  build(sim, 1, 'house', e.x - 6, e.z); build(sim, 1, 'barracks', e.x + 7, e.z); const tc = b.blds.find(q => q.type === 'tc'); tc.hp = tc.mhp = Math.round(tc.mhp * .11); b.units.filter(u => UNITS[u.type].worker).slice(3).forEach(u => { u.dead = 1; sim.ents.delete(u.id); }); b.units = b.units.filter(u => !u.dead); sim.units = sim.units.filter(u => !u.dead); put(sim, 1, { militia: 5 }, e.x, e.z + 4);
}
export function updateFirst(sim) {
  if (sim.over) return; const [a, b] = sim.players, tc = P => P.blds.some(q => q.type === 'tc' && q.done >= 1);
  b.res.food = 0; // no new villagers: an army that has won would chase them forever
  if (sim.tick === RAID) { const h = a.home, e = b.home, d = Math.hypot(h.x - e.x, h.z - e.z), k = Math.min(1, 22 / d); put(sim, 1, { militia: 3 }, h.x + (e.x - h.x) * k, h.z + (e.z - h.z) * k, { t: 'amove', x: h.x, z: h.z }); }
  if (sim.tick > 300 && sim.tick % HELP === 0 && soldiersOf(a) < 4) { const h = a.home; put(sim, 0, { swordsman: 6, archer: 4 }, h.x, h.z + 6); sim.emit('fhelp', { x: h.x, z: h.z + 6 }); } // lost everyone? Nobody should sit and wait in their first battle
  if (!tc(b)) sim.win(0, 'You took their Town Center'); else if (!tc(a)) sim.win(1, 'They took your Town Center');
}
