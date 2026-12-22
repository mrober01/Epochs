// Model kit: builds every unit/building from primitives into ONE geometry, drawn with ONE shared "uber" shader.
// Surface detail (bricks, planks, tiles, panels, lit windows) is procedural in the fragment shader: no texture files.
// Animation (legs, turrets, rotors, trebuchet arms) happens in the vertex shader: one draw call per unit type.
import * as THREE from 'three';

// Surface ids. Keep in sync with the switch in FRAG_DETAIL.
export const M = { plain: 0, brick: 1, wood: 2, tile: 3, metal: 4, window: 5, glow: 6, concrete: 7, glass: 8, thatch: 9, soil: 10, cloth: 11, leaf: 12, skin: 13, hair: 14, mail: 15, leather: 16, camo: 17, fur: 18 };
// Animated part ids. Keep in sync with VERT_ANIM.
export const A = { none: 0, legA: 1, legB: 2, arm: 3, turret: 4, rotor: 5, prop: 6, wheel: 7, treb: 8, dish: 9, flag: 10, ring: 11, recoil: 12, sway: 13, hover: 14, wing: 26, sail: 27,
  // jointed figures. Pivot for these = [upperJointY, lowerJointY, z] (rotation is about X, so x is not needed)
  thighA: 15, shinA: 16, thighB: 17, shinB: 18, torso: 19, armL: 20, foreL: 21, armR: 22, foreR: 23, gun: 24, head: 25 };
const DUAL = id => id >= 15 && id < 27;

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const cache = {};
const prim = (k, f) => cache[k] || (cache[k] = (() => { const g = f(); return g.index ? g.toNonIndexed() : g; })());

export class Kit { // Kit.low = true builds a light version of any model for distant views: fewer sides, no tiny parts
  constructor() { this.low = Kit.low; this.pos = []; this.nor = []; this.col = []; this.mat = []; this.piv = []; this.st = { mat: 0, part: 0, piv: [0, 0, 0], team: 0, glow: 0 }; this.xf = null; }
  // o: {c color, m surface, part, piv, team 0..1 (tint with player colour), glow (emissive strength), rx, ry, rz}
  add(g, x, y, z, sx, sy, sz, o = {}) {
    _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)); _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)); if (this.xf) _m.premultiply(this.xf);
    const P = g.attributes.position, N = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(_m), v = new THREE.Vector3(); _c.set(o.c ?? '#888');
    const part = o.part ?? this.st.part; let pv = o.piv ?? this.st.piv; if (this.xf) { if (DUAL(part)) { const e = this.xf.elements, s = e[5]; pv = [pv[0] * s + e[13], pv[1] * s + e[13], pv[2] * s + e[14]]; } else { v.set(...pv).applyMatrix4(this.xf); pv = [v.x, v.y, v.z]; } } const flip = _m.determinant() < 0;
    for (let i = 0; i < P.count; i++) {
      const k = flip ? i - i % 3 + (2 - i % 3) : i; v.fromBufferAttribute(P, k).applyMatrix4(_m); this.pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, k).applyMatrix3(nm).normalize(); this.nor.push(v.x, v.y, v.z);
      this.col.push(_c.r, _c.g, _c.b); this.mat.push(o.m || 0, o.team || 0, part, o.glow || 0); this.piv.push(pv[0], pv[1], pv[2]);
    } return this;
  }
  quad(a, b, c, d, o) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...b, ...a, ...d, ...c], 3)); g.computeVertexNormals(); return this.add(g, 0, 0, 0, 1, 1, 1, o); }
  part(id, piv, f) { const o = this.st; this.st = { ...o, part: id, piv }; f(this); this.st = o; return this; }
  at(x, y, z, ry, f, s = 1) { const o = this.xf, m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new THREE.Vector3(s, s, s)); this.xf = o ? o.clone().multiply(m) : m; f(this); this.xf = o; return this; }
  // y = BOTTOM of the shape for box/cyl/cone/gable/pyr
  box(x, y, z, w, h, d, o) { return this.add(prim('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y + h / 2, z, w, h, d, o); }
  boxc(x, y, z, w, h, d, o) { return this.add(prim('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y, z, w, h, d, o); }
  bev(x, y, z, w, h, d, o = {}) { const t = o.t ?? .72; return this.add(prim('bev' + t, () => { const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * t); p.setZ(i, p.getZ(i) * t); } g.computeVertexNormals(); return g; }), x, y + h / 2, z, w, h, d, o); }
  cyl(x, y, z, r, h, o = {}) { const n = o.n || 12, t = o.t ?? 1; return this.add(prim('cyl' + n + '_' + t, () => new THREE.CylinderGeometry(t, 1, 1, n)), x, y + h / 2, z, r, h, r, o); }
  cylc(x, y, z, r, h, o = {}) { const n = o.n || 10, t = o.t ?? 1; return this.add(prim('cyl' + n + '_' + t, () => new THREE.CylinderGeometry(t, 1, 1, n)), x, y, z, r, h, r, o); }
  tubeZ(x, y, z, r, l, o = {}) { return this.cylc(x, y, z, r, l, { ...o, rx: 1.5708 + (o.pitch || 0) }); }
  cone(x, y, z, r, h, o = {}) { const n = o.n || 12; return this.add(prim('cone' + n, () => new THREE.ConeGeometry(1, 1, n)), x, y + h / 2, z, r, h, r, o); }
  pyr(x, y, z, w, h, d, o = {}) { return this.add(prim('pyr', () => { const g = new THREE.ConeGeometry(.70711, 1, 4).toNonIndexed(); g.rotateY(Math.PI / 4); g.computeVertexNormals(); return g; }), x, y + h / 2, z, w, h, d, o); }
  sph(x, y, z, r, o = {}) { if (this.low && r < .03) return this; const n = this.low ? 5 : o.n || 10; return this.add(prim('sph' + n, () => new THREE.SphereGeometry(1, n, Math.max(this.low ? 4 : 6, n * .7 | 0))), x, y, z, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), o); }
  dome(x, y, z, r, o = {}) { const n = o.n || 14; return this.add(prim('dome' + n, () => new THREE.SphereGeometry(1, n, 6, 0, 6.2832, 0, 1.5708)), x, y, z, r, r * (o.sy || 1), r, o); }
  torus(x, y, z, r, t, o = {}) { if (this.low && t < .02) return this; return this.add(prim('tor' + (this.low ? 'l' : '') + (t / r).toFixed(2), () => new THREE.TorusGeometry(1, t / r, this.low ? 4 : 7, this.low ? 9 : 22)), x, y, z, r, r, r, o); }
  ico(x, y, z, r, o = {}) { return this.add(prim('ico' + (o.d || 0), () => { const g = new THREE.IcosahedronGeometry(1, o.d || 0); if (!o.d) return g; const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), k = 1 + .13 * Math.sin(a * 5 + b * 3) * Math.cos(c * 4 + b * 2); p.setXYZ(i, a * k, b * k, c * k); g.attributes.normal.setXYZ(i, a, b, c); } return g; }), x, y, z, r * (o.sx || 1), r * (o.sy || 1), r * (o.sz || 1), o); }
  // Smooth organic shape: a skin over rings along a 3D path. pts: [x, y, z, halfWidth, halfDepth]
  tube(pts, o = {}) {
    if (this.low) { let r = 0; for (const p of pts) r = Math.max(r, p[3], p[4] ?? p[3]); if (r < .02) return this; if (pts.length > 4) { const k = pts.length > 6 ? 3 : 2; pts = pts.filter((_, i) => i === 0 || i === pts.length - 1 || i % k === 1); } }
    const n = this.low ? Math.max(5, Math.min(6, (o.n || 9) - 2)) : o.n || 9, P = [], I = [], t = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), q = pts.map(p => new THREE.Vector3(p[0], p[1], p[2]));
    pts.forEach((p, i) => { t.copy(q[Math.min(i + 1, q.length - 1)]).sub(q[Math.max(i - 1, 0)]).normalize(); u.set(1, 0, 0).addScaledVector(t, -t.x); if (u.lengthSq() < .05) u.set(0, 0, 1).addScaledVector(t, -t.z); u.normalize(); w.crossVectors(u, t); for (let k = 0; k < n; k++) { const a = k / n * 6.28318, c = Math.cos(a) * p[3], s = Math.sin(a) * (p[4] ?? p[3]); P.push(p[0] + u.x * c + w.x * s, p[1] + u.y * c + w.y * s, p[2] + u.z * c + w.z * s); } });
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; I.push(a, a + n, b, b, a + n, b + n); }
    if (o.cap !== 0) for (const [r, f] of [[0, 1], [pts.length - 1, 0]]) { const c = P.length / 3; P.push(pts[r][0], pts[r][1], pts[r][2]); for (let k = 0; k < n; k++) { const a = r * n + k, b = r * n + (k + 1) % n; f ? I.push(c, a, b) : I.push(c, b, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return this.add(g.toNonIndexed(), 0, 0, 0, 1, 1, 1, o);
  }
  // ridge runs along X
  gable(x, y, z, w, h, d, o = {}) { return this.add(prim('gable', () => { const s = new THREE.Shape(); s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(0, 1); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); g.rotateY(Math.PI / 2); return g; }), x, y, z, w, h, d, o); }
  wing(pts, y, h, o = {}) { const k = 'wing' + JSON.stringify(pts); return this.add(prim(k, () => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1])); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g; }), 0, y, 0, 1, h, 1, o); }
  build() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); f('position', this.pos, 3); f('normal', this.nor, 3); f('color', this.col, 3); f('aM', this.mat, 4); f('aPv', this.piv, 3);
    g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.h = g.boundingBox.max.y; return g;
  }
}

// ---------- shared uniforms (updated once per frame by scene.js)
export const U = {
  uTime: { value: 0 }, uNight: { value: 0 }, uFog: { value: null }, uFogOn: { value: 1 }, uMap: { value: 128 }, uSnow: { value: 0 }, uWind: { value: 1 }, uCloud: { value: new THREE.Vector3(0, 0, .3) },
};

export const FOG_GLSL = `
uniform sampler2D uFog; uniform float uMap; uniform float uFogOn;
float fogVis(vec3 w){ return mix(1.0, texture2D(uFog, w.xz/uMap).r, uFogOn); }
vec3 applyFow(vec3 c, float v){ float g=dot(c,vec3(.3,.55,.15)); vec3 dim=mix(vec3(g),c,.45)*.42*vec3(.86,.94,1.12); vec3 r=mix(vec3(.012,.017,.028), dim, smoothstep(.02,.45,v)); return mix(r,c,smoothstep(.55,.95,v)); }`;
export const HASH_GLSL = `
uniform vec3 uCloud; // drifting offset x, z and shadow strength
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float cloudN(vec2 p){ vec2 q=p*.026+uCloud.xy; return vn(q)*.54+vn(q*2.13+7.)*.29+vn(q*4.7+3.)*.17; }
float cloudSh(vec3 w){ return 1.-uCloud.z*smoothstep(.5,.7,cloudN(w.xz)); }`;

const VERT_HEAD = `
attribute vec4 aM; attribute vec3 aPv;
#ifdef USE_INSTANCING
attribute vec4 iA; attribute vec4 iB;
#endif
uniform float uTime; uniform float uWind;
varying vec4 vM; varying vec3 vOP; varying vec3 vON; varying vec4 vB; varying vec3 vWP; varying vec3 vWN2; varying float vSeed;
mat3 rX(float a){float s=sin(a),c=cos(a);return mat3(1,0,0,0,c,s,0,-s,c);} mat3 rY(float a){float s=sin(a),c=cos(a);return mat3(c,0,-s,0,1,0,s,0,c);} mat3 rZ(float a){float s=sin(a),c=cos(a);return mat3(c,s,0,-s,c,0,0,0,1);}
void animate(inout vec3 p, inout vec3 n){
  #ifdef USE_INSTANCING
  vec4 a=iA; float seed=fract(instanceMatrix[3][0]*.137+instanceMatrix[3][2]*.291);
  #else
  vec4 a=vec4(0.); float seed=.3;
  #endif
  #ifdef USE_INSTANCING
  if(iB.w>=1.) seed=floor(iB.w)/64.; // units carry a stable personal seed (skin, hair, idle timing)
  #endif
  vSeed=seed; int k=int(aM.z+.5);
  if(k==26){ float t=uTime*6.+seed*40., g=smoothstep(-.3,.5,sin(uTime*.7+seed*25.)); float f=sin(t)*.6*g+.12, w=abs(p.x); p.y+=w*f+w*w*sin(t-1.)*g*.7; p.x*=1.-.25*abs(f); n=normalize(n+vec3(-sign(p.x)*f,0.,0.)); return; }
  if(k==27){ mat3 Q=rZ(uTime*.6+seed*6.); p=Q*(p-aPv)+aPv; n=Q*n; return; }
  if(k>=15){
    float up=aPv.x, lo=aPv.y, z=aPv.z, s=sin(a.x), c=cos(a.x), mv=a.y; if(k==17||k==18){ s=-s; c=-c; } mat3 Q; vec3 h=vec3(0.,up,z), kn=vec3(0.,lo,z);
    if(k<=18){ if(k==16||k==18){ Q=rX(max(0.,-c)*1.05*mv+.1*mv); p=Q*(p-kn)+kn; n=Q*n; } Q=rX(s*.62*mv); p=Q*(p-h)+h; n=Q*n; p.y+=abs(s)*.012*mv; return; }
    float idle=sin(uTime*1.7+seed*40.)*(1.-mv);
    if(k==21){ Q=rX(-.28-.55*mv); p=Q*(p-kn)+kn; n=Q*n; } if(k==23){ Q=rX(-.55-.5*a.z); p=Q*(p-kn)+kn; n=Q*n; }
    if(k==20||k==21){ Q=rX(-s*.6*mv+idle*.03); p=Q*(p-h)+h; n=Q*n; } if(k==22||k==23){ Q=rX(s*.45*mv-a.z*2.2-idle*.03); p=Q*(p-h)+h; n=Q*n; }
    if(k==24){ Q=rX((1.-a.w)*.5-.06*idle); p.z-=a.z*.05; p=Q*(p-h)+h; n=Q*n; }
    if(k==25){ Q=rY(sin(uTime*.55+seed*50.)*.5*(1.-mv)*smoothstep(.2,.9,sin(uTime*.23+seed*20.))); p=Q*(p-h)+h; n=Q*n; }
    Q=rY(s*.13*mv)*rX(.11*mv+a.z*.12); vec3 hp=vec3(0.,.47,0.); if(up>1.05) hp.y=.95; p=Q*(p-hp)+hp; n=Q*n; p.y+=abs(c)*.03*mv+idle*.003; return;
  } mat3 R=mat3(1.0); vec3 off=vec3(0.);
  if(k==1) R=rX(sin(a.x)*.75*a.y); else if(k==2) R=rX(-sin(a.x)*.75*a.y);
  else if(k==3) R=rX(-a.z*1.9+sin(a.x)*.35*a.y); else if(k==4) R=rY(a.w);
  else if(k==5) R=rY(uTime*26.); else if(k==6) R=rZ(uTime*34.); else if(k==7) R=rX(a.x);
  else if(k==8) R=rX(-a.z*2.1); else if(k==9) R=rY(uTime*.7+seed*6.); else if(k==11) R=rY(uTime*1.6);
  else if(k==12) off=vec3(0.,0.,-a.z*.35); else if(k==14) off=vec3(0.,sin(uTime*2.+seed*20.)*.08,0.);
  p=R*(p-aPv)+aPv+off; n=R*n;
  if(k==10){ float d=length(p.xz-aPv.xz); p.z+=sin(uTime*6.*uWind-d*7.+seed*9.)*.16*d; p.y+=sin(uTime*5.-d*5.)*.05*d; }
  if(k==13){ float h=max(0.,p.y-.3); float w=sin(uTime*1.4*uWind+seed*40.+p.y)*.028*h*uWind; p.x+=w; p.z+=w*.6; }
}`;
const FRAG_HEAD = `
varying vec4 vM; varying vec3 vOP; varying vec3 vON; varying vec4 vB; varying vec3 vWP; varying vec3 vWN2; varying float vSeed;
uniform float uNight; uniform float uTime; uniform float uSnow; uniform float uH; uniform float uBld;
${FOG_GLSL}${HASH_GLSL}
float dSeam=1.; float dRough, dMetal, dBump; vec3 dEmis;
float bx(float x,float a,float b,float p){ return smoothstep(a-p,a+p,x)*smoothstep(b+p,b-p,x); } // soft box, p = pixel size: no jagged edges at any zoom
float ln_(vec2 f,vec2 w,vec2 p){ vec2 q=min(f,1.-f), k=w+p*1.3; vec2 e=smoothstep(vec2(0.),k,q); vec2 a=w/k; e=mix(vec2(1.),e,a); return e.x*e.y; }
vec2 faceUV(){ vec3 n=abs(vON); return n.y>.6&&n.y>n.x&&n.y>n.z ? vOP.xz : (n.x>n.z ? vOP.zy : vOP.xy); }`;
const FRAG_DETAIL = `
{ vec2 uv=faceUV(); vec3 fo_=fwidth(vOP); vec2 fu_=fwidth(uv); dSeam=max(fu_.x,fu_.y)>2.5*(fo_.x+fo_.y+fo_.z)+1e-5?0.:1.; int m=int(vM.x+.5); vec3 c=diffuseColor.rgb; dRough=.85; dMetal=0.; dBump=0.; dEmis=vec3(0.);
  c=mix(c, vB.rgb*(.55+.6*dot(c,vec3(.34))), vM.y);
  float ns=vn(uv*7.)*.5+vn(uv*19.)*.5; vec2 pp=min(fu_*dSeam,vec2(.12)); float near=smoothstep(26.,9.,length(vWP-cameraPosition)); float side=1.-smoothstep(.55,.75,abs(vON.y));
  if(m==1){ vec2 b=uv*vec2(3.1,6.2); float r=floor(b.y); b.x+=mod(r,2.)*.5; vec2 f=fract(b); float id=h21(floor(b)); float e=ln_(f,vec2(.1,.16),pp*vec2(3.1,6.2)); c*=mix(.52,.82+id*.36,e)*(.85+ns*.3); c*=mix(1.,.86+.28*vn(uv*46.),near); c=mix(c,c*vec3(1.12,1.02,.88),step(.8,id)); dBump=e+near*.25*vn(uv*38.); c=mix(c,c*vec3(.75,.85,.65),smoothstep(.7,0.,vOP.y)*.35*ns); }
  else if(m==2){ float w=abs(vON.x)>abs(vON.z)?uv.x:uv.x; float b=uv.y*5.; float r=floor(b); float f=fract(b); float pf=min(pp.y*5.,.4); float e=mix(1.,smoothstep(0.,.12+pf,f),.12/(.12+pf)); c*=mix(.5,.8+h21(vec2(r,3.))*.35,e); float kn=vn(vec2(w*2.3+r*13.,r*5.)); c*=1.-.35*near*smoothstep(.06,.0,abs(kn-.72)); c*=mix(1.,.88+.24*vn(vec2(w*9.,uv.y*120.)),near); c*=.86+.28*vn(vec2(w*3.+r*7.,uv.y*40.)); dBump=e; }
  else if(m==3){ vec2 b=vec2((abs(vON.x)>.3?vOP.z:vOP.x)*5.,vOP.y*7.+0.); float r=floor(b.y); b.x+=mod(r,2.)*.5; vec2 f=fract(b); float id=h21(floor(b)); float e=smoothstep(.0,.35,f.y)*smoothstep(0.,.1,f.x)*smoothstep(1.,.9,f.x); c*=mix(.5,.85+id*.35,e); dBump=f.y*.8; dRough=.75; }
  else if(m==9){ float s=vn(vec2((abs(vON.x)>.3?vOP.z:vOP.x)*26.,vOP.y*5.)); float r=fract(vOP.y*3.2); c*=(.62+s*.55)*(.72+.35*r); dBump=s; }
  else if(m==4){ vec2 b=uv*2.6; vec2 f=fract(b); float e=ln_(f,vec2(.03),pp*2.6); c*=mix(.76,.93+h21(floor(b))*.12,e); vec2 q=abs(f-.5); float rv=smoothstep(.04,.02,length(q-.43))*near; c*=1.+rv*.22; float sc=smoothstep(.72,.9,vn(uv*vec2(60.,7.)+h21(floor(b))*30.))*near; c*=1.-sc*.16; c*=.86+.24*ns; dMetal=.55; dRough=.42+.25*ns; dBump=e*.7+rv*.5; }
  else if(m==7){ vec2 f=fract(uv*.9); float e=ln_(f,vec2(.022),pp*.9); c*=mix(.72,1.,e)*(.84+ns*.3); c*=mix(1.,.88+.22*vn(uv*55.),near); float ck=abs(vn(uv*3.1+vSeed*9.)-.5); c*=1.-.3*near*smoothstep(.012,.0,ck)*step(.45,vn(uv*1.3+5.)); c*=1.-.2*smoothstep(.5,.0,fract(vOP.y*.5))*vn(vec2(uv.x*9.,1.)); dBump=e; dRough=.9; }
  else if(m==5){ vec2 b=uv*vec2(2.4,2.1); vec2 f=fract(b), pw=min(pp*vec2(2.4,2.1),vec2(.25)); float w=bx(f.x,.22,.78,pw.x)*bx(f.y,.26,.8,pw.y)*side; float fr=bx(f.x,.17,.83,pw.x)*bx(f.y,.2,.85,pw.y)*side; float id=h21(floor(b)+floor(vSeed*91.)), id2=h21(floor(b)+17.); c*=.86+.2*ns; c*=mix(1.,.9+.2*vn(uv*40.),near);
    c*=1.-.24*side*bx(f.y,.0,.045,pw.y); c*=1.-.2*side*bx(f.x,.24,.76,.05)*smoothstep(.2,.0,f.y)*vn(vec2(uv.x*24.,floor(b.y))); // floor line, rain streaks under sills
    c=mix(c,min(c*1.28,vec3(.92)),fr*(1.-w)); c*=1.+.25*side*bx(f.x,.14,.86,pw.x)*bx(f.y,.17,.21,pw.y);
    vec3 gl=mix(vec3(.04,.075,.11),vec3(.22,.35,.46),f.y); float sky=vn(vWP.xz*.35+vWP.y*.5+cameraPosition.xz*.05); gl=mix(gl,vec3(.5,.66,.78),.45*smoothstep(.45,.8,sky)); float cu=step(.55,id2)*max(smoothstep(.8-.42*id,.8-.42*id+.02,f.y),smoothstep(.36,.34,f.x)*step(.8,id2)); gl=mix(gl,mix(vec3(.62,.56,.46),vec3(.5,.55,.6),id),cu*.75); gl*=1.-.45*smoothstep(.7,.8,f.y); float mu=max(bx(f.x,.49,.51,pw.x),bx(f.y,.55,.57,pw.y)*step(.4,id2)); gl=mix(gl,c,mu*.8); c=mix(c,gl,w); dRough=mix(.85,.12+cu*.5,w); dMetal=w*.4*(1.-cu); dEmis=w*step(.38,id)*mix(vec3(1.,.62,.25),vec3(.75,.88,1.),step(.8,id))*uNight*1.5; dBump=1.-w; }
  else if(m==6){ float fl=.85+.15*sin(uTime*3.+vSeed*30.+vOP.y*2.); vec3 g=mix(diffuseColor.rgb,vB.rgb,vM.y); dEmis=g*vM.w*fl; c=g*.4; dRough=.4; }
  else if(m==8){ dRough=.08; dMetal=.65; c*=.8; dEmis=diffuseColor.rgb*uNight*(diffuseColor.r>diffuseColor.b*2.?1.5:.35); }
  else if(m==10){ float r=.5+.5*sin(vOP.x*13.); c*=.5+.6*r*(.7+ns*.5); dBump=r; }
  else if(m==11){ float fo=vn(vec2(uv.x*15.,uv.y*4.5)); float wv=.5+.25*sin(uv.x*760.)+.25*sin(uv.y*760.); wv=mix(wv,.5,smoothstep(.8,2.4,760.*max(fwidth(uv.x),fwidth(uv.y)))); c*=.72+.24*ns+.26*fo; c*=mix(1.,.93+.13*wv,smoothstep(9.,3.,length(vWP-cameraPosition))); dBump=fo*.8; dRough=.95; }
  else if(m==12){ float s=vn(uv*9.+vSeed*20.)*.55+vn(vOP.xz*21.+vOP.y*13.)*.45; if(vM.z>12.5&&vM.z<13.5&&uH>1.){ vec3 V=normalize(cameraPosition-vWP); if(abs(dot(V,normalize(vWN2)))<.34&&vn(vOP.xy*13.+vOP.z*11.)<.52) discard; } c*=.55+s*.85; c=mix(c,c*vec3(1.25,1.12,.6),fract(vSeed*7.)*.35); c*=.62+.5*smoothstep(0.,1.,vOP.y/max(uH,1.)); dBump=s;  if(vM.z>12.5&&vM.z<13.5&&vB.r+vB.g+vB.b<2.95) c=vB.rgb*dot(c,vec3(.34))*2.6; }
  else if(m==13){ float t=fract(vSeed*7.3); vec3 a=t<.3?vec3(.80,.52,.37):t<.55?vec3(.70,.42,.27):t<.75?vec3(.48,.27,.16):t<.9?vec3(.27,.145,.085):vec3(.86,.60,.46); c=a*(c/vec3(.69,.35,.19)*.25+.75); c*=.94+.1*ns; c.r*=1.+.12*smoothstep(.02,.0,abs(vOP.y-.872)); dRough=.62; }
  else if(m==14){ float t=fract(vSeed*13.7); vec3 a=t<.3?vec3(.035,.025,.02):t<.6?vec3(.11,.055,.025):t<.8?vec3(.30,.17,.06):t<.92?vec3(.33,.10,.03):vec3(.42,.41,.40); c=a*(.65+.7*vn(vec2(uv.x*70.,uv.y*9.))); dRough=.55; }
  else if(m==15){ vec2 b=uv*46.; b.x+=mod(floor(b.y),2.)*.5; vec2 f=fract(b)-.5; float r=length(f); float e=smoothstep(.5,.36,r)*smoothstep(.12,.26,r); e=mix(e,.5,smoothstep(.12,.45,46.*max(fwidth(uv.x),fwidth(uv.y)))); c*=.35+.85*e; dMetal=.7*e; dRough=.38; dBump=e*.5; }
  else if(m==16){ c*=.72+.3*ns+.2*vn(uv*52.); dRough=.55; dBump=ns*.4; }
  else if(m==17){ float q=vn(uv*11.+vSeed*9.), w=vn(uv*17.+31.); vec3 b=c; c=mix(b,b*.45,step(.56,q)); c=mix(c,b*vec3(1.35,1.15,.8),step(.62,w)); c*=.88+.2*vn(uv*90.); dRough=.95; }
  else if(m==18){ c*=.80+.22*ns+.12*vn(vec2(uv.x*60.,uv.y*14.)); c*=.72+.34*smoothstep(-.4,.8,vON.y); dRough=.5; }
  else c*=.93+.12*ns;
  if(vM.x<5.5||vM.x>6.5){ dEmis+=diffuseColor.rgb*vM.w*(m==0?1.:0.); }
  float sn=uSnow*smoothstep(.35,.75,vON.y)*(m==6||m==8?0.:1.); c=mix(c,vec3(.9,.94,1.),sn*.85);
  if(uBld>.5){ dEmis+=c*vec3(1.,.5,.17)*uNight*.5*exp(-max(vOP.y,0.)*1.1); c*=.72+.28*smoothstep(-.1,.8,vOP.y); float pr=vB.w; if(pr<1.){ float yy=vOP.y+.08*vn(vOP.xz*6.); if(yy>pr*uH+.12) discard; float ed=smoothstep(.22,0.,pr*uH+.12-yy); dEmis+=ed*mix(vec3(1.,.55,.15),vB.rgb,.4)*.9; } }
  else if(vB.w<-.5){ float ash=vn(vOP.xz*7.+vOP.y*5.); c=c*.1+vec3(.05,.045,.04)*(.5+ash); dEmis*=0.; dEmis+=vec3(1.6,.4,.06)*smoothstep(.62,.8,ash)*(-vB.w-1.); dRough=.95; dMetal=.2; } // burnt-out wreck, embers fade
  else { dEmis+=vec3(1.,.25,.1)*fract(max(0.,vB.w))*.55; }
  diffuseColor.rgb=c;
}`;

export function uberMaterial(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: opts.side ?? THREE.FrontSide }); const own = { uH: { value: opts.h || 1 }, uBld: { value: opts.bld ? 1 : 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <beginnormal_vertex>', `vec3 aP=position; vec3 objectNormal=normal; animate(aP,objectNormal); vOP=position; vON=normal; vM=aM;
        #ifdef USE_INSTANCING
        vB=iB;
        #else
        vB=vec4(.2,.5,1.,1.);
        #endif`)
      .replace('#include <begin_vertex>', 'vec3 transformed=aP;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        { vec4 w=vec4(transformed,1.);
        #ifdef USE_INSTANCING
        w=instanceMatrix*w;
        #endif
        vWP=(modelMatrix*w).xyz; vWN2=inverseTransformDirection(transformedNormal,viewMatrix); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_DETAIL)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=dRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=dMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 dx=dFdx(-vViewPosition), dy=dFdy(-vViewPosition); float hx=dFdx(dBump)*dSeam, hy=dFdy(dBump)*dSeam; float hl=max(abs(hx),abs(hy)); float hk=min(1.,.22/max(hl,1e-4))*smoothstep(60.,18.,length(vViewPosition)); hx*=hk; hy*=hk; vec3 r1=cross(dy,normal), r2=cross(normal,dx); float det=dot(dx,r1); vec3 gr=sign(det)*(hx*r1+hy*r2)*.035; normal=normalize(abs(det)*normal-gr+normal*1e-6); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=dEmis;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb=applyFow(gl_FragColor.rgb*cloudSh(vWP), fogVis(vWP));');
  };
  m.customProgramCacheKey = () => 'uber'; return m;
}
export function uberDepth(opts = {}) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); const own = { uH: { value: opts.h || 1 }, uBld: { value: opts.bld ? 1 : 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <begin_vertex>', `vec3 aP=position; vec3 aN=normal; animate(aP,aN); vec3 transformed=aP; vOP=position; vON=normal; vM=aM; vWP=position;
      #ifdef USE_INSTANCING
      vB=iB;
      #else
      vB=vec4(1.);
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vOP; varying vec4 vB; uniform float uH; uniform float uBld;').replace('#include <clipping_planes_fragment>', 'if(uBld>.5&&vB.w<1.&&vOP.y>vB.w*uH+.12) discard;');
  };
  m.customProgramCacheKey = () => 'uberD'; return m;
}

// Growable instanced mesh: call begin(), push(...) per instance, end().
export class Batch {
  constructor(scene, geo, opts = {}) {
    this.scene = scene; this.opts = opts; this.h = opts.h || geo.userData.h || 1; this.mat = opts.material || uberMaterial({ ...opts, h: this.h }); this.dep = uberDepth({ ...opts, h: this.h }); this.geo = geo; this.cap = 0; this.n = 0; this.grow(opts.cap || 16);
  }
  grow(cap) {
    const old = this.mesh, g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color', 'aM', 'aPv']) g.setAttribute(k, this.geo.attributes[k]);
    const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', a); g.setAttribute('iB', b);
    const m = new THREE.InstancedMesh(g, this.mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = this.dep; m.castShadow = this.opts.shadow !== false; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
    if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); a.array.set(this.a.array); b.array.set(this.b.array); this.scene.remove(old); old.geometry.dispose(); old.dispose(); }
    this.scene.add(m); this.mesh = m; this.a = a; this.b = b; this.mx = m.instanceMatrix.array; this.cap = cap;
  }
  begin() { this.n = 0; }
  // yaw rotation + optional pitch/roll; a = [phase, move, attack, turret], rgb + w (hit flash for units, progress for buildings)
  push(x, y, z, yaw, s, a0, a1, a2, a3, r, g, b, w, pitch = 0, roll = 0, sy = s) {
    if (this.n >= this.cap) this.grow(this.cap * 2); const i = this.n++, k = i * 16, e = this.mx, c = Math.cos(yaw), q = Math.sin(yaw);
    if (pitch || roll) { _q.setFromEuler(_e.set(pitch, yaw, roll, 'YXZ')); _m.compose(_p.set(x, y, z), _q, _s.set(s, sy, s)); _m.toArray(e, k); }
    else { e[k] = c * s; e[k + 1] = 0; e[k + 2] = -q * s; e[k + 3] = 0; e[k + 4] = 0; e[k + 5] = sy; e[k + 6] = 0; e[k + 7] = 0; e[k + 8] = q * s; e[k + 9] = 0; e[k + 10] = c * s; e[k + 11] = 0; e[k + 12] = x; e[k + 13] = y; e[k + 14] = z; e[k + 15] = 1; }
    const j = i * 4, A1 = this.a.array, B1 = this.b.array; A1[j] = a0; A1[j + 1] = a1; A1[j + 2] = a2; A1[j + 3] = a3; B1[j] = r; B1[j + 1] = g; B1[j + 2] = b; B1[j + 3] = w;
  }
  end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) for (const t of [m.instanceMatrix, this.a, this.b]) { t.clearUpdateRanges(); t.addUpdateRange(0, this.n * t.itemSize); t.needsUpdate = true; } }
}
