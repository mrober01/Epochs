// The 3D view: renderer, lights, day/night, camera, and syncing sim entities to instanced batches every frame.
import * as THREE from 'three';
import { EffectComposer } from '../../vendor/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../../vendor/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../../vendor/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from '../../vendor/addons/postprocessing/ShaderPass.js';
import { OutputPass } from '../../vendor/addons/postprocessing/OutputPass.js';
import { U, Batch } from './kit.js';
import { UNIT_MODELS } from './models-units.js';
import { PEOPLE } from './people.js';
import { buildingModel, natureModel, tierOf } from './models-buildings.js';
import { Terrain, BIOME } from './terrain.js';
import { FX, Weather } from './fx.js';
import { UNITS, BUILDINGS, RESOURCE_NODES } from '../sim/data.js';
import { flyY } from '../sim/combat.js';

export const QUALITY = ['Low', 'Medium', 'High', 'Ultra'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), h01 = i => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); };
const Q = [{ dpr: 1, sh: 0, bloom: 0, tuft: 0 }, { dpr: 1.5, sh: 1024, bloom: 0, tuft: 1.2 }, { dpr: 2, sh: 2048, bloom: 1, tuft: 2.5 }, { dpr: 2.5, sh: 4096, bloom: 1, tuft: 5 }];

function flat(vs, fs, max, blend) { // instanced quads: pos+size, colour+extra
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('iP', a); g.setAttribute('iC', b);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: !blend, side: THREE.DoubleSide, uniforms: U, vertexShader: vs, fragmentShader: fs })); m.frustumCulled = false; m.renderOrder = blend ? 9 : 2; let n = 0;
  return { m, add(x, y, z, s, r, g, b2, e) { if (n >= max) return; a.array.set([x, y, z, s], n * 4); b.array.set([r, g, b2, e], n * 4); n++; }, end() { g.instanceCount = n; m.visible = n > 0; a.needsUpdate = b.needsUpdate = true; n = 0; } };
}

export class View {
  constructor(canvas) {
    this.canvas = canvas; this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.outputColorSpace = THREE.SRGBColorSpace; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.camera = new THREE.PerspectiveCamera(38, 1, .5, 700); this.cam = { x: 0, z: 0, dist: 30, yaw: .6, tilt: 0, tx: 0, tz: 0, tdist: 30, tyaw: .6 }; this.tod = .32; this.opts = { quality: 2, tod: 'cycle', weather: 'clear', grid: false, bars: true, shake: true, dayLen: 420, scale: 1 };
    this.r.info.autoReset = false; this.ray = new THREE.Raycaster(); this.tmp = new THREE.Vector3(); this.fru = new THREE.Frustum(); this.sph = new THREE.Sphere(); this.pm = new THREE.Matrix4(); this.fps = 60; this.auto = 1;
  }
  load(sim) {
    this.unload(); this.sim = sim; const s = this.scene = new THREE.Scene(), B = this.B = BIOME[sim.cfg.biome] || BIOME.temperate, q = this.q = Q[this.opts.quality], qi = this.opts.quality; this.st = new WeakMap(); this.batches = new Map(); this.dying = [];
    this.sun = new THREE.DirectionalLight('#fff', 3); s.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight('#bcd8ff', '#6b5a3c', .8); s.add(this.hemi); s.fog = new THREE.Fog('#9cc', 80, 260); this.skyA = new THREE.Color(B.sky[0]); this.skyB = new THREE.Color(B.sky[1]); s.background = new THREE.Color(B.sky[1]);
    this.r.shadowMap.enabled = q.sh > 0; this.sun.castShadow = q.sh > 0; if (q.sh) { this.sun.shadow.mapSize.set(q.sh, q.sh); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .035; this.sun.shadow.radius = 2; }
    this.makeEnv(); U.uSnow.value = B.snow; this.terrain = new Terrain(s, sim, qi); this.fx = new FX(s, this, qi); this.weather = new Weather(s); this.weather.set(this.opts.weather, qi);
    this.rings = flat('attribute vec4 iP; attribute vec4 iC; varying vec2 vU; varying vec4 vC; void main(){ vU=position.xy; vC=iC; gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+vec3(position.x,0.,position.y)*iP.w,1.); }', 'varying vec2 vU; varying vec4 vC; uniform float uTime; void main(){ float d; if(vC.a>1.5){ vec2 q=abs(vU); d=max(q.x,q.y); } else d=length(vU); float a=smoothstep(1.,.95,d)*smoothstep(.8,.88,d)+smoothstep(.98,.2,d)*.16; if(vC.a>1.5) a*=.9; gl_FragColor=vec4(vC.rgb*1.3,a*fract(vC.a+.0001>=2.?.999:vC.a)); }', 700);
    this.bars = flat('attribute vec4 iP; attribute vec4 iC; varying vec2 vU; varying vec4 vC; void main(){ vU=position.xy; vC=iC; vec4 v=viewMatrix*vec4(iP.xyz,1.); v.xy+=position.xy*vec2(iP.w,min(.055+iP.w*.02,iP.w*.17)); gl_Position=projectionMatrix*v; }', 'varying vec2 vU; varying vec4 vC; void main(){ float f=step(vU.x*.5+.5,vC.a); vec3 c=mix(vec3(.05),vC.rgb,f); vec2 e=abs(vU); if(e.x>.97||e.y>.72) c=vec3(0.); gl_FragColor=vec4(c,.92); }', 700, 1); s.add(this.rings.m, this.bars.m);
    this.ghost = null; this.buildNature(); this.setupPost(); this.resize(); const h = sim.players[Math.max(0, sim.human)].home; this.jump(h.x, h.z + 1, 26); this.cam.x = h.x; this.cam.z = h.z;
  }
  unload() { if (!this.scene) return; this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); }); if (this.env) this.env.dispose(); if (this.comp) { this.comp.dispose(); this.bloom && this.bloom.dispose(); this.comp = null; } this.terrain.dispose(); this.scene = null; }
  makeEnv() { const g = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: this.skyA }, b: { value: this.skyB } }, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; uniform vec3 a,b; void main(){ vec3 d=normalize(p); vec3 c=d.y>0.?mix(b,a,pow(d.y,.6)):mix(b*.6,vec3(.16,.14,.11),min(1.,-d.y*3.)); c+=vec3(9.,8.,6.)*pow(max(0.,dot(d,normalize(vec3(.5,.7,.35)))),180.); c+=.35*pow(max(0.,1.-abs(d.y)),6.); gl_FragColor=vec4(c,1.); }' })); g.add(m); const p = new THREE.PMREMGenerator(this.r); this.env = p.fromScene(g, .02); p.dispose(); this.scene.environment = this.env.texture; m.geometry.dispose(); m.material.dispose(); }
  setupPost() {
    if (!this.q.bloom) { this.comp = null; return; } const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.comp = new EffectComposer(this.r, rt); this.comp.addPass(new RenderPass(this.scene, this.camera)); this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .42, .55, 1.0); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    this.grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uFl: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D tDiffuse; uniform float uFl; void main(){ vec4 c=texture2D(tDiffuse,u); vec2 q=u-.5; c.rgb*=1.-dot(q,q)*.55; float l=dot(c.rgb,vec3(.3,.59,.11)); c.rgb=mix(vec3(l),c.rgb,1.12); c.rgb=mix(c.rgb,vec3(1.,.97,.9),uFl); gl_FragColor=c; }' }); this.comp.addPass(this.grade);
  }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; const d = Math.min(devicePixelRatio || 1, this.q ? this.q.dpr : 1.5) * this.opts.scale * this.auto; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.camera.aspect = w / h; this.camera.fov = w < h ? 48 : 38; this.camera.updateProjectionMatrix(); if (this.comp) { this.comp.setPixelRatio(d); this.comp.setSize(w, h); this.bloom.setSize(w * d / 2, h * d / 2); } }

  // ---- batches
  batch(key, make, o) { let b = this.batches.get(key); if (!b) { b = new Batch(this.scene, make(), o); this.batches.set(key, b); } return b; }
  unitBatch(type, age) { const m = type === 'villager' ? (age > 4 ? 'villager_bot' : age > 2 ? 'villager_mid' : 'villager') : type; const hd = PEOPLE[m] && (!UNIT_MODELS[m] || this.cam.dist < [10, 18, 40, 60][this.opts.quality]); return hd ? this.batch('h' + m, () => PEOPLE[m]().build(), { cap: 32 }) : this.batch('u' + m, () => UNIT_MODELS[m]().build(), { cap: 32 }); }
  onView(x, y, z, r) { this.sph.center.set(x, y, z); this.sph.radius = r; return this.fru.intersectsSphere(this.sph); }
  bldBatch(type, tier) { return this.batch('b' + type + tier, () => buildingModel(type, tier), { bld: 1, cap: type === 'wall' ? 64 : 4 }); }
  smokesOf(b) { const q = this.batches.get('b' + b.type + tierOf(this.sim.players[b.p].age)); const s = q && q.geo.userData.smokes; return s && s.length ? s : null; }
  buildNature() { // chunked so off-screen forests cost nothing
    if (this.nat) for (const c of this.nat.values()) { this.scene.remove(c.mesh); c.mesh.dispose(); } this.nat = new Map(); const sim = this.sim, C = 32, lists = new Map(), B = this.B; this.natGeo = this.natGeo && this.natB === B ? this.natGeo : {}; this.natB = B;
    const put = (m, x, z, id, s, col) => { const k = m + '|' + ((x / C) | 0) + '|' + ((z / C) | 0); let l = lists.get(k); if (!l) lists.set(k, l = []); l.push([x, z, id, s, col]); };
    for (const r of sim.res) { if (r.dead) continue; if (r.type === 'tree') { const t = B.trees[(h01(r.id) * B.trees.length) | 0], c = B.leaf ? B.leaf[(h01(r.id + 7) * 3) | 0] : null; put(t, r.x + (h01(r.id + 1) - .5) * .5, r.z + (h01(r.id + 2) - .5) * .5, r.id, .85 + h01(r.id + 3) * .5, c); } else if (!(RESOURCE_NODES[r.type].dep && sim.cell[(r.z | 0) * sim.N + (r.x | 0)] !== r.id)) put(r.type, r.x, r.z, r.id, 1, null); }
    if (this.q.tuft) { const n = sim.N * sim.N * .18 * this.q.tuft; for (let i = 0; i < n; i++) { const x = h01(i + .3) * sim.N, z = h01(i * 1.7 + 9) * sim.N, h = sim.height(x, z); if (h < .55 || h > 3.6 || sim.pass[(z | 0) * sim.N + (x | 0)]) continue; const e = sim.cell[(z | 0) * sim.N + (x | 0)]; if (e && sim.ents.get(e)?.k === 'b') continue; const fl = B.flower && i % 9 === 4 && h01(((x / 7) | 0) * 31 + ((z / 7) | 0)) > .45; put(i % 40 === 0 ? 'rock' : fl ? 'flower' : 'tuft', x, z, i, .7 + h01(i) * .7, fl ? B.flower[(h01(i + 3) * B.flower.length) | 0] : B.tuft); } }
    for (const [k, l] of lists) { const m = k.split('|')[0], g = this.natGeo[m] || (this.natGeo[m] = natureModel(m)); const b = new Batch(this.scene, g, { cap: l.length, shadow: m !== 'tuft' && m !== 'flower' }); if (m === 'tuft' || m === 'flower') b.tuft = 1; let ax = 0, az = 0; for (const e of l) { ax += e[0]; az += e[1]; } b.begin(); const c = new THREE.Color(); for (const [x, z, id, s, col] of l) { c.set(col || '#fff'); if (m === 'tuft') c.multiplyScalar(.62 + h01(id + 2) * .3); b.push(x, sim.height(x, z) - .04, z, h01(id) * 6.28, s, 0, 0, 0, 0, c.r, c.g, c.b, 0, 0, 0, s * (.9 + h01(id + 5) * .3)); } b.end(); b.col = !!(B.leaf || m === 'tuft' || m === 'flower'); const me = b.mesh; me.boundingSphere = new THREE.Sphere(new THREE.Vector3(ax / l.length, 1, az / l.length), C * .95); me.frustumCulled = true; this.nat.set(k, b); }
    this.resVer = sim.resVer;
  }
  sees(x, z) { const s = this.sim; return !U.uFogOn.value || s.seen(x, z); }
  near(x, z, m) { return Math.hypot(x - this.cam.x, z - this.cam.z) < this.cam.dist * 1.5 + m; }

  // ---- camera
  jump(x, z, d) { this.cam.tx = x; this.cam.tz = z; if (d) this.cam.tdist = d; }
  updateCam(dt) {
    const c = this.cam, N = this.sim.N, k = 1 - Math.exp(-dt * 14); c.tx = clamp(c.tx, 0, N); c.tz = clamp(c.tz, 0, N); c.tdist = clamp(c.tdist, 3.2, N * .95); if (Math.hypot(c.tx - c.x, c.tz - c.z) > 80) { c.x = c.tx; c.z = c.tz; } c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.dist += (c.tdist - c.dist) * k; c.yaw += (c.tyaw - c.yaw) * k;
    const p = clamp((c.dist < 14 ? .3 + (c.dist - 3) * .0337 : .671 + (c.dist - 14) * .0085) + c.tilt, .16, 1.45), y = Math.max(0, this.sim.height(c.x, c.z)) * .6, ce = this.camera, s = this.opts.shake ? this.fx.shake : 0, j = () => (Math.random() - .5) * s; ce.position.set(c.x + Math.sin(c.yaw) * Math.cos(p) * c.dist + j(), y + Math.sin(p) * c.dist + j(), c.z + Math.cos(c.yaw) * Math.cos(p) * c.dist + j()); ce.lookAt(c.x, y + .4 + Math.max(0, 9 - c.dist) * .03, c.z); ce.near = Math.max(.12, c.dist * .06); ce.far = c.dist * 6 + 260; ce.updateProjectionMatrix(); ce.updateMatrixWorld(); this.fru.setFromProjectionMatrix(this.pm.multiplyMatrices(ce.projectionMatrix, ce.matrixWorldInverse)); this.scene.fog.near = c.dist * 1.6 + 25; this.scene.fog.far = c.dist * 4 + 190;
  }
  pick(px, py) { // screen px -> ground point
    const r = this.canvas.getBoundingClientRect(); this.ray.setFromCamera({ x: (px - r.left) / r.width * 2 - 1, y: -((py - r.top) / r.height) * 2 + 1 }, this.camera); const o = this.ray.ray.origin, d = this.ray.ray.direction; if (d.y > -.02) return null; let t = (o.y - 8) / -d.y; for (let i = 0; i < 400; i++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y <= Math.max(0, this.sim.height(x, z))) return { x, z, y }; t += .12 + (y > 6 ? .5 : 0); if (y < -1) return { x, z, y }; } return null;
  }
  project(x, y, z) { const v = this.tmp.set(x, y, z).project(this.camera), w = this.canvas.clientWidth, h = this.canvas.clientHeight; return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, ok: v.z < 1 }; }
  groundY(x, z) { return Math.max(0, this.sim.height(x, z)); }
  unitPos(u, a) { return [u.px + (u.x - u.px) * a, u.pz + (u.z - u.pz) * a]; }

  // ---- time of day
  updateLight(dt, speed) {
    const o = this.opts; if (o.tod === 'cycle') this.tod = (this.tod + dt * Math.min(speed, 4) / o.dayLen) % 1; else { const t = { dawn: .24, noon: .42, dusk: .735, night: .93 }[o.tod] ?? .4; this.tod += (t - this.tod) * Math.min(1, dt * 2); }
    const a = (this.tod - .25) * 6.2832, el = Math.sin(a), day = clamp(el * 3 + .25, 0, 1), dusk = clamp(1 - Math.abs(el) * 3.2, 0, 1) * (el > -.25 ? 1 : 0), wet = o.weather === 'rain' || o.weather === 'snow' ? .55 : o.weather === 'dust' ? .7 : 1; U.uNight.value = 1 - day; const s = this.sun; const nx = el > -.08; const dx = nx ? Math.cos(a) * .8 + .15 : -.4, dy = nx ? Math.max(.28, el) : .8, dz = .45; const c = this.cam, S = clamp(c.dist * 1.15, 6, 85), tex = S * 2 / (this.q.sh || 1024), ax = Math.round(c.x / tex) * tex, az = Math.round(c.z / tex) * tex; s.position.set(ax + dx * 90, dy * 90, az + dz * 90); s.target.position.set(ax, 0, az);
    s.color.setRGB(1, 1 - dusk * .42, .93 - dusk * .66); if (!nx) s.color.setRGB(.45, .6, 1); s.intensity = (nx ? .5 + day * 2.9 : .95) * wet; this.hemi.intensity = .32 + day * .55; this.hemi.color.setRGB(.55 + .2 * day + dusk * .2, .66 + .16 * day, 1); this.scene.environmentIntensity = .16 + day * .42; this.r.toneMappingExposure = 1.04;
    if (this.q.sh) { const sc = s.shadow.camera; sc.left = sc.bottom = -S; sc.right = sc.top = S; sc.near = 1; sc.far = 260; sc.updateProjectionMatrix(); }
    const f = this.scene.fog.color.copy(this.skyB).lerp(this.tmpC || (this.tmpC = new THREE.Color('#ff9a5a')), dusk * .5).multiplyScalar(.09 + day * .85 * (.6 + .4 * wet)); f.b += (1 - day) * .035; this.scene.background.copy(f); const w = this.terrain.wu; w.uLight.value = .14 + .8 * day * wet; w.uSunD.value.set(dx, dy, dz).normalize(); w.uSunC.value.copy(s.color).multiplyScalar(s.intensity * .45); w.uSkyC.value.set(f.r, f.g, f.b); w.uZen.value.set(this.skyA.r * (.1 + day * .7), this.skyA.g * (.1 + day * .7), this.skyA.b * (.14 + day * .7)); w.uFogC.value.copy(f); w.uFogR.value.set(this.scene.fog.near, this.scene.fog.far);
  }

  events(list) { const sim = this.sim; for (const e of list) { this.fx.event(e, sim); if ((e.t === 'udie' || e.t === 'bdie') && this.dying.length < 120 && this.sees(e.x, e.z)) this.dying.push({ b: e.t === 'bdie', k: e.k, p: e.p, x: e.x, z: e.z, d: e.dir || 0, t: 0, s: e.s }); } }

  // ui: {sel:Set ids, hover, ghost:{type,cells:[{tx,tz,ok}]}, me, area:{x,z,r}, rally}
  render(alpha, dt, speed, ui) {
    const sim = this.sim, st = this.st, T = sim.tick + alpha, fdt = dt * clamp(speed || 0, 0, 3); U.uTime.value += dt * (speed ? 1 : .25); U.uWind.value = this.opts.weather === 'clear' ? 1 : 1.8; this.updateCam(dt); this.updateLight(fdt, 1); this.terrain.updateFog(sim, dt, sim.allSeen); this.terrain.updateUse(sim); this.terrain.u.uGrid.value = this.opts.grid || ui.ghost ? 1 : 0; if (this.resVer !== sim.resVer || this.bv !== sim.bldVer) { if (!this.natT || performance.now() - this.natT > 700) { this.natT = performance.now(); this.bv = sim.bldVer; this.buildNature(); } }
    for (const b of this.nat.values()) if (b.tuft) b.mesh.visible = this.cam.dist < 48;
    for (const b of this.batches.values()) b.begin(); const cols = sim.players.map(p => new THREE.Color(p.color)), me = ui.me, team = me >= 0 ? sim.players[me].team : -1, R = this.rings, H = this.bars, far = this.cam.dist > 75;
    const bar = (e, x, y, z, w) => { const f = e.hp / e.mhp, c = cols[e.p]; H.add(x, y, z, w, f > .6 ? .25 : f > .3 ? .95 : 1, f > .6 ? .85 : f > .3 ? .75 : .2, .15, f); };
    for (const b of sim.blds) {
      if (!sim.allSeen && sim.players[b.p].team !== team) { const v = sim.fog[(b.z | 0) * sim.N + (b.x | 0)]; if (!v || (v === 1 && !(b.sn)) ) { let any = false; for (let j = 0; j < b.s; j += Math.max(1, b.s - 1)) for (let i = 0; i < b.s; i += Math.max(1, b.s - 1)) if (sim.fog[(b.tz + j) * sim.N + b.tx + i] === 2) any = true; if (!any && !st.get(b)) continue; } st.set(b, 1); }
      const c = cols[b.p], y = this.groundY(b.x, b.z), hit = T - (b.hit ?? -99) < 1.5; this.bldBatch(b.type, tierOf(sim.players[b.p].age)).push(b.x, y, b.z, 0, 1, 0, 0, clamp(1 - (T - (b.atkT || -99)) / 5, 0, 1), b.dir || 0, c.r, c.g, c.b, b.done);
      const sl = ui.sel.has(b.id); if (sl) R.add(b.x, y + .12, b.z, b.s * .5 + .25, b.p === me ? .3 : 1, b.p === me ? 1 : .3, .35, 2); if ((sl || (b.hp < b.mhp * .995 && this.opts.bars && !far)) && b.type !== 'wall' || (sl)) bar(b, b.x, y + (BUILDINGS[b.type].s * .55 + 1.7), b.z, b.s * .32 + .15);
    }
    for (const u of sim.units) {
      if (u.dead) continue; const d = UNITS[u.type]; if (!sim.allSeen && sim.players[u.p].team !== team) { if (!sim.seen(u.x, u.z)) continue; if (d.stealth && !ui.sel.has(u.id)) { let near = false; sim.forNear(u.x, u.z, 7, e => { if (sim.players[e.p].team === team) near = true; }); if (!near) continue; } }
      const [x, z] = this.unitPos(u, alpha); let s = st.get(u); if (!s) st.set(u, s = { ph: h01(u.id) * 6, mv: 0, yaw: u.dir, tur: 0, bank: 0, y: null }); let dd = (u.dir - s.yaw) % 6.28318; if (dd > 3.1416) dd -= 6.28318; if (dd < -3.1416) dd += 6.28318; s.yaw += dd * Math.min(1, fdt * 12 + (speed ? 0 : .0)); s.mv += ((u.mv ? 1 : 0) - s.mv) * Math.min(1, fdt * 10); const sp = d.spd * (d.cls === 'veh' || d.cls === 'siege' ? 3.4 : d.cls === 'cav' ? 3.6 : 6.2); if (u.mv) s.ph += fdt * sp / Math.max(.6, d.r * 1.3 + .5);
      let y = this.groundY(x, z), pitch = 0, roll = 0; const t = (T - u.atkT) / 10; let atk = u.type === 'trebuchet' ? (t < .35 ? t / .35 : t < 3 ? 1 - (t - .35) / 2.65 : 0) : t < .4 ? Math.sin(t / .4 * 3.1416) : 0; if (u.work) atk = Math.max(0, Math.sin(U.uTime.value * 7 + u.id)) * .8;
      if (d.fly) { y = Math.max(y, .5) + flyY(u.type) + Math.sin(U.uTime.value * 1.3 + u.id) * .15; s.bank += ((u.bank || 0) - s.bank) * Math.min(1, fdt * 5); if (d.fly === 'plane') roll = clamp(-s.bank * .9, -1, 1); else pitch = s.mv * .16; } else if (d.r > .45) { const f = .6; const hx = sim.height(x + Math.sin(s.yaw) * f, z + Math.cos(s.yaw) * f), hb = sim.height(x - Math.sin(s.yaw) * f, z - Math.cos(s.yaw) * f); pitch = -Math.atan2(hx - hb, 2 * f); }
      if (s.y === null) s.y = y; s.y += (y - s.y) * Math.min(1, dt * 14); y = s.y; let tr = 0; if (d.tur) { const w = u.tgt || t < 2 ? (u.tur || 0) - s.yaw : 0; let q = (w - s.tur) % 6.28318; if (q > 3.1416) q -= 6.28318; if (q < -3.1416) q += 6.28318; s.tur += q * Math.min(1, fdt * 7); tr = s.tur; }
      if (d.cls === 'inf' || d.cls === 'cav') { s.al = (s.al || 0) + ((u.tgt || t < 2.5 ? 1 : 0) - (s.al || 0)) * Math.min(1, fdt * 6); tr = s.al; }
      const c = cols[u.p], hit = clamp(1 - (T - (u.hit ?? -99)) / 2, 0, .98) + (1 + (u.id * 37) % 63); if (this.onView(x, y, z, d.r * 1.6 + 2.5)) this.unitBatch(u.type, sim.players[u.p].age).push(x, y, z, s.yaw, 1, s.ph, s.mv, atk, tr, c.r, c.g, c.b, hit, pitch, roll);
      if (d.fly && this.q.sh === 0) R.add(x, this.groundY(x, z) + .08, z, d.r, 0, 0, 0, .5); const sl = ui.sel.has(u.id); if (sl) { const own = u.p === me; R.add(x, (d.fly ? y - .4 : y + .07), z, d.r + .16, own ? .35 : 1, own ? 1 : .3, .4, .95); } else if (far) R.add(x, y + .1, z, Math.max(.8, d.r * 1.3), c.r, c.g, c.b, .9); if (sl || (this.opts.bars && u.hp < u.mhp && !far)) bar(u, x, y + (d.fly ? 1 : d.r * 1.3 + (d.cls === 'cav' ? 1.35 : .95)), z, (.28 + d.r * .4) * Math.min(1, .3 + this.cam.dist / 20));
      if (d.fly === 'plane' && fdt && Math.random() < fdt * 14 * this.fx.dens && this.near(x, z, 5) && UNITS[u.type].age > 3) for (const k of d.r > 1 ? [-1.6, 1.6] : [0]) this.fx.P.add(x - Math.sin(s.yaw) * 1.1 + Math.cos(s.yaw) * k, y, z - Math.cos(s.yaw) * 1.1 - Math.sin(s.yaw) * k, { s0: .07, s1: .24, life: 1.3, r: .95, g: .96, b: 1, a: .3 });
    }
    this.dying = this.dying.filter(q => { q.t += fdt; const c = cols[q.p], d = !q.b && UNITS[q.k], L = q.b ? 1.1 : d.cls === 'veh' ? .1 : 2.2; if (q.t > L) return false; const y = this.groundY(q.x, q.z); if (q.b) this.bldBatch(q.k, tierOf(sim.players[q.p].age)).push(q.x, y - q.t * .8, q.z, 0, 1, 0, 0, 0, 0, c.r * .4, c.g * .4, c.b * .4, Math.max(0, .95 - q.t / L)); else if (d.fly) { q.x += Math.sin(q.d) * fdt * 4; q.z += Math.cos(q.d) * fdt * 4; const h = flyY(q.k) - q.t * q.t * 3; if (h < 0) { if (!q.x2) { q.x2 = 1; this.fx.boom(q.x, y, q.z, d.r * 1.8); this.terrain.scorch(q.x, q.z, d.r * 1.5, .7); } return false; } this.unitBatch(q.k, 0).push(q.x, y + h, q.z, q.d + q.t * 2, 1, 0, 0, 0, 0, c.r, c.g, c.b, .4, q.t * .7, q.t * 2.6); if (Math.random() < .7) this.fx.P.add(q.x, y + h, q.z, { s0: .3, s1: .9, life: 1.4, r: 2.5, g: 1.1, b: .4, add: .8, cool: 5, a: .7 }); } else this.unitBatch(q.k, sim.players[q.p].age).push(q.x, y - Math.max(0, q.t - 1.3) * .5, q.z, q.d, 1, 0, 0, 0, 0, c.r, c.g, c.b, 0, -Math.min(1.5, q.t * 4.5)); return true; });
    // placement ghost, strike target, rally flags
    if (ui.ghost) for (const g of ui.ghost.cells) { const s = BUILDINGS[ui.ghost.type].s, x = g.tx + s / 2, z = g.tz + s / 2, y = this.groundY(x, z); this.bldBatch(ui.ghost.type, tierOf(sim.players[Math.max(0, me)].age)).push(x, y, z, 0, 1, 0, 0, 0, 0, g.ok ? .2 : 1, g.ok ? 1 : .1, g.ok ? .4 : .1, 1); R.add(x, y + .14, z, s / 2 + .1, g.ok ? .2 : 1, g.ok ? 1 : .15, .2, 2); }
    if (ui.area) { const p = 1 + Math.sin(U.uTime.value * 5) * .03; R.add(ui.area.x, this.groundY(ui.area.x, ui.area.z) + .2, ui.area.z, ui.area.r * p, 1.4, .25, .15, .95); R.add(ui.area.x, this.groundY(ui.area.x, ui.area.z) + .2, ui.area.z, ui.area.r * .4, 1.4, .6, .15, .95); }
    if (ui.pings) for (const p of ui.pings) R.add(p.x, this.groundY(p.x, p.z) + .12, p.z, (p.r || .9) * (1.3 - p.t), p.c[0], p.c[1], p.c[2], .95 * (1 - p.t)); if (ui.rally) for (const r of ui.rally) R.add(r.x, this.groundY(r.x, r.z) + .1, r.z, .45, 1, .85, .2, .95);
    for (const b of this.batches.values()) b.end(); R.end(); H.end(); this.fx.update(sim, fdt || .0001, alpha, speed); this.weather.update(this.cam);
    this.r.info.reset(); if (this.comp) { this.grade.uniforms.uFl.value = Math.min(.95, this.fx.flash); this.comp.render(dt); } else this.r.render(this.scene, this.camera);
    if (dt > 0 && dt < .5) { this.fps += (1 / dt - this.fps) * .04; this.adapt = (this.adapt || 0) + dt; if (this.adapt > 3 && this.opts.adaptive !== false) { this.adapt = 0; const o = this.auto; if (this.fps < 27) this.auto = Math.max(.5, o * .85); else if (this.fps > 52 && o < 1) this.auto = Math.min(1, o * 1.08); if (o !== this.auto) this.resize(); } }
  }
}
