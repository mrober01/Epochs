// The big toys of Smash! and God Mode: a giant dinosaur and a tornado. Drawing only; the rules are in combat.js (updateStrikes).
import * as THREE from 'three';
import { Kit, M, A, U, HASH_GLSL } from './kit.js';

export function dinoModel() { // faces +Z, feet at y = 0, about 3.3 tall before scaling. a.x = step, a.y = walking, a.z = mouth
  const k = new Kit(), G = '#5f7d3a', D = '#41592a', B = '#c9bd8a', sk = { c: G, m: M.leather, n: 12 }, dk = { c: D, m: M.leather, n: 9 };
  k.tube([[0, 1.05, -3.5, .02], [0, 1.2, -2.9, .09, .1], [0, 1.45, -2.2, .18, .2], [0, 1.72, -1.5, .3, .34], [0, 1.9, -.85, .46, .52], [0, 1.95, -.2, .58, .66], [0, 2.02, .4, .56, .62], [0, 2.2, .9, .42, .46], [0, 2.5, 1.25, .3, .33], [0, 2.76, 1.45, .27, .28]], sk);
  k.tube([[0, 1.5, -1.3, .2, .22], [0, 1.52, -.5, .42, .36], [0, 1.6, .3, .44, .38], [0, 1.95, .95, .3, .26], [0, 2.3, 1.3, .2, .16]], { c: B, m: M.leather, n: 10 }); // belly
  for (let i = 0; i < 15; i++) { const t = i / 14, z = -3 + t * 4.3, y = t < .62 ? 1.3 + t * 1.98 : 2.53 + (t - .62) * 1.35, s = .09 + Math.sin(t * 3.14) * .24; k.add(new THREE.ConeGeometry(1, 1, 4), 0, y + s * .5, z, .05, s * 1.3, s * .7, { c: '#c4562c', rx: -.25 }); } // back plates
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const z = -1.9 + i * .19, w = .5 - Math.abs(i - 8) * .028; k.ico(s * w, 2.12 + (i % 3) * .1, z, .1, { ...dk, d: 1, sx: .4, sy: 1.5 }); } // stripes
  k.tube([[0, 2.6, 1.3, .2, .12], [0, 2.56, 1.75, .21, .09], [0, 2.52, 2.2, .15, .06], [0, 2.52, 2.4, .06, .04]], { c: B, m: M.leather, n: 9 }); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.cone(s * (.19 - i * .012), 2.6, 1.6 + i * .11, .022, .1, { c: '#fff8e6', n: 5 }); // jaw
  k.box(0, 2.6, 1.62, .22, .03, .6, { c: '#b5403a' });
  k.part(A.treb, [0, 2.72, 1.3], q => { q.tube([[0, 2.84, 1.2, .24, .24], [0, 2.9, 1.5, .3, .27], [0, 2.84, 1.85, .25, .21], [0, 2.78, 2.25, .2, .16], [0, 2.74, 2.48, .1, .08]], sk); for (const s of [-1, 1]) { q.ico(s * .22, 3.06, 1.56, .11, { ...dk, d: 1, sz: 1.5, sy: .7 }); q.sph(s * .255, 2.96, 1.62, .065, { c: '#ffd23a', m: M.glow, glow: 1.4, n: 8 }); q.sph(s * .3, 2.96, 1.64, .028, { c: '#120d08', n: 6 }); q.sph(s * .08, 2.88, 2.42, .025, { c: '#1a140c', n: 5 }); for (let i = 0; i < 8; i++) q.cone(s * (.23 - i * .012), 2.55, 1.62 + i * .11, .024, .13, { c: '#fff8e6', n: 5, rx: 3.14 }); } });
  for (const s of [-1, 1]) { // little arms, big legs
    k.tube([[s * .42, 2.1, .85, .1], [s * .52, 1.85, 1.05, .08], [s * .48, 1.78, 1.32, .06]], sk); for (const d of [-.05, .05]) k.cone(s * .48 + d, 1.7, 1.36, .022, .12, { c: '#efe6cf', n: 5, rx: 1.9 });
    const T = s > 0 ? A.thighA : A.thighB, S = s > 0 ? A.shinA : A.shinB, pv = [1.75, .95, -.2]; k.part(T, pv, q => q.tube([[s * .42, 2.0, -.25, .3, .4], [s * .55, 1.6, -.1, .32, .42], [s * .56, 1.15, .1, .22, .26], [s * .55, .92, .08, .17, .18]], sk));
    k.part(S, pv, q => { q.tube([[s * .55, 1, .1, .17, .18], [s * .55, .62, -.22, .12, .14], [s * .55, .22, -.18, .11, .12], [s * .55, .08, -.02, .13, .1]], sk); q.box(s * .55, 0, .1, .36, .14, .52, { c: G, m: M.leather }); for (const d of [-.13, 0, .13]) q.cone(s * .55 + d, -.02, .4, .05, .22, { c: '#efe6cf', n: 6, rx: 1.45 }); });
  } return k;
}

export function funnel() { // see-through swirling funnel with a bent stem; the uber shader is not used
  const P = []; for (let i = 0; i <= 26; i++) { const t = i / 26; P.push(new THREE.Vector2(.28 + Math.pow(t, 1.7) * 3.1 + Math.sin(t * 21) * .06, t * 11)); }
  const mk = (s, a, b) => { const m = new THREE.Mesh(new THREE.LatheGeometry(P, 30), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uA: { value: 1 }, uK: { value: new THREE.Vector3(s, a, b) } },
    vertexShader: `varying vec3 vP; varying float vF; uniform float uTime; uniform vec3 uK; void main(){ vec3 p=position; vP=p; p.xz*=uK.x; float b=p.y*p.y*.012; p.x+=sin(uTime*1.7+p.y*.45)*b*1.3; p.z+=cos(uTime*1.3+p.y*.4)*b; vec4 w=modelMatrix*vec4(p,1.); vec3 n=normalize(mat3(modelMatrix)*normal); vF=abs(dot(n,normalize(cameraPosition-w.xyz))); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vP; varying float vF; uniform float uA,uTime,uNight; uniform vec3 uK; ${HASH_GLSL} void main(){ float a=atan(vP.z,vP.x), q=a/6.2832; float r=uTime*uK.y; float n=vn(vec2(sin(a+r+vP.y*.55)*2.5,vP.y*1.1-uTime*2.))*.55+vn(vec2(cos(a*2.+r*1.4+vP.y*.8)*3.,vP.y*2.2))*.45; float s=smoothstep(.3,.72,n); vec3 c=mix(vec3(.2,.18,.16),vec3(.72,.67,.6),s)*(1.-uNight*.72); float al=(.3+.6*s)*smoothstep(.02,.5,vF)*smoothstep(11.,8.,vP.y)*uK.z*uA; gl_FragColor=vec4(c,al);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = 6; return m; };
  const g = new THREE.Group(); g.add(mk(.62, 5.5, .95), mk(1, 3.4, .75)); return g;
}
