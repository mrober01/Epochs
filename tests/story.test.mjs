// Plays every Story mission with a simple simulated player (good), and checks that doing nothing is not enough where it should not be. node tests/story.test.mjs [mission]
import { Sim } from '../src/sim/sim.js'; import { UNITS } from '../src/sim/data.js'; import { MISSIONS, storyCfg } from '../src/sim/story.js';
let bad = 0; const ok = (c, m) => { console.log(c ? '  ok  ' : '  FAIL', m); if (!c) bad++; };
function play(m, how, seed) {
  let s = new Sim({ ...storyCfg(m), ...(seed ? { seed } : {}) }), log = [], saved = 0; while (!s.over && s.tick < 9000) {
    s.step(); for (const e of s.ev) if (e.t === 'sstep') log.push(`${e.i + 1}@${s.tick / 10 | 0}s`); s.ev.length = 0; const A = s.story;
    if (how === 'good' && s.tick % 40 === 20 && !s.over) { const P = s.players[0], me = P.units.filter(u => !UNITS[u.type].worker && u.type !== 'scout'), t = s.crates[0] || A.mark, id = l => l.map(u => u.id), S = MISSIONS[m].steps[A.i];
      if (m === 0 && A.i === 0) s.cmd(0, { c: 'move', ids: id(P.units.filter(u => u.type === 'scout')), x: t.x, z: t.z }); else if (m === 1 && A.i === 0) s.cmd(0, { c: 'garrison', ids: id(me.filter(u => u.type === 'archer')) });
      else if (S.wait) { if (P.attacked && s.tick - P.attacked.t < 60) s.cmd(0, { c: 'amove', ids: id(me.filter(u => u.o.t === 'idle')), x: P.attacked.x, z: P.attacked.z }); } else if (t) s.cmd(0, { c: 'amove', ids: id(me.filter(u => u.o.t === 'idle' && !u.tgt)), x: t.x, z: t.z }); }
    if (!saved && A.i === 1) { saved = 1; s = Sim.load(s.save()); }
    if (s.tick % 200 === 0) for (const u of s.units) if (!Number.isFinite(u.x + u.hp)) { ok(false, 'broken numbers'); return s; }
  } return Object.assign(s, { log }); }
const L = process.argv[2] !== undefined ? [+process.argv[2]] : MISSIONS.map((_, i) => i);
for (const m of L) { const M = MISSIONS[m], s = play(m, 'good'); ok(s.over && s.over.team === 0, `${M.n}: ${s.over ? (s.over.team === 0 ? s.story.stars + ' stars' : 'lost, ' + s.over.how) : 'stuck in step ' + (s.story.i + 1)} in ${(s.tick / 600).toFixed(1)} min (${s.log.join(' ')}), given ${s.story.had} soldiers, ${s.players[0].units.filter(u => !UNITS[u.type].worker).length} left`); const z = play(m, 'idle'); ok(!z.over || z.over.team !== 0, `  doing nothing does not win: ${z.over ? z.over.how + ' at ' + (z.tick / 600).toFixed(1) + ' min' : 'waits for you'}`); }
console.log(bad ? bad + ' FAILURES' : 'ALL PASS'); process.exit(bad ? 1 : 0);
