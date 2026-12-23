// "Next best move": one suggestion for the human player, and the command that carries it out.
// advise() only reads the simulation (no sim.rnd()), so asking never changes a match. act() runs through sim.cmd({c:'advice', k}).
import { UNITS, BUILDINGS, TECHS, AGES, HOUSE_POP, DIFFS, ICON } from './data.js';
import { techsFor } from './commands.js';
import { NEEDS } from './modes.js';
import { spot, put, deposit, sendTo, near4 } from './brain.js';

const n = (P, t, done) => P.blds.reduce((q, b) => q + (b.type === t && (!done || b.done >= 1) ? 1 : 0), 0);
const soldier = u => { const d = UNITS[u.type]; return !u.dead && !d.worker && !d.fisher && u.type !== 'scout'; };
const might = us => us.reduce((s, u) => { const d = UNITS[u.type]; return s + (d.hp / 100 + d.atk / d.cd / 6) * (.4 + .6 * u.hp / u.mhp); }, 0);
const names = (k, m) => { const n = UNITS[k].n; return m < 2 || /(ry|ia|s|Mk I|AA)$/.test(n) ? n : /man$/.test(n) ? n.slice(0, -3) + 'men' : n + 's'; };
const costOf = (P, c) => { let s = 0; for (const k in c) s = Math.max(s, c[k] / Math.max(1, P.res[k])); return s; }; // share of the stock it eats

// the unit a player would want next: newest gear first, then whatever the army has least of
function pickUnit(sim, P, army) {
  let best = null, bs = -1; const have = {}; for (const u of army) have[u.type] = (have[u.type] || 0) + 1;
  for (const b of P.blds) if (b.done >= 1 && b.q.length < 3 && b.type !== 'tc' && b.type !== 'dock' && !(BUILDINGS[b.type].pw < 0 && P.pw < .6)) for (const k in UNITS) {
    const d = UNITS[k]; if (d.from !== b.type || d.age > P.age || d.last < P.age || d.hero || d.worker || d.fisher || d.nuke || k === 'scout' || d.tg === 'a' || !sim.afford(P.i, d.cost)) continue;
    const siege = d.cls === 'siege' ? .35 : 1, s = siege * Math.pow(1.7, d.age - P.age) / (1 + (have[k] || 0) * .25) * (1.2 - Math.min(1, costOf(P, d.cost)) * .7); if (s > bs) { bs = s; best = { u: k, id: b.id }; }
  } if (!best) return null; let m = 5; while (m > 1 && !sim.afford(P.i, UNITS[best.u].cost, m)) m--; m = Math.max(1, Math.min(m, Math.floor((P.cap - P.pop) / UNITS[best.u].pop))); return { ...best, n: m };
}
const build = (t, why, key) => ({ k: 'b:' + (key || t), t, i: ICON[t] || '🏗️', n: 'Build ' + (/^[AEIOU](?!ni)/.test(BUILDINGS[t].n) ? 'an ' : /s$/.test(BUILDINGS[t].n) ? '' : 'a ') + BUILDINGS[t].n, w: why });
const seenAt = (sim, x, z) => sim.allSeen || sim.fog[(z | 0) * sim.N + (x | 0)] > 0;
function foeTarget(sim, P, from) { let b = null, bd = 1e9; for (const e of [...sim.blds, ...sim.units]) { if (e.dead || !sim.enemy(P.i, e.p) || e.type === 'wall' || e.type === 'gate' || e.type === 'mines' || !(e.k === 'b' ? seenAt(sim, e.x, e.z) : sim.allSeen || sim.seen(e.x, e.z))) continue; const d = Math.hypot(e.x - from.x, e.z - from.z) + (e.k === 'b' ? 0 : 8); if (d < bd) { bd = d; b = e; } } return b; }

function cityAdvice(sim, P, can) {
  const C = sim.city, a = P.age, out = [], site = t => P.blds.some(b => b.done < 1 && b.type === t), first = (l, why, key) => { const t = l.find(t => sim.buildable(t, P.i) && can(BUILDINGS[t].cost)); if (t && !site(t)) out.push(build(t, why, key)); };
  const full = C.pop > C.cap * .8 * (.15 + C.h * .95), need = Object.entries(C.need).filter(([, v]) => v < .85).sort((x, y) => x[1] - y[1]);
  const FIX = { food: a > 4 ? ['vfarm', 'farm'] : ['farm'], fun: C.pop > 450 ? ['stadium', 'park'] : C.pop > 250 && !n(P, 'funfair') ? ['funfair', 'park'] : ['park'], jobs: [...['sawmill', 'bank'].filter(t => !n(P, t)), ...['datacenter', 'market', 'lab', 'dock', 'storehouse'].filter(t => t === 'market' || n(P, t) < 4)], power: ['fusion', 'solar', ...(n(P, 'windturbine') < 6 ? ['windturbine'] : []), 'coalplant'], clean: a > 4 ? ['fusion', 'solar', 'park'] : ['park'], safe: a > 0 && !n(P, 'hospital') ? ['hospital', 'tower'] : C.pop > 400 && a > 0 ? [...(n(P, 'castle') < 3 || a < 6 ? ['castle'] : []), ...(a > 5 ? ['lasertower'] : []), 'tower'] : n(P, 'tower') < 2 ? ['tower'] : ['barracks', 'tower'] };
  for (const [k] of need) { if (k === 'clean' && a > 4 && n(P, 'coalplant', 1) && P.pwMake - P.pwUse > 90) out.push({ k: 'nocoal', i: '🍃', n: 'Close a Coal Plant', w: 'You have enough clean power now' }); else first(FIX[k], { food: 'Your people need more food', fun: 'Your people want somewhere to relax', jobs: 'Your people are looking for work', power: 'The city is short of electricity', clean: 'The air is dirty', safe: 'Your people want to feel safe' }[k], 'need-' + k); }
  if (full || !need.length) first(['apartments', 'house'], full ? 'Homes are nearly full' : 'Everyone is happy. Make room for more', 'homes'); if (need.length && need[0][1] > .55 && full) out.unshift(...out.splice(-1));
  if (!need.length && !n(P, 'wonder') && a > 1) first(['wonder'], 'A landmark your whole city will love'); return out;
}

export function advise(sim, p, snooze = {}) { // the best move right now, or null
  const P = sim.players[p], c = sim.cfg; if (!P || !P.alive || sim.over || sim.arena || c.puppet || (sim.story && sim.story.did !== 'ask')) return null;
  if (sim.story && snooze) snooze = {}; const L = [], can = (cost, m) => sim.afford(p, cost, m), vills = P.units.filter(u => UNITS[u.type].worker && !u.dead), army = P.units.filter(soldier), land = army.filter(u => !UNITS[u.type].naval), idle = vills.filter(u => u.o.t === 'idle'), S = sim.stand, a = P.age, A = P.auto, hot = P.attacked && sim.tick - P.attacked.t < 200;
  const tc = P.blds.find(b => b.type === 'tc' && b.done >= 1), sites = P.blds.filter(b => b.done < 1), add = (t, why) => { if (vills.length && !sites.some(b => b.type === t) && sim.buildable(t, p) && can(BUILDINGS[t].cost) && !(BUILDINGS[t].on && !deposit({ sim, P, home: tc || P.home }, BUILDINGS[t].on))) { L.push(build(t, why)); return true; } return false; };
  if (!n(P, 'tc') && add('tc', 'You have lost your Town Center')) return pick();
  if (idle.length && !A.workers) L.push({ k: 'work', i: '👷', n: idle.length > 1 ? `Put ${idle.length} villagers to work` : 'Put a villager to work', w: 'They are standing around' });
  if (sim.city) { L.push(...cityAdvice(sim, P, can)); return pick(); }
  const pack = A.train ? null : pickUnit(sim, P, army), train = why => { if (pack && P.pop < P.cap) L.push({ k: 'train', i: '⚔️', n: `Train ${pack.n} ${names(pack.u, pack.n)}`, w: why, u: pack.u, id: pack.id, m: pack.n }); };
  if (hot && army.length < 6) train('You are under attack!');
  const next = AGES[a + 1], up = !S && !A.age && !P.ageing && a < c.maxAge && tc; if (up && can(next.cost)) L.push({ k: 'age', i: '⏫', n: `Advance to the ${next.n}`, w: 'Better soldiers, buildings and weapons' });
  if (tc && !A.workers && vills.length < 8 + a * 3 && tc.q.length < 2 && P.pop < P.cap && can(UNITS.villager.cost)) L.push({ k: 'vill', i: '👷', n: 'Train 2 villagers', w: 'More hands, more resources', id: tc.id });
  if (P.pop + 4 > P.cap && P.cap < c.popCap && !sites.some(b => b.type === 'house')) add('house', 'No room left for more people');
  if (!n(P, 'barracks')) add('barracks', 'It trains your soldiers');
  if (P.pwUse > P.pwMake && !sites.some(b => BUILDINGS[b.type].pw > 0)) for (const t of ['fusion', 'nuclear', 'solar', 'coalplant']) if (add(t, 'You are short of electricity')) break;
  let foe = 0, near = 1e9; for (const Q of sim.players) if (Q.alive && sim.enemy(p, Q.i)) { const m = might(Q.units.filter(soldier)); foe = Math.max(foe, m); near = Math.min(near, m); } const me = might(land);
  const want = S ? 14 + S.wave * 3 : 5 + a * 4, spare = !up || Object.keys(next.cost).every(k => P.res[k] >= next.cost[k] * 1.0 + (pack ? (UNITS[pack.u].cost[k] || 0) * pack.n : 0)) || (pack && Object.keys(UNITS[pack.u].cost).every(k => !(next.cost[k] > 0) || P.res[k] - UNITS[pack.u].cost[k] * pack.n >= next.cost[k]));
  if (army.length < want) train(S ? 'Get ready for the next wave' : 'You need an army');
  // attack once the army beats the weakest rival, or when there is no more room to grow
  if (!S && !sim.story && !A.attack && sim.tick / 10 > c.peace * 60 && land.length >= 8 + a * 2 && (me > near * 1.15 || P.pop > c.popCap * .85)) { const free = land.filter(u => u.o.t === 'idle' && !u.tgt); if (free.length > land.length * .5) { const t = foeTarget(sim, P, free[0]); if (t) L.push({ k: 'attack', i: '🎯', n: `Attack ${sim.players[t.p].name}`, w: `Your ${free.length} free soldiers are strong enough`, id: t.id }); else { const s = P.units.find(u => u.type === 'scout'); if (!s) L.push({ k: 'search', i: '🧭', n: 'Search for the enemy', w: 'Your army explores the map' }); else if (s.o.t !== 'explore') L.push({ k: 'scout', i: '🧭', n: 'Send your scout exploring', w: 'You have not found the enemy yet' }); } } }
  { const s = P.units.find(u => u.type === 'scout' && u.o.t === 'idle'); if (s && !sim.allSeen && !A.scout && !S) L.push({ k: 'scout', i: '🧭', n: 'Send your scout exploring', w: 'Find the enemy, crates and gold' }); }
  if (!A.build || !sim.tick || a > 0) { if (a > 0 && !n(P, 'lab')) add('lab', 'Research makes everyone stronger'); if (a > 2) { if (!n(P, 'oilwell')) add('oilwell', 'Tanks and planes need oil'); if (!n(P, 'factory')) add('factory', 'It makes tanks'); if (a > 3 && !n(P, 'umine')) add('umine', 'Later ages need uranium'); if (a > 3 && !n(P, 'airbase')) add('airbase', 'It makes aircraft'); } if (!n(P, 'range')) add('range', 'Archers and gunners shoot from afar'); if (S && n(P, 'tower') < 6) add('tower', 'Soldiers can shoot from inside'); }
  if (!A.research && !P.blds.some(b => b.type === 'lab' && b.q.length) && n(P, 'lab', 1)) { const k = techsFor(sim, p).filter(k => can(TECHS[k].cost)).sort((x, y) => costOf(P, TECHS[x].cost) - costOf(P, TECHS[y].cost))[0]; if (k) L.push({ k: 'tech', i: '🔬', n: 'Research ' + TECHS[k].n, w: TECHS[k].d, tech: k }); }
  if (spare && army.length >= want && P.pop < c.popCap * .92) train(me < foe ? 'Your rivals have a bigger army' : 'You have resources to spare');
  // short of one thing for the next age: send people there
  if (up && !A.balance && !idle.length) { let lack = null, lv = 1; for (const k in next.cost) if (k === 'food' || k === 'wood' || k === 'stone' || k === 'gold') { const v = P.res[k] / next.cost[k]; if (v < lv && vills.filter(u => u.o.t === 'gather' && u.o.r === k).length < 3 + a) { lv = v; lack = k; } } if (lack) { const f = near4(vills, lack); if (f.length) L.push({ k: 'gather', i: { food: '🌾', wood: '🪵', stone: '🪨', gold: '🪙' }[lack], n: `Send ${f.length} villagers to ${lack}`, w: `The ${next.n} needs it`, r: lack, ids: f.map(u => u.id) }); } }
  return pick();
  function pick() { return L.find(q => !(snooze[q.k] > sim.tick)) || null; }
}

// carry out suggestion k. Returns { x, z, m } (where it happens, what to say) or an error text.
export function adviceCmd(sim, p, c) {
  const q = advise(sim, p, c.sn); if (!q || q.k !== c.k) return false; const P = sim.players[p], tc = P.blds.find(b => b.type === 'tc' && b.done >= 1), home = tc || P.blds[0] || P.home, vills = P.units.filter(u => UNITS[u.type].worker && !u.dead), at = (b, m) => ({ x: b.x, z: b.z, m });
  const ctx = { sim, P, B: P.brain, diff: DIFFS[2], vills, home, tcs: tc ? [tc] : [], reserve: {} };
  if (q.t) { const D = BUILDINGS[q.t], def = D.cat === 'def' && q.t !== 'castle', s = D.on ? deposit(ctx, D.on) : q.t === 'farm' ? spot(ctx, 'farm', home.x, home.z, 3.5, 24, 0) : spot(ctx, q.t, home.x, home.z, def ? 8 : 6, 34, 1) || spot(ctx, q.t, home.x, home.z, 4, 44, 0); if (!s) return 'No room near your base. Pick a place yourself'; if (!put(ctx, q.t, s, D.time > 25 ? 4 : 3)) return 'Your villagers are all busy building'; return { x: s[0] + D.s / 2, z: s[1] + D.s / 2, m: `Your villagers are building ${D.n}` }; }
  const run = (cmd, m, b) => { const r = sim.cmd(p, cmd); return r === true ? at(b || home, m) : r; };
  if (q.k === 'work') { let i = 0; const kinds = ['food', 'wood', 'gold', 'food', 'wood']; for (const v of vills) if (v.o.t === 'idle') { const site = P.blds.find(b => b.done < 1); if (site && i < 3) sim.cmd(p, { c: 'build', ids: [v.id], id: site.id }); else if (!sendTo(ctx, v, kinds[i % 5])) sendTo(ctx, v, 'wood') || sendTo(ctx, v, 'food'); i++; } return at(home, 'Everyone is back at work'); }
  if (q.k === 'gather') { for (const id of q.ids) { const v = sim.ents.get(id); sendTo(ctx, v, q.r); } return at(home, 'On their way'); }
  if (q.k === 'train') return run({ c: 'train', id: q.id, u: q.u, n: q.m }, `Training ${q.m} ${names(q.u, q.m)}`, sim.ents.get(q.id));
  if (q.k === 'vill') return run({ c: 'train', id: q.id, u: 'villager', n: 2 }, 'Training 2 villagers');
  if (q.k === 'age') return run({ c: 'age' }, `Advancing to the ${AGES[P.age + 1].n}`);
  if (q.k === 'tech') return run({ c: 'research', k: q.tech }, 'Researching ' + TECHS[q.tech].n, P.blds.find(b => b.type === 'lab' && b.done >= 1));
  if (q.k === 'scout') { const s = P.units.filter(u => u.type === 'scout'); return run({ c: 'explore', ids: s.map(u => u.id) }, 'Your scout is exploring', s[0]); }
  if (q.k === 'search') { const f = P.units.filter(u => soldier(u) && !UNITS[u.type].naval)[0]; return run({ c: 'explore', ids: [f.id] }, 'One soldier goes ahead to look', f); }
  if (q.k === 'attack') { const t = sim.ents.get(q.id), ids = P.units.filter(u => soldier(u) && !UNITS[u.type].naval && u.o.t === 'idle' && !u.tgt).map(u => u.id); return run({ c: 'amove', ids, x: t.x, z: t.z }, `${ids.length} soldiers are attacking!`, t); }
  if (q.k === 'nocoal') { const b = P.blds.find(b => b.type === 'coalplant' && b.done >= 1); return run({ c: 'demolish', ids: [b.id] }, 'The Coal Plant is gone. Fresh air!', b); }
  return false;
}
