// Terrain mesh + splat shader, animated water, fog-of-war texture.
import * as THREE from 'three';
import { U, FOG_GLSL, HASH_GLSL } from './kit.js';

export const BIOME = {
  temperate: { g1: '#5c8a34', g2: '#87a546', dirt: '#8a6a42', sand: '#d8c48c', rock: '#7e7a70', deep: '#0c4a6e', shal: '#37a3a5', trees: ['oak', 'oak2', 'pine'], sky: ['#3f86d8', '#cfe4f2'], snow: 0, tuft: '#7fae3e', flower: ['#ffffff', '#f2d24a', '#b77be8', '#e8596a'] },
  autumn: { g1: '#8a8038', g2: '#b0924a', dirt: '#7d5a38', sand: '#cdb684', rock: '#7c756a', deep: '#143f5c', shal: '#4a9496', trees: ['oak', 'oak2', 'pine'], sky: ['#5b87c4', '#f0dcc4'], snow: 0, tuft: '#c09a3c', flower: ['#ffffff', '#e8a34a'], leaf: ['#d9772a', '#c4452a', '#e0a62e'] },
  desert: { g1: '#d3a95f', g2: '#e2c07c', dirt: '#b98a50', sand: '#ecd8a2', rock: '#a8764a', deep: '#0c5a70', shal: '#4cc0b4', trees: ['palm', 'cactus', 'palm'], sky: ['#4a90d9', '#f4e3c4'], snow: 0, tuft: '#b9a452' },
  arctic: { g1: '#dfe8f0', g2: '#f4f8fc', dirt: '#a9b0b6', sand: '#cfd8de', rock: '#7d858f', deep: '#0e3b58', shal: '#6fb4c9', trees: ['pine', 'pine', 'deadtree'], sky: ['#6fa3d6', '#e8f1f8'], snow: 1, tuft: '#b8c6cc' },
  mars: { g1: '#a84e2c', g2: '#c66a3e', dirt: '#8a3c22', sand: '#d98e5c', rock: '#6e3522', deep: '#3a1420', shal: '#a8543a', trees: ['crystal', 'crystal', 'rock'], sky: ['#b0623e', '#f0c49c'], snow: 0, tuft: '#7a3420' },
};
const v3 = c => { const k = new THREE.Color(c); return new THREE.Vector3(k.r, k.g, k.b); };

export class Terrain {
  constructor(scene, sim, q) {
    const N = this.N = sim.N, S = N + 1; this.sim = sim; const B = this.B = BIOME[sim.cfg.biome] || BIOME.temperate; this.group = new THREE.Group(); scene.add(this.group);
    // ground
    const g = new THREE.BufferGeometry(), pos = new Float32Array(S * S * 3), idx = new Uint32Array(N * N * 6); for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) { const i = (z * S + x) * 3; pos[i] = x; pos[i + 1] = sim.h[z * S + x]; pos[i + 2] = z; }
    let k = 0; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const a = z * S + x; idx[k++] = a; idx[k++] = a + S; idx[k++] = a + 1; idx[k++] = a + 1; idx[k++] = a + S; idx[k++] = a + S + 1; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
    // fog of war
    this.fogTex = new THREE.DataTexture(new Uint8Array(N * N), N, N, THREE.RedFormat); this.fogTex.minFilter = this.fogTex.magFilter = THREE.LinearFilter; this.fogTex.needsUpdate = true; this.fogCur = new Float32Array(N * N); U.uFog.value = this.fogTex; U.uMap.value = N;
    // ground-use texture: r = trampled/base dirt, g = scorch
    this.useTex = new THREE.DataTexture(new Uint8Array(N * N * 16), N * 2, N * 2, THREE.RGBAFormat); this.useTex.minFilter = this.useTex.magFilter = THREE.LinearFilter; this.useTex.needsUpdate = true;
    const m = this.mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); this.u = { uG1: { value: v3(B.g1) }, uG2: { value: v3(B.g2) }, uDirt: { value: v3(B.dirt) }, uSand: { value: v3(B.sand) }, uRock: { value: v3(B.rock) }, uUse: { value: this.useTex }, uGrid: { value: 0 }, uSnowG: { value: B.snow } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=position; vWN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; uniform vec3 uG1,uG2,uDirt,uSand,uRock; uniform sampler2D uUse; uniform float uGrid,uTime,uNight,uSnow,uSnowG; ${FOG_GLSL}${HASH_GLSL} float tB,tR,tL; float bx_(float x,float a,float b){ return smoothstep(a-.03,a,x)*smoothstep(b+.03,b,x); }`)
        .replace('#include <color_fragment>', `
        { vec2 p=vWP.xz; mat2 r1_=mat2(.8,.6,-.6,.8), r2_=mat2(.28,.96,-.96,.28); vec2 pa=r1_*p, pb=r2_*p; float n1=vn(p*.13)*.6+vn(pa*.41)*.4, n2=vn(pb*1.7), n3=vn(pa*5.3)*.6+vn(pb*8.1)*.4, n4=vn(pa*15.+n3*2.)*.5+vn(pb*23.)*.5; float sl=1.-normalize(vWN).y; vec4 us=texture2D(uUse,p/uMap);
          vec3 gr=mix(uG1,uG2,smoothstep(.25,.8,n1+.25*(n2-.5))); gr*=.7+.34*n3+.24*n4; float bl=smoothstep(.62,.8,vn(p*.9+7.))*.35; gr=mix(gr,uG2*1.1,bl);
          float nd=smoothstep(18.,4.,length(vWP-cameraPosition)); if(nd>0.){ float g5=vn(vec2(pa.x*64.,pa.y*20.)+n3*6.)*.5+vn(vec2(pb.x*24.,pb.y*78.)+n2*5.)*.5; gr*=mix(1.,.5+g5,nd); gr=mix(gr,uG2*1.15,nd*smoothstep(.68,.85,g5)*.4); n4=mix(n4,g5,nd*.7); }
          vec3 di=uDirt*(.62+.4*n3+.3*n4); float peb=smoothstep(.72,.8,vn(p*9.)); di=mix(di,uRock*1.1,peb*.5);
          vec3 sa=uSand*(.8+.16*n3+.12*n4); sa*=.94+.08*sin(p.x*5.+n2*7.+p.y*2.);
          float st=vWP.y*3.2+n2*1.3; vec3 ro=uRock*(.5+.35*n3+.35*n4)*(.8+.3*smoothstep(.2,.8,fract(st)));
          float wD=smoothstep(.55,.8,n1*.55+n2*.45)*.55; wD=max(wD,us.r*smoothstep(.1,.6,us.r+n3*.35)); vec3 c=mix(gr,di,clamp(wD,0.,1.));
          float wS=smoothstep(.62,.3,vWP.y+(n2-.5)*.25); c=mix(c,sa,wS); float wR=smoothstep(.16,.32,sl+(n3-.5)*.1); c=mix(c,ro,wR);
          c=mix(c,vec3(.9,.94,1.)*(.86+.18*n3),max(smoothstep(4.6,5.6,vWP.y+n2)*(1.-wR*.6),uSnow*(1.-wR)*(1.-wS)*smoothstep(.2,.6,n2+uSnow*.5)*.85));
          { float rd=smoothstep(.3,.5,us.b+(n3-.5)*.16), era=us.a/max(us.b,.01); if(rd>.0){ vec2 cb=p*vec2(5.2,5.2); cb.x+=mod(floor(cb.y),2.)*.5; vec2 cf=fract(cb)-.5; float ci=h21(floor(cb)); float ce=smoothstep(.52,.3,length(cf*vec2(.95,1.05))); ce=mix(.75,ce,smoothstep(48.,16.,length(vWP-cameraPosition)));
            vec3 track=uDirt*(.72+.35*n3+.2*n4), cobble=vec3(.36,.34,.31)*(.55+.4*ci)*mix(.5,1.25,ce), tar=vec3(.085,.088,.095)*(.8+.35*n4+.15*n3)+smoothstep(.985,1.,vn(p*31.))*.04; vec3 rc=era<.3?track:era<.6?cobble:tar; rc=mix(rc,vec3(.34,.34,.33),step(.6,era)*bx_(us.b,.42,.5)); c=mix(c,rc,rd*(era<.3?.75:.96)*(1.-wS)); n4=mix(n4,ce,rd*step(.3,era)*step(era,.6)); } }
          c=mix(c,vec3(.035,.03,.028)*(1.+n3),us.g*.92*smoothstep(.0,.5,us.g+n2*.3)); c*=mix(1.,.45,smoothstep(.1,-1.6,vWP.y)); float wet=smoothstep(.32,.06,vWP.y); c*=1.-.35*wet; tR=1.-.55*wet;
          tB=n3*.5+n4*.6*(1.-wS*.5)+peb*wD*.7; if(uGrid>.5){ vec2 f=abs(fract(p-.5)-.5); float l=smoothstep(.03,.0,min(f.x,f.y)); c=mix(c,vec3(1.),l*.16); }
          tL=us.r*us.r*(1.-.35*us.b)*(.9+.1*vn(p*.7+uTime*1.3)); diffuseColor.rgb=c; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=tR;')
        .replace('#include <normal_fragment_maps>', `{ vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); float hx=dFdx(tB),hy=dFdy(tB); vec3 r1=cross(dy,normal),r2=cross(normal,dx); float det=dot(dx,r1); vec3 gg=sign(det)*(hx*r1+hy*r2)*.03*smoothstep(70.,12.,length(vViewPosition)); normal=normalize(abs(det)*normal-gg+normal*1e-6); }`)
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb+=(diffuseColor.rgb+.02)*vec3(1.,.52,.18)*tL*uNight*1.5;\n gl_FragColor.rgb=applyFow(gl_FragColor.rgb*cloudSh(vWP),fogVis(vWP));');
    };
    const me = this.mesh = new THREE.Mesh(g, m); me.receiveShadow = true; me.castShadow = false; this.group.add(me);
    // water, with depth sampled from a height texture so shores get foam
    const hd = new Float32Array(S * S); hd.set(sim.h); this.hTex = new THREE.DataTexture(hd, S, S, THREE.RedFormat, THREE.FloatType); this.hTex.minFilter = this.hTex.magFilter = THREE.NearestFilter; this.hTex.needsUpdate = true;
    this.wu = { uHt: { value: this.hTex }, uDeep: { value: v3(B.deep) }, uShal: { value: v3(B.shal) }, uSunD: { value: new THREE.Vector3(.5, .7, .3) }, uSunC: { value: new THREE.Color('#fff') }, uSkyC: { value: v3(B.sky[1]) }, uZen: { value: v3(B.sky[0]) }, uLight: { value: 1 }, uFogC: { value: new THREE.Color('#9cc') }, uFogR: { value: new THREE.Vector2(60, 220) } };
    const wm = new THREE.ShaderMaterial({ transparent: true, uniforms: { ...U, ...this.wu }, vertexShader: 'varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
      fragmentShader: `varying vec3 vW; uniform sampler2D uHt; uniform vec3 uDeep,uShal,uSunD,uSunC,uSkyC,uZen,uFogC; uniform vec2 uFogR; uniform float uTime,uLight; ${FOG_GLSL}${HASH_GLSL}
        float hAt(vec2 p){ float S=uMap+1.; vec2 q=clamp(p,vec2(0.),vec2(uMap)); vec2 i=floor(q),f=q-i;
#define T(a,b) texture2D(uHt,(i+vec2(a,b)+.5)/S).r
          return mix(mix(T(0.,0.),T(1.,0.),f.x),mix(T(0.,1.),T(1.,1.),f.x),f.y); }
        vec3 wn(vec2 p){ float t=uTime; vec2 d=vec2(0.); for(int i=0;i<4;i++){ float fi=float(i); vec2 k=vec2(cos(fi*1.9+.4),sin(fi*1.9+.4)); float w=1.3+fi*1.15; float ph=dot(p,k)*w+t*(1.+fi*.35)+vn(p*.5+fi)*3.; d+=k*cos(ph)*.055; } d+=(vec2(vn(p*3.+t*.6),vn(p*3.+9.-t*.5))-.5)*.16; return normalize(vec3(-d.x,1.,-d.y)); }
        void main(){ vec2 p=vW.xz; bool inn=p.x>=0.&&p.y>=0.&&p.x<=uMap&&p.y<=uMap; float dep=inn?-hAt(p):2.6; vec2 eg=min(p,uMap-p); float ew=smoothstep(3.5,0.,min(eg.x,eg.y)); if(inn) dep=mix(dep,max(dep,2.6),ew); if(dep<-.12) discard; vec3 n=wn(p); vec3 V=normalize(cameraPosition-vW); float fr=.03+.97*pow(1.-max(dot(n,V),0.),5.);
          vec3 R=reflect(-V,n); vec3 sky=mix(uSkyC,uZen,clamp(R.y*1.2,0.,1.)); float cl=smoothstep(.45,.75,vn(p*.06+R.xz*2.+uTime*.02)); sky=mix(sky,vec3(1.),cl*.25);
          vec3 c=mix(uShal,uDeep,smoothstep(0.,1.7,dep)); c*=.82+.42*vn(p*.045+uTime*.008)*vn(p*.11-uTime*.01+3.)*1.7; { float sw=vn(p*.9+vec2(uTime*.35,uTime*.12))*vn(p*2.7-uTime*.2); c+=vec3(.75,.85,.9)*smoothstep(.42,.95,sw)*(.4+.6*vn(p*9.+uTime*.5))*smoothstep(1.2,2.4,dep)*.22; } float ca=pow(vn(p*2.4+n.xz*4.+uTime*.3),3.)*smoothstep(1.2,.1,dep); c+=ca*.35; c=mix(c,sky,clamp(fr+.08,0.,1.)); c*=uLight;
          float sp=pow(max(dot(R,uSunD),0.),260.)*2.6+pow(max(dot(R,uSunD),0.),40.)*.14; c+=uSunC*sp;
          float fo=smoothstep(.34,.0,dep+(vn(p*3.+uTime*.25)-.5)*.3); float ln=smoothstep(.75,1.,sin(dep*17.-uTime*1.7+vn(p*1.5)*5.))*smoothstep(.75,.1,dep); c=mix(c,vec3(.95,.98,1.)*uLight,clamp(fo*.75+ln*.45,0.,.9));
          float a=mix(.45,1.,smoothstep(0.,1.6,dep)); a=max(a,fo*.8); a*=smoothstep(-.12,.02,dep); c*=mix(1.,cloudSh(vW),.8); if(inn) c=applyFow(c,fogVis(vW)); else c=applyFow(c,mix(1.,.25,uFogOn)); float d=distance(vW,cameraPosition); c=mix(c,uFogC,smoothstep(uFogR.x,uFogR.y,d)); gl_FragColor=vec4(c,a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const w = this.water = new THREE.Mesh(new THREE.PlaneGeometry(N * 9, N * 9).rotateX(-Math.PI / 2), wm); w.position.set(N / 2, 0, N / 2); w.renderOrder = 1; this.group.add(w);
    this.scorches = []; this.bldVer = -1;
  }
  updateFog(sim, dt, off) {
    U.uFogOn.value = off ? 0 : 1; if (off) return; const f = sim.fog, c = this.fogCur, d = this.fogTex.image.data, k = Math.min(1, dt * 5); let ch = false; for (let i = 0; i < f.length; i++) { const t = f[i] === 2 ? 255 : f[i] ? 115 : 0; if (c[i] !== t) { c[i] += (t - c[i]) * k; if (Math.abs(c[i] - t) < 2) c[i] = t; const v = c[i] | 0; if (v !== d[i]) { d[i] = v; ch = true; } } } if (ch) this.fogTex.needsUpdate = true;
  }
  scorch(x, z, r, a = 1) { this.scorches.push([x, z, r, a]); if (this.scorches.length > 160) this.scorches.shift(); this.bldVer = -1; }
  updateUse(sim) { // ground-use map, 2 pixels per tile: r = dirt around buildings, g = scorch, b = road, a = road * era (0 track, .45 cobble, .9 asphalt)
    if (this.bldVer === sim.bldVer) return; this.bldVer = sim.bldVer; const N = this.N * 2, d = this.useTex.image.data; if (sim.stomp && this.base) d.set(this.base); else d.fill(0);
    const st = (x, z, r, ch, a, hard, era) => { x *= 2; z *= 2; r *= 2; for (let j = Math.max(0, z - r | 0); j <= Math.min(N - 1, z + r); j++) for (let i = Math.max(0, x - r | 0); i <= Math.min(N - 1, x + r); i++) { const q = Math.hypot(i + .5 - x, j + .5 - z) / r; if (q < 1) { const k = (j * N + i) * 4 + ch, v = Math.min(255, (hard ? (1 - q) * 330 : (1 - q * q) * 300) * a); if (v > d[k]) { d[k] = v; if (hard) d[k + 1] = v * era; } } } };
    if (sim.stomp && this.base) { for (const s of this.scorches) st(s[0], s[1], s[2], 1, s[3]); this.useTex.needsUpdate = true; return; } /* the streets stay when the city falls */
    for (const b of sim.blds) if (b.type !== 'wall') st(b.x, b.z, b.s * .5 + 1.6, 0, .9); for (const s of this.scorches) st(s[0], s[1], s[2], 1, s[3]);
    this.links = [];
    for (const P of sim.players) { // join each building to the nearest one that already has a road
      const l = P.blds.filter(b => !['wall', 'gate', 'farm', 'oilwell', 'umine'].includes(b.type)).sort((a, b) => (b.type === 'tc') - (a.type === 'tc')), on = l.splice(0, 1), era = P.age < 1 ? 0 : P.age < 3 ? .45 : .9, w = P.age < 1 ? .8 : P.age < 3 ? .95 : 1.15;
      while (l.length) { let bi = 0, bj = null, bd = 1e9; for (let i = 0; i < l.length; i++) for (const o of on) { const q = Math.hypot(l[i].x - o.x, l[i].z - o.z); if (q < bd) { bd = q; bi = i; bj = o; } } const b = l.splice(bi, 1)[0]; on.push(b); if (bd > 24) continue; const L = Math.ceil(bd * 2.5), nx = -(b.z - bj.z) / bd, nz = (b.x - bj.x) / bd; this.links.push([bj.x, bj.z, b.x, b.z, Math.sin(b.id * 1.7) * Math.min(1.1, bd * .09), nx, nz]); for (let i = 0; i <= L; i++) { const t = i / L, o = Math.sin(t * 3.1416) * Math.sin(b.id * 1.7) * Math.min(1.1, bd * .09); st(bj.x + (b.x - bj.x) * t + nx * o, bj.z + (b.z - bj.z) * t + nz * o, w, 2, 1, 1, era); } }
    } if (sim.stomp) this.base = d.slice(); this.useTex.needsUpdate = true;
  }
  dispose() { this.mesh.geometry.dispose(); this.mat.dispose(); this.water.geometry.dispose(); this.water.material.dispose(); for (const t of [this.fogTex, this.useTex, this.hTex]) t.dispose(); }
}
