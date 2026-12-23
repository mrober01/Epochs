// After a loss: one line on what went wrong and one thing to try. Only reads the simulation. Uses P.raid (combat.js) and P.log (sim.js economy).
import { UNITS, AGES, RES_INFO } from './data.js';
const fighter = u => { const d = UNITS[u.type]; return !d.worker && !d.fisher && u.type !== 'scout'; };
export const soldiersOf = P => { let n = 0; for (const u of P.units) if (!u.dead && fighter(u)) n++; for (const b of P.blds) if (b.gar) for (const u of b.gar) if (fighter(u)) n++; return n; };
export function note(sim, P) { // every 10 seconds: how the match is going
  const g = P.log || (P.log = { n: 0, idle: 0, full: 0, peak: 0 }); g.n++; if (P.idle >= 3) g.idle++; if (P.pop >= P.cap && P.cap < sim.cfg.popCap) g.full++; g.peak = Math.max(g.peak, soldiersOf(P));
}
export function raided(sim, P, e, fresh) { // called when something of P is hit at home
  if (Math.hypot(e.x - P.home.x, e.z - P.home.z) > 26) return; let n = 0; sim.forNear(e.x, e.z, 14, q => { if (!q.dead && sim.enemy(P.i, q.p)) n++; });
  if (fresh || !P.raid) P.raid = { t: sim.tick, a: soldiersOf(P), e: n }; else if (n > P.raid.e) P.raid.e = n;
}
const many = (n, w) => `${n || 'no'} ${w}${n === 1 ? '' : 's'}`;
export function review(sim, p) { // { n: what happened, t: what to try } or null
  const P = sim.players[p], o = sim.over; if (!P || sim.arena || sim.city || sim.story) return null; const lost = !P.alive || (o && o.team !== P.team) || (sim.stand && sim.stand.phase === 'lost'); if (!lost) return null;
  const g = P.log || { n: 1, idle: 0, full: 0, peak: 0 }, r = P.raid, foe = sim.players.filter(q => sim.enemy(p, q.i)).sort((a, b) => b.age - a.age)[0], S = sim.stand, share = k => g[k] / Math.max(1, g.n);
  if (S) {
    const a = S.had ?? 0, w = `wave ${S.wave}`; if (a < 6 + S.wave) return { n: `You had ${many(a, 'soldier')} when ${w} came.`, t: `Try to have ${8 + S.wave * 2} ready. Train in the pause between waves, or press the green button.` };
    if (!P.blds.some(b => b.type === 'tower')) return { n: `You held ${w} without a single Watch Tower.`, t: 'Build two towers next to your Town Center and drag archers inside. They are safe there and shoot further.' };
    return { n: `You had ${many(a, 'soldier')}, and ${w} was still too strong.`, t: 'Keep your army close to the Town Center so everyone fights together. After a wave, moving up an age gives you better weapons.' };
  }
  if (g.peak < 3) return { n: `You never had more than ${many(g.peak, 'soldier')}.`, t: 'Tap your Barracks and train 5 right away. The green button does it for you.' };
  if (r && r.e >= 3 && r.a < r.e) return { n: `You had ${many(r.a, 'soldier')} when ${r.e} enemies attacked your town.`, t: `Try to have at least ${Math.min(20, Math.max(8, Math.ceil(r.e * 1.5)))} at home before they come. A Watch Tower helps too.` };
  if (foe && foe.age > P.age) return { n: `They reached the ${AGES[foe.age].n}. You were still in the ${AGES[P.age].n}.`, t: 'Press ⏫ as soon as it lights up. A new age brings stronger soldiers.' };
  if (!P.auto.workers && share('idle') > .3) return { n: 'Your villagers stood around for much of the match.', t: 'Press 👷 to find them, or let 🤖 Autopilot keep them busy.' };
  if (share('full') > .35) return { n: 'You often had no room for more people.', t: 'Build a House before the 👥 number turns red.' };
  let big = null; for (const k of ['food', 'wood', 'gold', 'stone']) if (P.res[k] > 1500 * (1 + P.age * .5) && (!big || P.res[k] > P.res[big])) big = k; if (big) return { n: `You had ${Math.round(P.res[big] / 100) * 100} ${RES_INFO[big].n.toLowerCase()} left unspent.`, t: 'Keep your Barracks busy all the time. Resources only help once you spend them.' };
  if (sim.cfg.blitz) return { n: 'They scored more points.', t: 'Send everyone together and go for buildings: each one is worth a hundred soldiers. Fresh troops arrive every 25 seconds, so keep attacking.' };
  if (o && /^Time is up/.test(o.how)) return { n: 'Time ran out while they had the higher score.', t: 'Attack earlier. Every enemy you beat and every building you take adds to your score.' };
  return { n: 'Their army was stronger at the end.', t: 'Attack with everyone at once instead of in small groups, and mix archers with foot soldiers.' };
}
