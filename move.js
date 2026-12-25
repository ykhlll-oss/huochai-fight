// 主角的身法：跑、跳、翻、滑、蹲都是一段段連續的動作，不是單一姿勢。
// 換動作時記住「現在的姿勢和速度」跟新動作差多少，再把差距平順收掉，所以不會頓也不會拖。
import { POSE, mix, mir, runP } from './figure.js';
const P = (...a) => a, cl = (v, a, b) => Math.min(b, Math.max(a, v)), ss = x => { x = cl(x, 0, 1); return x * x * (3 - 2 * x); };
const V0 = 5.5, G = 17, AIR = 2 * V0 / G;
// 格式同 figure.js 的 POSE
const K = {
  launch: P(0, .9, 0, .12, 0, .1, -.2, .42, .16, .24, .36, .05, -.07, .02, -.16, .08, .12, -.36, -.2, .25, .8, -.5),
  tuck: P(0, .86, 0, 1.05, 0, .15, .04, -.34, .26, .16, -.26, .12, -.1, .52, .2, .1, .47, .26, .5, .3, .35, -.9),
  open: P(0, .88, -.02, .2, .06, -.3, -.42, .16, .12, .4, .12, -.16, -.17, .06, .3, .16, .2, -.24, .1, .55, .3, -.75),
  leapA: P(0, .9, .02, .72, 0, .2, -.26, .14, -.5, .28, .1, -.5, -.08, .42, .5, .1, .28, -.62, -.25, .3, .28, -.9),
  leapB: P(0, .84, 0, .6, 0, .1, -.34, .2, -.4, .36, .14, -.42, -.08, .04, .42, .1, .44, -.4, -.2, .25, .1, -.95),
  slide: P(.02, .13, -.12, -.6, -.16, .4, -.3, -.46, -.12, .42, -.06, -.12, -.06, .03, .74, .26, 0, .16, .5, .45, .28, -.85),
  skid: P(.03, .6, -.16, -.08, -.1, -.5, -.36, -.06, .22, .4, -.08, -.22, -.12, 0, .44, .24, 0, -.22, .1, .5, .1, -.8),
  land: P(0, .42, .02, .95, 0, -.25, -.02, -.5, .22, .4, .1, -.24, -.24, 0, .26, .26, 0, -.24, -.35, .4, .45, -.8),
  duck: P(.16, .33, -.02, .72, -.22, -.45, -.1, -.4, .26, .4, .16, -.2, -.58, 0, .12, .24, 0, -.06, -.3, .5, .4, -.75),
};
{ const m = mir(K.duck); K.duck2 = K.duck.slice(); for (const i of [0, 4, 12, 13, 14, 15, 16, 17]) K.duck2[i] = m[i]; }
POSE.down = K.duck;
const key = (t, fr) => { let i = 1; while (i < fr.length - 1 && t > fr[i][0]) i++; const [a, p] = fr[i - 1], [b, q] = fr[i]; return mix(p, q, ss((t - a) / (b - a))); };
const N = 22, zero = () => new Array(N).fill(0);
export const CYCLE = 1.9; // 每秒跑幾個循環，配合前進速度，腳才不會在地上滑
export function mover() {
  let st = '', off = zero(), offV = zero(), prev = null, vel = zero(), t = 0, ph = 0, n = 0, flip = false, duckN = 0, landT = 9, was = false, wx = 0;
  const M = { get ph() { return ph; },
    rx: 0, tw: 0, step: 0, get st() { return st; }, get t() { return t; },
    reset() { st = ''; prev = null; off.fill(0); offV.fill(0); vel.fill(0); M.rx = M.tw = 0; landT = 9; },
    // h：主角；idle：站姿；tgt：呼叫端指定的姿勢（出招、受傷、集氣），沒有就自己決定
    step(dt, h, idle, tgt, name, soft) {
      const air = h.y > 0, run = h.run, fist = idle === POSE.idle; let s = name || (air ? 'air' : run ? h.crouch ? 'slide' : 'run' : h.crouch ? 'duck' : (h.v || 0) > .3 ? 'skid' : 'idle'), hl = .055;
      if (was && !air) landT = 0; if (air && !was) { n++; flip = !run || n % 2 === 0; } was = air; landT += dt; const pp = ph; ph += dt * CYCLE * cl(h.v ?? 1, .45, 1); M.foot = run && s === 'run' ? Math.floor(ph * 2) !== Math.floor(pp * 2) : false;
      if (s !== st) { if (s === 'duck') duckN++; t = 0; } else t += dt;
      let p, tw = 0;
      if (tgt) p = tgt;
      else if (s === 'air') {
        const u = cl((V0 - h.vy) / (2 * V0), 0, 1); hl = .035;
        p = flip ? key(u, [[0, K.launch], [.08, K.launch], [.26, K.tuck], [.64, K.tuck], [.84, K.open], [1, K.open]]) : key(u, [[0, K.leapA], [.55, K.leapA], [1, K.leapB]]);
        M.rx = flip ? 6.2832 * ss((u - .06) / .76) : 0;
      } else if (s === 'run' || s === 'slide') {
        const r = runP(ph); tw = -Math.cos(6.2832 * (ph - .04)) * .38;
        if (s === 'slide') { const low = ss((t - .7) / .25), q = K.slide.slice(); q[1] += Math.sin(t * 31) * .006; q[3] += Math.sin(t * 9) * .04; q[20] += Math.sin(t * 13) * .06; const c = r.slice(); c[1] -= .2; c[3] += .22; c[18] -= .15; p = mix(q, c, low); tw *= low; hl = .045; } // 滑過去；一直蹲著就壓低身體跑
        else { p = r; if (landT < .26) { const k = Math.sin(landT / .26 * Math.PI); p[1] -= .17 * k; p[3] += .15 * k; } }
      } else if (s === 'duck') {
        p = (duckN % 2 ? K.duck : K.duck2).slice(); const b = Math.sin(t * 5.2); p[1] += b * .014; p[3] += b * .03; p[20] += Math.sin(t * 3.7) * .1; p[5] += Math.sin(t * 2.6) * .06; hl = .04;
      } else if (s === 'skid') { p = K.skid; hl = .07; // 煞車：身體往後坐，前腳頂住滑一段
      } else { // 站著也一直在動：腳步輕彈、重心換邊、刀尖繞圈
        p = idle.slice(); const b = t * 7.4; p[1] += -.03 + Math.abs(Math.sin(b)) * .045; p[0] += Math.sin(b) * .03; p[4] += Math.sin(b) * .035; p[5] += Math.sin(t * 2.3) * .09; p[7] += Math.sin(b * 2 - .8) * .018; p[10] += Math.sin(b * 2 - 1.1) * .022; p[19] += Math.sin(t * 3.1) * .12; p[20] += Math.cos(t * 3.1) * .1;
        const v = (h.x - wx) / Math.max(dt, .001), mv = cl(Math.abs(v) / 1.6, 0, 1); if (mv > .05) { const w = t * 15; p[12] += Math.cos(w) * .1 * mv; p[13] += Math.max(0, Math.sin(w)) * .1 * mv; p[15] += Math.cos(w) * .1 * mv; p[16] += Math.max(0, -Math.sin(w)) * .1 * mv; p[4] -= Math.sign(v) * .12 * mv; }
        if (landT < .34) p = mix(K.land, p, ss((landT - .07) / .27));
      }
      wx = h.x; if (s !== 'air' && M.rx) { M.rx = Math.atan2(Math.sin(M.rx), Math.cos(M.rx)); M.rx *= Math.exp(-dt * 22); if (Math.abs(M.rx) < .01) M.rx = 0; }
      prev ||= p.slice();
      if (soft) p = mix(prev, p, 1 - Math.exp(-dt * 20)); // 跟著真人的手，先濾掉抖動
      if (s !== st || (landT === dt)) { for (let i = 0; i < N; i++) { off[i] = prev[i] - p[i]; offV[i] = cl(vel[i], -9, 9); } st = s; }
      const o = zero(), w = 1.68 / hl; for (let i = 0; i < N; i++) { const j = offV[i] + off[i] * w, e = Math.exp(-w * dt); o[i] = p[i] + (off[i] + j * dt) * e; off[i] = (off[i] + j * dt) * e; offV[i] = (offV[i] - j * w * dt) * e; }
      if (dt > 0) for (let i = 0; i < N; i++) vel[i] = (o[i] - prev[i]) / dt; prev = o; M.tw += (tw - M.tw) * (1 - Math.exp(-dt * 24)); return o;
    },
    // 出招那段照原本的算法走，只記下姿勢和速度，讓收招接得順
    follow(dt, p) { if (prev && dt > 0) for (let i = 0; i < N; i++) vel[i] = (p[i] - prev[i]) / dt; prev = p.slice(); off.fill(0); offV.fill(0); st = 'act'; t = 0; M.rx = Math.atan2(Math.sin(M.rx), Math.cos(M.rx)) * Math.exp(-dt * 24); M.tw *= Math.exp(-dt * 24); },
  }; return M;
}
