// First Battle: every map must be short and winnable for a beginner. Also the after-loss tips. node tests/first.test.mjs (no server)
import { Sim } from '../src/sim/sim.js'; import { firstCfg, SEEDS } from '../src/sim/first.js'; import { advise } from '../src/sim/advise.js'; import { review } from '../src/sim/review.js';
let bad = 0; const ok = (c, m) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) bad++; };
const HOW = {
  green: s => { if (s.tick % 80) return; const q = advise(s, 0, s._sn ||= {}); if (q) { const r = s.cmd(0, { c: 'advice', k: q.k, sn: s._sn }); if (!r || !r.m) s._sn[q.k] = s.tick + 300; } },
  attack: s => { if (s.tick % 600 === 300) s.cmd(0, { c: 'plan', k: 'attack' }); }, // presses the big Attack button now and then, trains nobody
  nothing: () => {},
};
const run = (cfg, f, max = 6500) => { const s = new Sim(cfg); while (!s.over && s.tick < max) { s.step(); s.ev.length = 0; f(s); } return s; };
for (const k in HOW) { const L = SEEDS.map((_, i) => run(firstCfg(i), HOW[k])), t = L.map(s => (s.tick / 600)), w = L.filter(s => s.over && s.over.team === 0).length; console.log('      ', k, L.map((s, i) => `${SEEDS[i]}:${s.over ? (s.over.team ? 'lost' : 'won') : '?'} ${t[i].toFixed(1)}m`).join('  '), L[0].over && L[0].over.how);
  if (k === 'green') { ok(w === L.length, `pressing only the green button wins ${w} of ${L.length}`); const m = [...t].sort((a, b) => a - b)[L.length >> 1]; ok(m > 1.2 && m < 6.5 && Math.max(...t) < 8, `usual length ${m.toFixed(1)} min, longest ${Math.max(...t).toFixed(1)}`); }
  if (k === 'attack') { const q = L.filter(s => s.over && /Town Center/.test(s.over.how) && !s.over.team).length; ok(q >= L.length * .75, `pressing only Attack takes their Town Center in ${q} of ${L.length}`); }
  if (k === 'nothing') ok(L.every(s => s.players[0].blds.some(b => b.type === 'tc')), 'doing nothing does not lose your town'); }
{ const s = run(firstCfg(0), () => {}, 700), a = s.save(), b = Sim.load(a), f = t => t.replace(/"idle":\d+/g, ''); /* recounted on load */ ok(b.cfg.first && f(b.save()) === f(a), 'saves and loads'); }
// tips
const base = { seed: 7, size: 96, pace: 3, popCap: 100, startRes: 'normal', players: [{ human: true, team: 0, auto: { workers: 1, balance: 1, build: 1 } }, { team: 1, diff: 2 }] };
{ const s = run(base, () => {}, 14000), r = review(s, 0); ok(s.over && s.over.team === 1 && r && r.n && r.t, 'a lost match gets a tip: ' + JSON.stringify(r)); ok(review(s, 1) === null, 'the winner gets none'); }
{ const s = run({ ...base, mode: 'stand', map: 'plains', reveal: true, victory: 'sandbox', startRes: 'high' }, s => { if (s.stand.picks) s.cmd(0, { c: 'perk', k: s.stand.picks[0] }); }, 14000), r = review(s, 0); ok(s.stand.phase === 'lost' && r && /wave \d/.test(r.n), 'a lost Last Stand gets a tip: ' + JSON.stringify(r)); }
{ const f = (o, P = {}) => { const s = new Sim(base); for (let i = 0; i < 5; i++) s.step(); const p = s.players[0]; p.log = { n: 50, idle: 0, full: 0, peak: 20 }; Object.assign(p.log, o.log || {}); if (o.raid) p.raid = o.raid; if (o.foe) s.players[1].age = o.foe; Object.assign(p.res, { food: 100, wood: 100, gold: 100, stone: 100 }, o.res); s.over = { team: 1, how: o.how || 'Conquest', tick: 5 }; if (o.auto === 0) p.auto.workers = false; return review(s, 0).n; };
  const T = { 'never had': f({ log: { peak: 1 } }), '4 soldiers when 9': f({ raid: { t: 1, a: 4, e: 9 } }), 'reached the': f({ foe: 2 }), 'stood around': f({ auto: 0, log: { idle: 40 } }), 'no room': f({ log: { full: 40 } }), 'left unspent': f({ res: { wood: 5000 } }), 'Time ran out': f({ how: 'Time is up. Highest score wins' }), 'stronger at the end': f({}) }; for (const k in T) ok(T[k].includes(k), T[k]); }
console.log(bad ? bad + ' FAILURES' : 'ALL PASS'); process.exit(bad ? 1 : 0);
