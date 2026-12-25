// 聲音全部現場合成：鼓、撥弦、打擊音效。
let A, out, music, nb, muted = false, next = 0, step = 0, mood = 'title', fire, fireG;
try { muted = localStorage.getItem('yezhan-mute') === '1'; } catch { }
export const isMuted = () => muted, setMood = m => { mood = m; };
export function toggleMute() { muted = !muted; if (out) out.gain.setTargetAtTime(muted ? 0 : .8, A.currentTime, .05); try { localStorage.setItem('yezhan-mute', muted ? '1' : '0'); } catch { } return muted; }
export function start() {
  if (A) { A.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; A = new AC(); A.resume();
  out = A.createGain(); out.gain.value = muted ? 0 : .8; const cp = A.createDynamicsCompressor(); out.connect(cp); cp.connect(A.destination);
  nb = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  music = A.createGain(); music.gain.value = .5; music.connect(out); next = A.currentTime + .1;
  fire = A.createBufferSource(); fire.buffer = nb; fire.loop = true; const f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = .5; fireG = A.createGain(); fireG.gain.value = 0; fire.connect(f); f.connect(fireG); fireG.connect(out); fire.start();
}
export const suspend = on => A && (on ? A.suspend() : A.resume());
const hz = n => 440 * 2 ** ((n - 69) / 12), cache = {};
function pluck(n, t, g) {
  const buf = cache[n] ||= (() => { const sr = A.sampleRate, N = Math.round(sr / hz(n)), L = Math.floor(sr * .6), b = A.createBuffer(1, L, sr), d = b.getChannelData(0); for (let i = 0; i < N; i++) d[i] = Math.random() * 2 - 1; for (let i = N; i < L; i++) d[i] = .492 * (d[i - N] + d[i - N + 1]); for (let i = 0; i < 400; i++) d[L - 1 - i] *= i / 400; return b; })();
  const s = A.createBufferSource(), v = A.createGain(); s.buffer = buf; v.gain.value = g; s.connect(v); v.connect(music); s.start(t);
}
function tone(f, t, dur, g, type = 'sine', to = f, dest = out) { const o = A.createOscillator(), v = A.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .004); v.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(v); v.connect(dest); o.start(t); o.stop(t + dur + .02); }
function hiss(t, dur, g, f0, f1, q = .7, dest = out) { const s = A.createBufferSource(), v = A.createGain(), f = A.createBiquadFilter(); s.buffer = nb; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f); f.connect(v); v.connect(dest); s.start(t, Math.random()); s.stop(t + dur); }
const drum = (t, g, f = 95) => { tone(f, t, .28, g, 'sine', f * .42, music); hiss(t, .05, g * .4, 1800, 500, .7, music); }, hat = (t, g) => hiss(t, .035, g, 7500, 8500, 1, music), snare = (t, g) => { hiss(t, .13, g, 2400, 1500, .5, music); tone(210, t, .08, g * .5, 'triangle', 130, music); };
const BASS = [38, 38, 50, 38, 39, 38, 45, 43], ROOT = [0, 0, 0, 5], LEAD = [62, 0, 63, 67, 0, 69, 67, 63, 62, 0, 0, 57, 0, 58, 62, 0, 74, 0, 70, 69, 0, 67, 69, 0, 63, 0, 62, 58, 57, 0, 0, 0];
export function tick(heat) {
  if (!A || A.state !== 'running') return; const t = A.currentTime; fireG.gain.setTargetAtTime(heat * .3, t, .08);
  const bpm = mood === 'boss' ? 138 : mood === 'fight' ? 122 : 84, S = 60 / bpm / 4; if (next < t - .5) next = t + .05;
  while (next < t + .14) {
    const i = step % 16, bar = Math.floor(step / 16) % 4, r = ROOT[bar], hot = mood === 'fight' || mood === 'boss';
    if (mood !== 'quiet') {
      if (i === 0 || i === 8 || (hot && (i === 6 || i === 11)) || (mood === 'boss' && i % 4 === 2)) drum(next, i ? .5 : .75, i === 11 ? 130 : 92);
      if (hot && i % 8 === 4) snare(next, .3); if (hot && i % 2 === 0) hat(next, i % 4 ? .12 : .06); if (bar === 3 && i > 11 && hot) drum(next, .4, 120 + (i - 12) * 25);
      if (i % 2 === 0) pluck(BASS[i / 2] + r, next, .55); if (Math.floor(step / 64) % 2 || !hot) { const n = LEAD[(step >> 1) % 32]; if (n && i % 2 === 0) pluck(n + (mood === 'boss' ? 0 : 0), next, .42); }
    } else if (i % 8 === 0) drum(next, .3, 60);
    step++; next += S;
  }
}
const on = f => (...a) => { if (A && A.state === 'running') f(A.currentTime, ...a); };
export const sfx = {
  whoosh: on((t, b) => hiss(t, .16, b ? .35 : .22, b ? 3800 : 900, b ? 1400 : 2200)),
  hit: on((t, n, big) => { tone(big ? 150 : 210, t, big ? .3 : .13, big ? .8 : .5, 'triangle', 45); hiss(t, big ? .2 : .09, big ? .8 : .5, 1600, 350); tone(hz(64 + Math.min(12, n)), t, .1, .07, 'square'); }),
  cut: on((t, big) => { hiss(t, big ? .5 : .2, .55, 6500, 1800, 1.2); tone(1900, t, big ? .6 : .22, .1, 'triangle', 1300); tone(130, t, .1, .35, 'triangle', 50); }),
  snap: on(t => { hiss(t, .03, .9, 3200, 2500, 2); hiss(t + .045, .05, .6, 2000, 900, 1.5); }),
  hurt: on(t => { tone(120, t, .3, .7, 'sawtooth', 40); hiss(t, .2, .6, 700, 200); }),
  dodge: on(t => { hiss(t, .22, .3, 500, 3800); tone(hz(88), t + .05, .15, .08, 'triangle'); }),
  jump: on(t => tone(190, t, .16, .22, 'triangle', 420)), land: on(t => hiss(t, .1, .3, 500, 150)), step: on(t => hiss(t, .045, .1, 420, 160)), slide: on(t => hiss(t, .5, .32, 1900, 260, .8)),
  warn: on((t, low) => { tone(low ? 330 : 660, t, .09, .13, 'square'); tone(low ? 330 : 660, t + .11, .09, .13, 'square'); }),
  ready: on(t => { hiss(t, .5, .8, 2500, 700); [69, 76, 81, 88].forEach((n, i) => tone(hz(n), t + .12 + i * .06, .35, .1, 'triangle')); }),
  cutin: on(t => { tone(60, t, .9, .6, 'sawtooth', 220); hiss(t, .9, .3, 300, 3000); drum(t, 1, 80); }),
  boom: on(t => { tone(90, t, 1.3, 1, 'sine', 28); hiss(t, 1.5, 1, 900, 120, .3); hiss(t, .4, .7, 3000, 500); }),
  spray: on(t => hiss(t, .7, .7, 3500, 1800, .4)), stomp: on(t => { tone(75, t, .5, 1, 'sine', 30); hiss(t, .3, .6, 400, 120); }),
  clear: on(t => [69, 72, 76, 81, 76, 81, 84].forEach((n, i) => tone(hz(n), t + i * .09, .3, .12, 'triangle'))), over: on(t => [69, 65, 62, 57].forEach((n, i) => tone(hz(n), t + i * .22, .5, .14, 'triangle'))),
};
