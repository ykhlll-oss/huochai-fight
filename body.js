// 用身體玩：鏡頭畫面只在這台裝置上算出骨架，不會傳出去。
// 動作：出拳／揮刀（body.hits）、跳（body.jumps）、蹲（body.crouch）、雙手合在胸前集氣（body.charge）、雙手舉高（body.raise）
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
const base = new URL('./pose/', import.meta.url).href;
export const body = { on: false, seen: false, ready: false, crouch: false, charge: false, raise: false, hits: [], jumps: 0, calib: 0, depth: 0, zone: '', lost: 0, blade: false, sens: 1, loose: false, arms: { L: [-.5, .7], R: [.5, .7] }, flash: { L: 0, R: 0 }, air: 0 };
let lm, vid, stream, raf, last = 0, N = null, lastT = -1, H, clock = 0, J, held = 0, crouchT = 0;
export async function startBody(canvas, say) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera'), { name: 'NotFoundError' });
  say('請允許使用鏡頭');
  stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 15 }, facingMode: 'user' }, audio: false });
  try {
    vid = document.createElement('video'); vid.playsInline = true; vid.muted = true; vid.srcObject = stream; await vid.play();
    if (!lm) {
      say('準備中，第一次要下載約 15 MB');
      const { PoseLandmarker } = await import('./pose/vision.js');
      const files = { wasmLoaderPath: base + 'loader.js', wasmBinaryPath: base + 'engine.wasm' };
      const res = await fetch(base + 'model.wasm'); if (!res.ok) throw new Error('model ' + res.status);
      const buf = new Uint8Array(await res.arrayBuffer());
      const opt = delegate => ({ baseOptions: { modelAssetBuffer: buf.slice(), delegate }, runningMode: 'VIDEO', numPoses: 1 });
      try { lm = await PoseLandmarker.createFromOptions(files, opt('GPU')); } catch { lm = await PoseLandmarker.createFromOptions(files, opt('CPU')); }
    }
  } catch (e) { stopBody(); throw e; }
  recalibrate(); Object.assign(body, { on: true, seen: false, lost: 0, zone: MISS });
  canvas.width = 480; canvas.height = Math.round(480 * (vid.videoHeight || 480) / (vid.videoWidth || 640));
  const c = canvas.getContext('2d');
  const loop = now => {
    if (!body.on) return; raf = requestAnimationFrame(loop);
    if (now - last < 24 || vid.currentTime === lastT || vid.readyState < 2) return;
    const dt = Math.min(.3, (now - last) / 1000); last = now; lastT = vid.currentTime;
    let r; try { r = lm.detectForVideo(vid, now); } catch { return; }
    read(r.landmarks?.[0], dt, canvas.width / canvas.height, r.worldLandmarks?.[0]); draw(r.landmarks?.[0], c, canvas);
  };
  raf = requestAnimationFrame(loop);
}
export function stopBody() { body.on = body.seen = body.ready = body.crouch = body.charge = body.raise = false; body.hits.length = 0; cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); stream = null; }
export function recalibrate() { N = null; H = { L: hand(), R: hand() }; J = { h: [], cool: 0, up: false }; held = crouchT = 0; body.hits.length = 0; Object.assign(body, { ready: false, calib: 0, depth: 0, crouch: false, charge: false, raise: false, jumps: 0, air: 0 }); }
const hand = () => ({ h: [], cool: 0, armed: true, peak: 0, since: 0 });
const cl = (x, a, b) => Math.min(b, Math.max(a, x)), MISS = '看不到你，站到畫面中間';

// p：33 個骨架點（0～1）；dt 秒；as 畫面寬高比；w：公尺為單位的立體骨架點，用來看出朝鏡頭打的直拳
export function read(p, dt, as, w) {
  clock += dt;
  const vis = i => p[i].visibility ?? 1, inside = i => p[i].y < 1.02 && p[i].y > -.02;
  if (!p || !(vis(11) >= .5 && vis(12) >= .5) || ![0, 11, 12, 15, 16, 23, 24, 27, 28].every(i => Number.isFinite(p[i].x + p[i].y))) {
    body.seen = body.charge = body.raise = false; body.lost += dt; body.zone = MISS;
    if (body.depth < .3 || body.lost > 2.5) { body.crouch = false; body.depth = 0; } // 蹲到出鏡頭時，先當作還蹲著
    H.L.h = []; H.R.h = []; J.h = [];
    if (!body.ready) { N = null; body.calib = 0; } return;
  }
  body.seen = true; body.lost = 0;
  const X = i => (1 - p[i].x) * as, Y = i => p[i].y, m = (f, a, b) => (f(a) + f(b)) / 2;
  const sx = m(X, 11, 12), sy = m(Y, 11, 12), hips = Math.min(vis(23), vis(24)) > .5 && inside(23) && inside(24), hx = m(X, 23, 24), hy = m(Y, 23, 24), nose = Math.hypot(X(0) - sx, Y(0) - sy);
  const tor = Math.max(.02, hips ? Math.hypot(sx - hx, sy - hy) : nose * 2), ang = hips ? Math.atan2(sx - hx, hy - sy) : 0;
  const legs = hips && Math.min(vis(27), vis(28)) > .5 && inside(27) && inside(28) ? m(Y, 27, 28) - hy : 0;
  body.zone = Y(0) < .1 ? '頭上要留空間，退後一點' : !hips ? '再退後一點，要看得到腰' : sy + tor * .75 > .95 ? '再退後一點，不然蹲下去會看不到' : sx < as * .22 ? '往右站一點' : sx > as * .78 ? '往左站一點' : tor < .11 ? '太遠了，靠近一點' : '';
  if (!body.ready) { // 站在範圍內、站穩一秒，才拿來當基準
    if (body.zone && !body.loose) { N = null; body.calib = 0; return; }
    if (N && (Math.abs(sx - N.sx) > tor * .25 || Math.abs(sy - N.sy) > tor * .15)) N = null;
    N ||= { t: 0, k: 0, sx: 0, sy: 0, hy: 0, ang: 0, tor: 0, legs: 0, wt: 0, hips }; const k = N.k++; N.t += dt;
    const wt = w ? Math.hypot(w[11].x + w[12].x - w[23].x - w[24].x, w[11].y + w[12].y - w[23].y - w[24].y, w[11].z + w[12].z - w[23].z - w[24].z) / 2 : 0;
    for (const [a, v] of [['sx', sx], ['sy', sy], ['hy', hy], ['ang', ang], ['tor', tor], ['legs', legs], ['wt', wt]]) N[a] = (N[a] * k + v) / (k + 1);
    body.calib = Math.min(1, N.t / 1.1); if (N.t >= 1.1 && N.k >= 5) body.ready = true; return;
  }
  // 蹲：肩膀下降，或腿變短，哪個明顯就用哪個
  const drop = (sy - N.sy) / N.tor, tilt = 1 - Math.cos(ang - N.ang), fold = legs && N.legs > N.tor * .8 ? 1 - legs / tor / (N.legs / N.tor) : 0;
  const want = cl(Math.max((drop - tilt) / .26, fold / .24), 0, 1.6); body.depth += (want - body.depth) * .65; body.crouch = body.depth > (body.crouch ? .55 : .85);
  // 跳：肩膀和腰一起往上，而且是突然往上
  const up = hips && N.hips ? Math.min(N.sy - sy, N.hy - hy) / N.tor : (N.sy - sy) / N.tor; J.h.push([clock, up]); while (clock - J.h[0][0] > .28) J.h.shift(); J.cool -= dt;
  const rise = up - Math.min(...J.h.map(a => a[1])); body.air = Math.max(0, up);
  if (!J.up && J.cool <= 0 && up > .13 / body.sens && rise > .11 / body.sens) { J.up = true; J.cool = .55; body.jumps++; body.depth = 0; body.crouch = false; }
  if (J.up && up < .07) J.up = false;
  // 手
  const rel = (s, wr) => [(X(wr) - X(s)) / N.tor, (Y(wr) - Y(s)) / N.tor], ok = i => vis(i) > .15;
  for (const [S, s, wr] of [['L', 11, 15], ['R', 12, 16]]) {
    const h = H[S], [x, y] = rel(s, wr); body.flash[S] = Math.max(0, body.flash[S] - dt * 3.5); if (!ok(wr)) { h.h = []; continue; }
    body.arms[S] = [x, y]; const e3 = w && N.wt > .1 ? Math.hypot(w[wr].x - w[s].x, w[wr].y - w[s].y, w[wr].z - w[s].z) / N.wt : 0;
    h.h.push({ t: clock, x, y, e: Math.hypot(x, y), e3 }); while (clock - h.h[0].t > .34) h.h.shift();
  }
  const L = body.arms.L, R = body.arms.R, vy = S => { const h = H[S].h; return h.length > 1 ? h.at(-1).y - h[0].y : 0; };
  const bothUp = vy('L') < -.16 && vy('R') < -.16; // 兩手一起往上是大絕招，不算出拳
  const bothDn = vy('L') > .3 && vy('R') > .3; // 兩手一起放下也不算
  body.raise = L[1] < -.42 && R[1] < -.42;
  for (const S of ['L', 'R']) {
    const h = H[S], n = h.h.at(-1); h.cool -= dt; h.since += dt; if (!n || n.t !== clock) continue; const ext = Math.max(n.e, n.e3 * .9);
    if (!h.armed) { h.peak = Math.max(h.peak, ext); if (h.cool <= 0 && (body.blade || ext < h.peak - .16 || h.since > .5)) { h.armed = true; h.h = [n]; } continue; }
    if (bothUp || bothDn || body.raise || h.h.length < 2) continue;
    let gain = 0, go = null, far = 0, from = null;
    for (const q of h.h) { const g = Math.max(n.e - q.e, (n.e3 - q.e3) * .9), d = Math.hypot(n.x - q.x, n.y - q.y); if (g > gain) { gain = g; go = q; } if (d > far) { far = d; from = q; } }
    let hit = null; const dir = q => { const dx = n.x - q.x, dy = n.y - q.y; return dy < -.3 && -dy > Math.abs(dx) * 1.1 ? 'up' : dy > .3 && dy > Math.abs(dx) * 1.1 ? 'down' : 'mid'; };
    if (go && gain > .34 / body.sens && !(dir(go) === 'down' && n.y > .35)) hit = dir(go); // 手放下來不算
    if (body.blade && !hit && far > .72 / body.sens && !(dir(from) === 'down' && from.y > -.12)) hit = dir(from);
    if (hit) { h.armed = false; h.cool = .22; h.since = 0; h.peak = ext; body.flash[S] = 1; if (body.hits.length < 3) body.hits.push({ side: S, dir: hit }); }
  }
  // 集氣：兩手靠在一起，停在胸口到肚子前
  const apart = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b)) / N.tor, gap = Math.min(apart(15, 16), Number.isFinite(p[19].x + p[20].x) ? apart(19, 20) * 1.15 : 9), my = (L[1] + R[1]) / 2; held = ok(15) && ok(16) && gap < (held > .15 ? .6 : .46) && my > .12 && my < 1.1 ? held + dt : 0; body.charge = held > .18;
  // 站直時慢慢跟上站的位置；走近走遠時用「腿長和身體的比例」確認真的站直，再換基準
  const upright = legs && N.legs > N.tor * .8 && Math.abs(fold) < .1 && !J.up && rise < .06, k = upright ? 1 - Math.exp(-dt * 1.2) : Math.abs(drop) < .1 && !J.up ? .004 : 0;
  if (k) { N.sx += (sx - N.sx) * k; N.sy += (sy - N.sy) * k; N.hy += (hy - N.hy) * k; if (upright) { N.tor += (tor - N.tor) * k; N.legs += (legs - N.legs) * k; } }
  crouchT = body.crouch || body.depth > .5 ? crouchT + dt : 0; if (crouchT > 7) { const l = body.loose; body.loose = true; recalibrate(); body.loose = l; } // 蹲太久多半是基準跑掉了
}
function draw(p, c, canvas) {
  const w = canvas.width, h = canvas.height; c.save(); c.translate(w, 0); c.scale(-1, 1); try { c.drawImage(vid, 0, 0, w, h); } catch { } c.restore();
  const x = i => (1 - p[i].x) * w, y = i => p[i].y * h; c.lineCap = c.lineJoin = 'round';
  if (body.ready && N) { c.setLineDash([14, 12]); c.lineWidth = 4; c.strokeStyle = body.crouch ? '#ffffff' : '#ffffffd0'; const q = (N.sy + N.tor * .24) * h; c.beginPath(); c.moveTo(0, q); c.lineTo(w, q); c.stroke(); c.setLineDash([]); }
  if (p && body.seen) {
    const v = i => p[i].visibility ?? 1, line = () => { for (const [a, b] of BONES) { if (v(a) < .4 || v(b) < .4) continue; c.beginPath(); c.moveTo(x(a), y(a)); c.lineTo(x(b), y(b)); c.stroke(); } };
    c.strokeStyle = '#050506'; c.lineWidth = w * .034; line(); c.strokeStyle = body.crouch ? '#ffffff' : '#e9edf2'; c.lineWidth = w * .019; line();
    c.fillStyle = '#ffffff'; c.strokeStyle = '#050506'; c.lineWidth = w * .008; c.beginPath(); c.arc(x(0), y(0), Math.max(w * .035, (N?.tor || .2) * h * .3), 0, 7); c.fill(); c.stroke();
    for (const [i, S] of [[15, 'L'], [16, 'R']]) { const f = body.flash[S]; c.fillStyle = body.charge ? '#ff3b30' : f ? '#ffffff' : '#fff'; c.beginPath(); c.arc(x(i), y(i), w * (.02 + f * .045 + (body.charge ? .02 : 0)), 0, 7); c.fill(); c.stroke(); }
  }
  c.strokeStyle = !body.seen ? '#ff3b20' : body.zone ? '#ffb02e' : '#4fd08a'; c.lineWidth = w * .03; c.strokeRect(0, 0, w, h);
}
