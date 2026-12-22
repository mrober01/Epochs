// Cinema mode: hides the interface, films the action by itself and can record a clip to a video file.
import { UNITS } from '../sim/data.js';
import { audioTap } from '../audio.js';
const R = Math.random, pick = a => a[R() * a.length | 0], ease = t => t * t * (3 - 2 * t);
export class Cinema {
  constructor(G) { this.G = G; this.on = false; this.hot = []; }
  note(e) { // remember where things happen
    const w = { nuke: 60, bdie: 14, udie: 5, fire: 1, impact: 1, melee: 1, around: 0, launch: 25, built: 3, emp: 25, ability: 10 }[e.t]; if (!w || e.x === undefined) return;
    const h = this.hot.find(q => Math.hypot(q.x - e.x, q.z - e.z) < 7); if (h) { h.w += w; h.x += (e.x - h.x) * .1; h.z += (e.z - h.z) * .1; } else if (this.hot.length < 40) this.hot.push({ x: e.x, z: e.z, w });
  }
  start() {
    if (this.on) return; const G = this.G; this.on = true; G.sel.clear(); G.cancel(); this.keep = { ...G.view.cam }; this.fogWas = G.sim.allSeen; const d = this.el = document.createElement('div'); d.id = 'cine'; d.innerHTML = '<i class="bar t"></i><i class="bar b"></i><div class="glass"><button data-k="rec">⏺ Record</button><button data-k="next">🎬 Next shot</button><button data-k="x">✕ Exit</button></div>'; document.body.append(d); G.ui.el.style.visibility = 'hidden';
    d.addEventListener('click', e => { const k = e.target.dataset?.k; this.wake(); if (k === 'x') this.stop(); if (k === 'next') this.t = 1e9; if (k === 'rec') this.rec ? this.recStop() : this.recStart(); }); d.addEventListener('pointermove', () => this.wake()); this.esc = e => { if (e.key === 'Escape') this.stop(); }; addEventListener('keydown', this.esc); this.t = 1e9; this.wake();
  }
  wake() { this.idle = 0; this.el.classList.remove('quiet'); }
  stop() { if (!this.on) return; if (this.rec) this.recStop(); this.on = false; this.el.remove(); removeEventListener('keydown', this.esc); this.G.ui.el.style.visibility = ''; const c = this.G.view.cam; c.tx = c.x; c.tz = c.z; c.tyaw = c.yaw; c.tdist = Math.max(18, c.dist); c.tilt = this.G.settings.tilt; }
  shot() {
    const G = this.G, S = G.sim, H = this.hot.filter(h => h.w > 4 && G.view.sees(h.x, h.z)).sort((a, b) => b.w - a.w), us = S.units.filter(u => !u.dead && !UNITS[u.type].worker && G.view.sees(u.x, u.z)), bs = S.blds.filter(b => b.type !== 'wall' && G.view.sees(b.x, b.z)); let p, u = null, k;
    if (H.length && R() < .75) { p = H[R() * Math.min(3, H.length) | 0]; p.w *= .3; k = pick(['orbit', 'push', 'low', 'wide']); } else if (us.length && R() < .6) { u = pick(us); p = u; k = 'follow'; } else { p = bs.length ? pick(bs) : { x: S.N / 2, z: S.N / 2 }; k = pick(['orbit', 'push', 'wide', 'low']); }
    const y = R() * 6.28, s = R() < .5 ? 1 : -1; this.s = { k, u, x: p.x, z: p.z, y, s, len: k === 'wide' ? 7 : 5 + R() * 2 }; this.t = 0; this.cut = true;
  }
  update(dt) {
    if (!this.on) return; const G = this.G, c = G.view.cam; for (const h of this.hot) h.w *= 1 - dt * .25; this.hot = this.hot.filter(h => h.w > .5); if ((this.idle += dt) > 2.5) this.el.classList.add('quiet'); this.t += dt; if (!this.s || this.t > this.s.len) this.shot();
    const s = this.s, t = Math.min(1, this.t / s.len), e = ease(t); let x = s.x, z = s.z, y = s.y, d = 16, tilt = 0; if (s.k === 'orbit') { y += s.s * t * .9; d = 17 - 3 * e; } else if (s.k === 'push') { d = 30 - 19 * e; y += s.s * t * .15; } else if (s.k === 'low') { d = 9.5; tilt = -.12; x += Math.cos(y) * s.s * (t - .5) * 7; z -= Math.sin(y) * s.s * (t - .5) * 7; } else if (s.k === 'wide') { d = 46 + 16 * e; y += s.s * t * .35; } else { if (s.u.dead) this.t = 1e9; x = s.u.x; z = s.u.z; const f = UNITS[s.u.type]; d = f.fly ? 20 : 7.5 + f.r * 3; y += s.s * t * .5; }
    c.tx = x; c.tz = z; c.tdist = d; c.tyaw = y; c.tilt = tilt; if (this.cut) { this.cut = false; c.x = x; c.z = z; c.dist = d; c.yaw = y; }
  }
  recStart() {
    const cv = this.G.canvas, T = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)); if (!cv.captureStream || !T) return void alert('This browser cannot record video. Use your phone or computer screen recorder instead.');
    const st = cv.captureStream(30), a = audioTap(); if (a) for (const t of a.getAudioTracks()) st.addTrack(t); const L = [], m = this.rec = new MediaRecorder(st, { mimeType: T, videoBitsPerSecond: 12e6 }); m.ondataavailable = e => e.data.size && L.push(e.data); m.onstop = () => { const b = new Blob(L, { type: T.split(';')[0] }), l = document.createElement('a'); this.last = b.size; l.href = URL.createObjectURL(b); l.download = `epochs-clip-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${T.includes('mp4') ? 'mp4' : 'webm'}`; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 20000); for (const t of st.getVideoTracks()) t.stop(); }; m.start(1000); const b = this.el.querySelector('[data-k=rec]'); b.textContent = '⏹ Stop and save'; b.classList.add('on');
  }
  recStop() { const m = this.rec; this.rec = null; if (m && m.state !== 'inactive') m.stop(); const b = this.el.querySelector('[data-k=rec]'); if (b) { b.textContent = '⏺ Record'; b.classList.remove('on'); } }
}
