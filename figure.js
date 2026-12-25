// 立體火柴人與忍者：每一格把骨頭、關節、武器送進三個共用的實體池（圓柱、球、方塊），影子是同一批東西壓平在地上。
import * as T from './three.js';
import { U, SKY } from './forest.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0), M = new T.Matrix4(), Q = new T.Quaternion(), S = V(), t1 = V(), t2 = V(), t3 = V();
const VERT = sh => `attribute vec4 iC;varying vec3 vW,vN;varying vec4 vC;uniform vec3 uM;void main(){vec4 w=instanceMatrix*vec4(position,1.);vC=iC;vN=normalize(mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));${sh ? 'float y=max(w.y,0.);w.xz-=uM.xz/max(uM.y,.2)*y*.62;w.y=.012+y*.0001;' : ''}vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
// iC.a：0＝黑色剪影加月光邊，1＝白色火柴人，2＝自己發光
const matBody = new T.ShaderMaterial({ uniforms: U, vertexShader: VERT(0), fragmentShader: `${SKY}varying vec3 vW,vN;varying vec4 vC;void main(){vec3 v=normalize(cameraPosition-vW),n=normalize(vN);float nv=max(dot(n,v),0.),f=pow(1.-nv,2.2),l=max(dot(n,uM),0.),u=.5+.5*n.y;vec3 k=vC.rgb*(.55+.45*u)+uGlow*(f*.32+f*l*1.1+l*.12);vec3 h=vC.rgb*(.46+.4*nv+.22*u);vec3 c=vC.a<.5?k:vC.a<1.5?h:vC.rgb;c=vC.a<1.5?fogged(c,vW):c;gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` }), matShade = new T.ShaderMaterial({ uniforms: U, vertexShader: VERT(1), transparent: true, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fragmentShader: `${SKY}varying vec3 vW;varying vec4 vC;void main(){if(vC.a>1.5)discard;gl_FragColor=vec4(fogged(vec3(.004),vW),1.);
#include <colorspace_fragment>
}` });
export function makePools(scene) {
  const N = 900, mk = geo => { const c = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); geo.setAttribute('iC', c); const a = new T.InstancedMesh(geo, matBody, N), b = new T.InstancedMesh(geo, matShade, N); b.instanceMatrix = a.instanceMatrix; a.instanceMatrix.setUsage(T.DynamicDrawUsage); c.setUsage(T.DynamicDrawUsage); a.frustumCulled = b.frustumCulled = false; b.renderOrder = -1; scene.add(b, a); return { a, b, c, n: 0 }; };
  const cy = mk(new T.CylinderGeometry(1, 1, 1, 12, 1, true)), sp = mk(new T.SphereGeometry(1, 16, 12)), bx = mk(new T.BoxGeometry(1, 1, 1)), all = [cy, sp, bx];
  const put = (o, col, k) => { if (o.n >= N) return; o.a.setMatrixAt(o.n, M); o.c.setXYZW(o.n++, col[0], col[1], col[2], k); };
  const pool = {
    begin() { all.forEach(o => { o.n = 0; }); }, end() { all.forEach(o => { o.a.count = o.b.count = o.n; o.a.instanceMatrix.needsUpdate = o.c.needsUpdate = true; }); },
    cyl(a, b, r, col, k = 0) { t1.subVectors(b, a); const l = t1.length() || .001; Q.setFromUnitVectors(UP, t1.divideScalar(l)); M.compose(t2.addVectors(a, b).multiplyScalar(.5), Q, S.set(r, l, r)); put(cy, col, k); },
    sph(p, r, col, k = 0, q) { M.compose(p, q || Q.identity(), typeof r === 'number' ? S.set(r, r, r) : S.set(...r)); put(sp, col, k); }, box(p, q, s, col, k = 0) { M.compose(p, q, S.set(...s)); put(bx, col, k); },
    bar(a, b, w, h, col, k = 0) { t1.subVectors(b, a); const l = t1.length() || .001; t1.divideScalar(l); t3.set(0, 0, 1).cross(t1); if (t3.lengthSq() < .01) t3.set(1, 0, 0).cross(t1); t3.normalize(); const z = V().crossVectors(t3, t1); M.makeBasis(t3, t1, z); Q.setFromRotationMatrix(M); M.compose(t2.addVectors(a, b).multiplyScalar(.5), Q, S.set(w, l, h)); put(bx, col, k); },
  }; return pool;
}
// 姿勢：[腰x,腰高,腰前後, 前傾,側傾,轉身, 左手xyz, 右手xyz, 左腳xyz, 右腳xyz, 低頭, 刀方向xyz]；x 右、y 上、z 前；手相對自己的肩膀。轉身為正＝右肩往前
const P = (...a) => a, G2 = [-.12, 0, .22, .15, 0, -.24];
export const POSE = {
  idle: P(0, .8, 0, .16, 0, -.25, .05, -.05, .36, -.06, -.14, .3, ...G2, .1, 0, .2, 1), idleK: P(0, .79, 0, .16, 0, -.3, .14, -.26, .34, -.02, -.24, .3, ...G2, .1, -.35, .75, .55), stand: P(0, .87, 0, .02, 0, 0, -.08, -.55, .06, .1, -.55, .06, -.1, 0, .02, .1, 0, -.02, 0, .25, -.9, .4),
  down: P(0, .4, -.05, .75, 0, -.2, .02, -.02, .3, -.04, -.06, .28, -.2, 0, .28, .22, 0, -.26, -.35, .2, .3, 1), air: P(0, .86, 0, .25, 0, 0, -.3, .1, .2, .3, .1, .2, -.12, .42, .2, .14, .3, -.18, 0, .3, .6, .4), hurt: P(0, .72, -.22, -.42, .2, .3, -.34, -.05, .24, .36, .02, .2, -.16, 0, .25, .2, 0, -.25, -.4, .7, .5, 0),
  charge: P(0, .66, 0, .1, 0, 0, .14, -.3, .3, -.14, -.3, .3, -.3, 0, .04, .3, 0, -.04, .2, 0, 1, .15), raise: P(0, .88, 0, -.12, 0, 0, -.1, .56, .05, .1, .56, .05, -.18, 0, .06, .18, 0, -.06, -.35, 0, 1, 0), iai: P(-.05, .56, -.08, .62, 0, .5, .1, -.42, .12, -.38, -.3, .1, -.2, 0, .5, .24, 0, -.42, -.35, -.85, -.1, -.5), tired: P(0, .55, 0, .95, 0, 0, -.02, -.5, .2, .02, -.5, .2, -.22, 0, .1, .22, 0, -.1, .4, .3, -.8, .4),
  jab: P(.04, .76, .16, .3, 0, .62, -.06, -.1, .2, -.1, .02, .6, -.14, 0, .4, .2, 0, -.42, 0, .1, .2, 1), hook: P(0, .74, .1, .25, .12, .9, -.05, -.08, .2, -.26, .06, .42, -.2, 0, .3, .2, 0, -.3, 0, .1, .2, 1), upper: P(0, .92, .12, -.1, .1, .7, -.08, -.2, .2, -.12, .46, .34, -.14, 0, .25, .12, .06, -.15, -.3, 0, 1, .2),
  kick: P(0, .84, .05, -.38, .12, .5, -.2, -.05, .25, .15, -.2, .2, -.05, 0, -.05, .1, 1.05, .82, .1, 0, 0, 1), spin: P(0, .84, .05, -.2, -.5, 1.2, -.3, .1, .1, .25, -.2, .1, -.06, 0, -.05, .5, 1.15, .7, .1, 0, 0, 1), fly: P(0, .9, .1, -.35, 0, .4, -.3, .08, -.1, .25, -.1, .1, -.05, .55, .1, .06, .72, .92, .1, 0, 0, 1), sweep: P(0, .42, 0, .3, .2, .6, -.3, -.3, .1, .2, -.3, -.1, -.1, 0, -.05, .3, .1, .9, 0, 0, 0, 1),
  rA: P(0, .78, 0, .08, .1, -.75, -.1, .1, .3, -.38, .22, .16, ...G2, 0, -.75, .55, -.35), rB: P(.05, .68, .2, .5, -.12, .7, .2, -.28, .3, .2, -.3, .42, -.16, 0, .42, .24, 0, -.4, .1, .85, -.3, .45), lA: P(0, .8, 0, .06, -.1, .7, .2, .28, .1, .1, .36, -.08, ...G2, 0, .7, .65, -.35), lB: P(-.05, .68, .2, .5, .12, -.6, .1, -.34, .32, -.38, -.34, .4, -.2, 0, .42, .2, 0, -.4, .1, -.85, -.3, .45),
  topA: P(0, .9, 0, -.12, 0, 0, .1, .5, .05, -.1, .5, .05, ...G2, -.1, 0, .7, -.75), topB: P(0, .6, .25, .8, 0, 0, .14, -.28, .4, -.14, -.28, .4, -.16, 0, .5, .2, 0, -.42, .1, 0, -.5, .85), thrust: P(0, .68, .3, .45, 0, .7, -.2, -.1, -.1, -.1, 0, .6, -.16, 0, .56, .2, 0, -.5, 0, 0, .05, 1), lowS: P(0, .42, .1, .7, 0, .5, .1, -.2, .3, .1, -.3, .42, -.22, 0, .4, .24, 0, -.36, 0, .75, -.1, .6),
  // 忍者
  nIdle: P(0, .74, 0, .3, 0, -.2, .1, -.15, .35, -.02, -.2, .32, -.2, 0, .24, .2, 0, -.24, .05, -.5, .6, .5), nHighA: P(0, .74, -.08, .2, .1, -.8, -.12, .12, .28, -.42, .08, -.02, -.2, 0, .3, .22, 0, -.32, 0, -.95, .12, -.3), nHighB: P(0, .7, .2, .4, 0, .8, -.2, -.2, 0, .3, .02, .46, -.18, 0, .42, .22, 0, -.4, 0, .95, 0, .35), nLowA: P(0, .46, -.1, .5, .2, -.8, -.1, -.1, .3, -.36, -.3, .02, -.28, 0, .24, .28, 0, -.28, -.1, -.95, -.15, -.2), nLowB: P(0, .4, .15, .75, 0, .8, -.2, -.2, 0, .3, -.4, .36, -.24, 0, .42, .24, 0, -.4, -.2, .9, -.1, .4),
  nThrowA: P(0, .76, -.08, 0, 0, .6, -.05, .1, .45, .2, .24, -.24, -.16, 0, .3, .2, 0, -.3, 0, 0, 1, 0), nThrowB: P(0, .72, .1, .45, 0, -.3, -.3, -.2, 0, -.05, 0, .58, -.16, 0, .36, .22, 0, -.36, 0, 0, 0, 1), flip: P(0, .8, 0, .9, 0, 0, .05, -.3, .3, -.05, -.3, .3, -.12, .55, .3, .12, .55, .3, .4, -.4, .3, .5), crouchT: P(0, .36, 0, .7, 0, 0, -.05, -.45, .3, .05, -.45, .3, -.2, 0, .12, .2, 0, -.1, -.3, -.6, .6, .2),
};
export const mir = a => [-a[0], a[1], a[2], a[3], -a[4], -a[5], -a[9], a[10], a[11], -a[6], a[7], a[8], -a[15], a[16], a[17], -a[12], a[13], a[14], a[18], -a[19], a[20], a[21]];
for (const k of ['jab', 'hook', 'upper', 'kick', 'spin', 'sweep', 'fly']) POSE[k + 'L'] = mir(POSE[k]);
export const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// 忍者跑：上身壓低、頭抬著看前面、兩手往後拉直，只有腿在大步蹬。u 是循環（0＝左腳著地）。
// 腳的路徑每一點都給位置和速度，著地時剛好等於地面往後的速度，所以落地、離地都不會頓。肩、頭、手依序慢一點點跟上
const ST = .28, VZ = -.95 / ST, FOOT = [[ST, -.53, .03, VZ, .45], [.4, -.73, .29, -.35, 2.1], [.55, -.42, .5, 3.2, .1], [.72, .17, .41, 3.2, -1], [.88, .55, .15, .9, -1.6], [1, .42, 0, VZ, -.3]];
const herm = (p, q, i, t, d) => { const a = t * t, b = a * t; return (2 * b - 3 * a + 1) * p[i] + (b - 2 * a + t) * d * p[i + 2] + (3 * a - 2 * b) * q[i] + (b - a) * d * q[i + 2]; };
const footAt = u => { u -= Math.floor(u); if (u < ST) { const k = u / ST; return [.42 - .95 * k, .03 * k * k * k * k]; } let i = 0; while (i < 4 && u > FOOT[i + 1][0]) i++; const p = FOOT[i], q = FOOT[i + 1], d = q[0] - p[0], t = (u - p[0]) / d; return [herm(p, q, 1, t, d), Math.max(0, herm(p, q, 2, t, d))]; };
export const bobAt = u => -Math.cos(12.566 * (u - .14));
export function runP(u, k = 1) {
  const w = u * 6.2832, [lz, ly] = footAt(u), [rz, ry] = footAt(u + .5), b0 = bobAt(u), b1 = bobAt(u - .05), b2 = bobAt(u - .1), b3 = bobAt(u - .15), s = Math.sin(w - .3);
  return P(s * .018, .735 + b0 * .028, .02 - b0 * .015, 1.14 * k - b1 * .035, -s * .05, Math.cos(w - .4) * .13, -.17 - s * .015, -.03 + b2 * .035, -.57, .19 - s * .015, -.05 + b2 * .035, -.56, -.075, ly, lz, .075, ry, rz, -.5 + b2 * .05, .2 + s * .03, .02 + b3 * .05, -1);
}
export function ninRun(t) { const p = runP(t * 1.9); p[6] = -.22; p[7] = -.05; p[8] = -.45; p[9] = .22; p[10] = -.05; p[11] = -.45; p[3] = .75; p[18] = -.5; p[19] = .5; p[20] = .1; p[21] = -.9; return p; }
const ARM = .315, LEG = .455, TOR = .5;
const ik = (a, b, l, pole, out) => { t1.subVectors(b, a); let d = t1.length(); if (d > l * 1.995) { t1.multiplyScalar(l * 1.995 / d); b.addVectors(a, t1); d = l * 1.995; } t1.normalize(); t2.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize(); return out.addVectors(a, b).multiplyScalar(.5).addScaledVector(t2, Math.sqrt(Math.max(0, l * l - d * d / 4))); };
// 算出世界座標的關節。o：{x,y,z,a 面向,s 大小,rx 前後翻}
export function joints(p, o, J = {}) {
  const s = o.s || 1, ca = Math.cos(o.a), sa = Math.sin(o.a), fx = o.rx ? Math.cos(o.rx) : 1, fz = o.rx ? Math.sin(o.rx) : 0;
  const w = (x, y, z, v) => { if (o.rx) { const Y = y - .85; y = .85 + Y * fx - z * fz; z = Y * fz + z * fx; } return v.set(o.x + (x * ca + z * sa) * s, o.y + y * s, o.z + (x * sa - z * ca) * s); }; const g = k => J[k] ||= V();
  const cp = Math.cos(p[3]), sp = Math.sin(p[3]), cr = Math.cos(p[4]), sr = Math.sin(p[4]), cy = Math.cos(p[5]), sy = Math.sin(p[5]), sx = p[0] + sr * TOR, shy = p[1] + cp * cr * TOR, sz = p[2] + sp * TOR, W = .16;
  const wl = (v, x, y, z) => w(x, y, z, v); wl(g('hip'), p[0], p[1], p[2]); wl(g('sh'), sx, shy, sz); const hp = p[3] * .55 + p[18]; wl(g('neck'), sx, shy + .09, sz + sp * .05); wl(g('head'), sx + sr * .1, shy + .25, sz + Math.sin(hp) * .16 + sp * .04);
  const sl = [sx - W * cy, shy - .02 + sr * W, sz - W * sy], srr = [sx + W * cy, shy - .02 - sr * W, sz + W * sy]; wl(g('sL'), ...sl); wl(g('sR'), ...srr); wl(g('hL'), sl[0] + p[6], sl[1] + p[7], sl[2] + p[8]); wl(g('hR'), srr[0] + p[9], srr[1] + p[10], srr[2] + p[11]);
  const tz = Math.sin(o.tw || 0) * .1; wl(g('pL'), p[0] - .07, p[1], p[2] - tz); wl(g('pR'), p[0] + .07, p[1], p[2] + tz); wl(g('fL'), p[12], p[13] + .04, p[14]); wl(g('fR'), p[15], p[16] + .04, p[17]);
  const dir = (x, y, z, v) => { if (o.rx) { const Y = y; y = Y * fx - z * fz; z = Y * fz + z * fx; } return v.set(x * ca + z * sa, y, x * sa - z * ca); }; ik(J.sL, J.hL, ARM * s, dir(-.7, -1, -.35, t3), g('eL')); ik(J.sR, J.hR, ARM * s, dir(.7, -1, -.35, t3), g('eR')); ik(J.pL, J.fL, LEG * s, dir(-.22, .1, 1, t3), g('kL')); ik(J.pR, J.fR, LEG * s, dir(.22, .1, 1, t3), g('kR'));
  dir(p[19], p[20], p[21], g('blade')).normalize(); dir(0, 0, 1, g('fwd')); dir(1, 0, 0, g('right')); dir(0, 1, 0, g('up')); return J;
}
const LIMBS = [['pL', 'kL'], ['kL', 'fL'], ['pR', 'kR'], ['kR', 'fR'], ['sL', 'eL'], ['eL', 'hL'], ['sR', 'eR'], ['eR', 'hR'], ['hip', 'sh'], ['sL', 'sR'], ['pL', 'pR'], ['sh', 'neck']];
const WHITE = [1, 1, 1], RED = [.95, .07, .06], a = V(), b = V(), c = V(), STEEL = [.82, .88, .95];
export function katana(pool, h, d, L, hot, dark) { a.copy(h).addScaledVector(d, -.13); b.copy(h).addScaledVector(d, .13); pool.cyl(a, b, .017, dark ? [.05, .05, .06] : [.75, .12, .1], dark ? 0 : 1); a.copy(b).addScaledVector(d, .02); pool.cyl(b, a, .05, [.3, .3, .32], 1); b.copy(a).addScaledVector(d, L); pool.bar(a, b, .014, .046, hot ? hot : STEEL, hot ? 2 : 1); }
export function drawHero(pool, J, o) {
  const r = .043, col = o.flash ? RED : WHITE; for (const [x, y] of LIMBS) pool.cyl(J[x], J[y], r, col, 1); for (const k of ['hip', 'sL', 'sR', 'eL', 'eR', 'kL', 'kR', 'pL', 'pR']) pool.sph(J[k], r, col, 1); for (const k of ['hL', 'hR']) pool.sph(J[k], .062, col, 1); for (const k of ['fL', 'fR']) { b.subVectors(J[k], J[k === 'fL' ? 'kL' : 'kR']).normalize(); a.copy(J.fwd).addScaledVector(b, -J.fwd.dot(b)); if (a.lengthSq() < .05) a.copy(J.up).negate(); a.normalize().multiplyScalar(.075).add(J[k]); pool.cyl(J[k], a, .043, col, 1); pool.sph(a, .046, col, 1); pool.sph(J[k], .05, col, 1); }
  pool.sph(J.head, .15, col, 1); if (o.sword) katana(pool, J.hR, J.blade, .92, o.hot ? [1, 1, 1] : null);
}
export function drawNinja(pool, J, e, t) {
  const s = e.s, fl = e.flash > 0, D = fl ? [1, .1, .07] : e.white ? [.2, .012, .01] : [.022, .023, .028], k = fl ? 2 : 0, r = .056 * s, acc = e.white ? [.9, .9, .92] : RED, ak = 1; for (const [x, y] of LIMBS) pool.cyl(J[x], J[y], r, D, k); for (const q of ['hip', 'sL', 'sR', 'eL', 'eR', 'kL', 'kR', 'pL', 'pR', 'hL', 'hR', 'fL', 'fR']) pool.sph(J[q], r * (q[0] === 'h' ? 1.15 : 1.02), D, k);
  a.lerpVectors(J.hip, J.sh, .62); pool.sph(a, [.15 * s, .24 * s, .12 * s], D, k); a.lerpVectors(J.hip, J.sh, .1); pool.sph(a, [.13 * s, .055 * s, .12 * s], acc, ak); for (const q of ['kL', 'kR']) { const f = q === 'kL' ? 'fL' : 'fR'; a.lerpVectors(J[q], J[f], .15); b.lerpVectors(J[q], J[f], .85); pool.cyl(a, b, .068 * s, D, k); }
  const h = J.head, R = .165 * s; pool.sph(h, R, D, k); b.copy(h).addScaledVector(J.up, .055 * s); Q.setFromUnitVectors(UP, a.copy(J.up).normalize()); const q0 = Q.clone(); pool.sph(b, [R * 1.03, .03 * s, R * 1.03], acc, ak, q0); // 頭帶
  const mad = e.st === 'wind' || e.heavy, eye = fl ? [0, 0, 0] : mad ? [1, .12, .08] : [1, .95, .85]; for (const i of [-1, 1]) { a.copy(h).addScaledVector(J.fwd, R * .93).addScaledVector(J.right, i * .052 * s).addScaledVector(J.up, -.005); pool.sph(a, [.03 * s, .014 * s, .02 * s], eye, 2); } // 眼睛
  for (const i of [0, 1]) { b.copy(h).addScaledVector(J.fwd, -R * .95).addScaledVector(J.up, .05 * s); for (let j = 0; j < 4; j++) { c.copy(b).addScaledVector(J.fwd, -.1 * s).addScaledVector(J.right, (i ? .05 : -.03) + Math.sin(t * 9 + j * 1.1 + i) * .035); c.y += Math.sin(t * 7 + j + i * 2) * .035 - .035 - (e.vy ? e.vy * .02 : 0); pool.bar(b, c, .012, .05 * s, acc, ak); b.copy(c); } }
  if (e.kind === 'boss') { for (const i of [-1, 1]) { a.copy(h).addScaledVector(J.up, .1 * s).addScaledVector(J.fwd, .1 * s).addScaledVector(J.right, i * .03 * s); b.copy(a).addScaledVector(J.up, .16 * s).addScaledVector(J.right, i * .14 * s); pool.cyl(a, b, .022 * s, [1, .82, .5], 1); c.copy(b).addScaledVector(J.up, .16 * s).addScaledVector(J.right, i * .02 * s); pool.cyl(b, c, .014 * s, [1, .82, .5], 1); } for (const [q, i] of [['sL', -1], ['sR', 1]]) { a.copy(J[q]).addScaledVector(J.right, i * .07 * s).addScaledVector(J.up, .02); pool.sph(a, [.13 * s, .06 * s, .13 * s], D, k); pool.sph(a, [.135 * s, .02 * s, .135 * s], RED, 1); } }
  const hot = e.st === 'wind' && !e.far ? [1, .16 + .3 * Math.max(0, Math.sin(t * 30)), .1] : null;
  if (e.wep === 'club') { a.copy(J.hR).addScaledVector(J.blade, -.15); b.copy(J.hR).addScaledVector(J.blade, .5 * s); pool.cyl(a, b, .03 * s, D, k); c.copy(b).addScaledVector(J.blade, .62 * s); pool.cyl(b, c, .085 * s, hot || [.09, .09, .1], hot ? 2 : 0); pool.sph(c, .085 * s, hot || [.09, .09, .1], hot ? 2 : 0); }
  else if (e.wep === 'star') { if (e.st === 'wind') { Q.setFromAxisAngle(V(0, 0, 1), t * 20); const q = Q.clone(); for (const i of [0, .785]) { pool.box(J.hR, q, [.24, .035, .012], [1, .3, .2], 2); q.multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), 1.571)); } } }
  else { katana(pool, J.hR, J.blade, (e.wep === 'short' ? .5 : .8) * s, hot, true); if (e.wep === 'dual') { c.copy(J.blade); const d = 2 * c.dot(J.right); c.addScaledVector(J.right, -d); katana(pool, J.hL, c, .8 * s, hot, true); } }
}
export { V };
