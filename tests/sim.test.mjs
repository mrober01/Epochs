// Headless tests. `quick` = unit tests only, `ai <seed>` = one AI match, no args = everything.
// Fast way: run `quick`, `ai 3`, `ai 8` in parallel.
import { Sim } from '../src/sim/sim.js';
import { UNITS, BUILDINGS, TECHS, DMG, AGES } from '../src/sim/data.js';
import { MAP_TYPES } from '../src/sim/map.js';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } else console.log('  ok  ', m); };
const run = (s, n) => { for (let i = 0; i < n; i++) { s.step(); s.ev.length = 0; } };

const mode = process.argv[2];
if (mode !== 'ai') {
console.log('data integrity');
for (const k in UNITS) { const u = UNITS[k]; if (!BUILDINGS[u.from]) ok(false, k + ' from'); if (!DMG[u.dt]) ok(false, k + ' dt'); if (BUILDINGS[u.from].age > u.age) ok(false, k + ' available before its building'); }
for (const k in TECHS) if (!(TECHS[k].age <= 7)) ok(false, k); ok(true, `${Object.keys(UNITS).length} units, ${Object.keys(BUILDINGS).length} buildings, ${Object.keys(TECHS).length} techs`);

console.log('maps');
for (const map in MAP_TYPES) for (const seed of [1, 2, 3]) { const s = new Sim({ seed, map, size: 128, players: [{ human: true }, {}, {}, {}] }); const a = s.starts[0]; const w = s.walker(0); const bad = s.starts.filter((b, i) => i && !s.pf.find(a.x + 3, a.z + 3, [b.x + 3, b.z + 3, b.x + 3, b.z + 3], 1.5, w, 1e6).ok).length; if (bad) ok(false, `${map} seed ${seed}: ${bad} unreachable`); if (seed === 1) ok(!bad, `${map}: res=${s.res.length} deposits=${s.deps.length}`); }

console.log('orders');
{ const s = new Sim({ seed: 5, players: [{ human: true }, { diff: 0 }], peace: 99 }); const P = s.players[0], v = P.units.filter(u => u.type === 'villager'); const h = P.home;
  const berry = s.nearestRes(h.x, h.z, 'food', 20), tree = s.nearestRes(h.x, h.z, 'wood', 20); s.cmd(0, { c: 'gather', ids: [v[0].id, v[1].id], id: berry.id }); s.cmd(0, { c: 'gather', ids: [v[2].id], id: tree.id });
  let at = null; for (let r = 5; r < 12 && !at; r++) if (s.canPlace('house', 0, h.x + r, h.z + 3)) at = r; const b = s.cmd(0, { c: 'place', type: 'house', tx: h.x + at, tz: h.z + 3, ids: [v[3].id] }); const f0 = P.res.food, w0 = P.res.wood; run(s, 400);
  ok(P.res.food > f0, 'food gathered ' + (P.res.food - f0).toFixed(0)); ok(P.res.wood > w0, 'wood gathered ' + (P.res.wood - w0).toFixed(0)); ok(b.done >= 1, 'house built');
  s.cmd(0, { c: 'train', id: P.blds[0].id, u: 'villager', n: 2 }); const n = P.units.length; run(s, 250); ok(P.units.length === n + 2, 'trained villagers');
  const sv = s.save(), s2 = Sim.load(sv); ok(s.units.every(u => { const w = s2.ents.get(u.id); return w && w.x === u.x && w.z === u.z && w.hp === u.hp && w.o.t === u.o.t; }) && s.res.every(r => { const w = s2.ents.get(r.id); return w && Math.abs(w.n - r.n) < .01 && (w.g || 0) === (r.g || 0); }), 'a loaded game is exactly the saved one');
  // paths are not saved, so walkers plan again and a villager may be trained a few ticks sooner or later
  run(s, 200); run(s2, 200); ok(Math.abs(s2.units.length - s.units.length) < 2 && Math.abs(s2.players[0].res.food - s.players[0].res.food) < 40, 'save/load round trip, ' + (sv.length / 1024 | 0) + ' KB'); }

console.log('strikes');
{ const s = new Sim({ seed: 5, startAge: 4, startRes: 'huge', players: [{ human: true }, { diff: 0 }], peace: 99 }); const e = s.players[1]; s.addBuilding('nuclear', 1, e.home.x + 5, e.home.z - 2, true); s.addBuilding('silo', 0, s.players[0].home.x + 6, s.players[0].home.z, true).stock = 1; const silo = s.players[0].blds.find(b => b.type === 'silo'); const n = e.units.length;
  s.cmd(0, { c: 'strike', id: silo.id, x: e.home.x + 6, z: e.home.z }); run(s, 90); ok(e.units.length < n, `nuke killed ${n - e.units.length} units`); ok(!e.blds.some(b => b.type === 'nuclear'), 'reactor melted down');
  for (const k of ['jet', 'nukebomber', 'heli', 'mothership', 'titan', 'trebuchet', 'phase']) for (let i = 0; i < 4; i++) s.addUnit(k, 0, s.starts[0].x + 6 + i, s.starts[0].z + 8); s.refresh(); s.cmd(0, { c: 'amove', ids: s.players[0].units.map(u => u.id), x: e.home.x, z: e.home.z }); run(s, 3000); ok(s.over && s.over.team === 0, 'combined arms win: ' + JSON.stringify(s.over)); }

}
if (mode !== 'quick') {
  console.log('AI vs AI'); const seeds = mode === 'ai' ? [+process.argv[3]] : [3, 8];
  for (const seed of seeds) {
    const s = new Sim({ seed, map: seed % 2 ? 'plains' : 'lakes', players: [{ diff: 2, team: 0 }, { diff: 1, team: 1 }, { diff: 2, team: 2 }] }); const t0 = performance.now(); let mx = 0, last = [0, 0, 0];
    for (let i = 1; i <= 36000 && !s.over; i++) { const a = performance.now(); s.step(); mx = Math.max(mx, performance.now() - a); s.ev.length = 0; for (const p of s.players) if (p.age !== last[p.i]) { last[p.i] = p.age; console.log(`   ${(i / 600).toFixed(1)}m ${p.name} -> ${AGES[p.age].n}`); }
      if (i % 6000 === 0) console.log(`  ${i / 600}m`, s.players.map(p => `${p.name}:age${p.age} pop${p.pop}/${p.cap} v${p.units.filter(u => u.type === 'villager').length} b${p.blds.length} k${p.st.kills} pw${p.pw.toFixed(1)} ${Object.values(p.res).map(Math.round).join('/')}`).join(' | ')); }
    console.log(`  seed ${seed}: ${(s.tick / 600).toFixed(1)} game-min in ${((performance.now() - t0) / 1000).toFixed(1)}s, avg ${((performance.now() - t0) / s.tick).toFixed(2)}ms/tick, worst ${mx.toFixed(0)}ms, over=${JSON.stringify(s.over)}`); ok(s.players.some(p => p.age >= 4), 'AI reaches Atomic Age');
  }
}
console.log(fails ? `${fails} FAILURES` : 'ALL PASS'); process.exit(fails ? 1 : 0);
