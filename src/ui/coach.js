// The one-minute lesson on screen: a pointing hand and one short line. The steps themselves are MISSIONS.coach in src/sim/story.js.
import { MISSIONS } from '../sim/story.js';
import { soldiers } from '../sim/plans.js';
import { $, esc } from './hud.js';
const T = 1.9; // seconds for one showing of the hand

export class Coach {
  constructor(G) { this.G = G; this.i = -1; }
  get on() { const A = this.G.sim.story; return !!A && A.m === 'coach' && !this.G.sim.over && this.G.playing; }
  mount(ui) { this.i = -1; this.t = 0; this.seen = false; ui.classList.toggle('coach', this.on); if (!this.on) return; ui.insertAdjacentHTML('beforeend', '<div id="coach" class="glass" role="status"></div><div id="hand" aria-hidden="true">👆</div>'); }
  step(i) { // new step: words, and a camera that shows both ends of the job
    const G = this.G, S = G.sim, M = MISSIONS.coach, s = M.steps[i]; this.i = i; this.t = 0; const mouse = !matchMedia('(pointer: coarse)').matches; $('#coach').innerHTML = `<div class="dots">${M.steps.map((_, k) => `<i class="${k < i ? 'ok' : k === i ? 'on' : ''}"></i>`).join('')}</div><b>${esc(s.n)}</b><p>${esc(mouse ? s.m : s.h)}</p><button data-act="learned">Skip</button>`;
    const c = s.hand === 'train' ? S.players[0].blds.find(b => b.type === 'barracks') : S.story.mark, a = this.mid(); if (c && s.hand !== 'train') G.view.jump((a.x + c.x) / 2, (a.z + c.z) / 2, Math.max(24, Math.hypot(a.x - c.x, a.z - c.z) * (innerWidth < innerHeight ? 2.1 : 1.35))); else if (c) G.view.jump(c.x, c.z, 22); G.sel.clear(); /* an open panel would cover the next spot */ this.c0 = [G.view.cam.tx, G.view.cam.tz];
  }
  mid() { const l = soldiers(this.G.P); if (!l.length) return this.G.P.home; const c = this.G.ui.troops.clusters(l, 6).sort((p, q) => q.l.length - p.l.length)[0]; return c.l.reduce((b, u) => Math.hypot(u.x - c.x, u.z - c.z) < Math.hypot(b.x - c.x, b.z - c.z) ? u : b); } // a real soldier, never the empty middle
  frame(dt) {
    if (!this.on) return; const G = this.G, A = G.sim.story, S = MISSIONS.coach.steps[A.i], el = $('#hand'); if (!S || !el) return; if (this.i !== A.i) this.step(A.i); this.t += dt; const cm = G.view.cam; if (S.hand === 'look' && !this.seen && Math.hypot(cm.tx - this.c0[0], cm.tz - this.c0[1]) > 3) { this.seen = true; G.cmd({ c: 'coach', k: 'look' }); }
    const v = G.view, at = q => { const p = v.project(q.x, v.groundY(q.x, q.z) + (q.k === 'b' ? .8 : .4), q.z); return p.ok ? [p.x, p.y] : null; }, dom = q => { const e = document.querySelector(q); if (!e || e.closest('.hide')) return null; const r = e.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, W = innerWidth, H = innerHeight; let a = null, b = null;
    if (S.hand === 'look') { a = [W * .62, H * .42]; b = [W * .34, H * .42]; } else if (S.hand === 'move' || S.hand === 'attack') { a = at(this.mid()); b = A.mark && at(A.mark); } else if (S.hand === 'train') a = dom('#sel [data-u]:not(.lock):not(.no)') || at(G.P.blds.find(q => q.type === 'barracks') || G.P.home); else a = dom('#advb');
    if (b && a && !G.easy.pull && this.t < 6 && (S.hand === 'move' || S.hand === 'attack')) { // zoom out until both ends of the drag are clear of the edges and the card
      const top = $('#coach').getBoundingClientRect().bottom + 30, out = [a, b].some(([x, y]) => x < 56 || x > W - 76 || y < top || y > H - 60); if (out) cm.tdist = Math.min(cm.tdist + 16 * dt, 75); if (Math.min(a[1], b[1]) < top) G.input.pan(0, 90 * dt); }
    const hide = !a || G.easy.pull || G.held; el.style.display = hide ? 'none' : ''; if (hide) return; const k = this.t % T / T, e = b ? Math.max(0, Math.min(1, (k - .22) / .5)) : 0, s = e * e * (3 - 2 * e), x = a[0] + ((b || a)[0] - a[0]) * s, y = a[1] + ((b || a)[1] - a[1]) * s, down = b ? k > .14 && k < .8 : k > .35 && k < .6;
    el.classList.toggle('down', down); el.style.opacity = b && k > .88 ? (1 - k) / .12 : 1; el.style.transform = `translate(${x - 22}px,${y - 4}px) scale(${down ? .86 : 1.08})`;
  }
}
