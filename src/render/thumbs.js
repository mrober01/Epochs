// Icons: renders the real 3D models once into small images and caches them.
import * as THREE from 'three';
import { U, uberMaterial } from './kit.js';
import { UNIT_MODELS } from './models-units.js';
import { PEOPLE } from './people.js';
import { buildingModel, tierOf } from './models-buildings.js';
const cache = {}; let R, S, C, T; const SZ = 112;
export function thumb(kind, id, age = 0, color = '#2f7bff') {
  const m = kind === 'u' ? (id === 'villager' ? (age > 4 ? 'villager_bot' : age > 2 ? 'villager_mid' : id) : id) : id + tierOf(age), key = kind + m + color; if (cache[key]) return cache[key];
  try {
    if (!R) { R = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); R.setSize(SZ, SZ, false); R.toneMapping = THREE.ACESFilmicToneMapping; S = new THREE.Scene(); C = new THREE.PerspectiveCamera(26, 1, .1, 100); const l = new THREE.DirectionalLight('#fff', 3.4); l.position.set(3, 5, 4); const b = new THREE.DirectionalLight('#7fb8ff', 1.6); b.position.set(-4, 2, -3); S.add(l, b, new THREE.HemisphereLight('#dcebff', '#554', 1.5)); T = new THREE.DataTexture(new Uint8Array([255]), 1, 1, THREE.RedFormat); T.needsUpdate = true; }
    const g = kind === 'u' ? (PEOPLE[m] || UNIT_MODELS[m])().build() : buildingModel(id, tierOf(age), true), mat = uberMaterial({ h: 1 }), n = g.attributes.position.count; const im = new THREE.InstancedMesh(g, mat, 1), c = new THREE.Color(color); im.setMatrixAt(0, new THREE.Matrix4()); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(PEOPLE[m] && kind === 'u' ? [.6, .35, 0, .8] : [.6, .5, 0, 0]), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array([c.r, c.g, c.b, kind === "u" ? 8 : 0]), 4)); im.frustumCulled = false; S.add(im);
    const bb = g.boundingBox, y0 = Math.max(bb.min.y, kind === 'b' ? -.05 : -9), cy = (y0 + bb.max.y) / 2, r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z, (bb.max.y - y0) * 1.15) * .62, d = r / Math.tan(.2269) * 1.02, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2; C.position.set(cx + d * .55, cy + d * .42, cz + d * .72); C.lookAt(cx, cy, cz);
    const f = U.uFog.value, o = U.uFogOn.value, ni = U.uNight.value, sn = U.uSnow.value; U.uFog.value = T; U.uFogOn.value = 0; U.uNight.value = .25; U.uSnow.value = 0; R.render(S, C); U.uFog.value = f; U.uFogOn.value = o; U.uNight.value = ni; U.uSnow.value = sn; cache[key] = R.domElement.toDataURL('image/png'); S.remove(im); im.dispose(); g.dispose(); mat.dispose();
  } catch (e) { console.warn('thumb failed', key, e); cache[key] = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; } return cache[key];
}
