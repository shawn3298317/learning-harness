// A four-bar song, rendered to plain sample arrays so that every number on the page is measured, not drawn.
// It has no DOM or Web Audio dependency, so Node can load it for tests.
(function (root) {
  const SR = 44100, BPM = 92, BEAT = 60 / BPM, BEATS = 16, TAIL = 1.2;
  const N = Math.round((BEATS * BEAT + TAIL) * SR);
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  const db = x => 20 * Math.log10(Math.max(x, 1e-9));
  const lin = d => 10 ** (d / 20);

  /* ---------- score ---------- */
  // [beat, length in beats, MIDI note, vowel]; one phrase per bar
  const PHRASES = [
    [[0, 1, 69, 'a'], [1, .5, 72, 'o'], [1.5, 1.5, 71, 'a']],
    [[4, .75, 72, 'a'], [4.75, .75, 69, 'o'], [5.5, 1.75, 65, 'o']],
    [[8, 1, 67, 'e'], [9, .5, 72, 'a'], [9.5, 1.75, 76, 'a']],
    [[12, .75, 74, 'e'], [12.75, .75, 71, 'a'], [13.5, 2, 67, 'o']],
  ];
  const CHORDS = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 55, 60, 64], [55, 59, 62, 67]];
  const BASS = [33, 29, 36, 31];
  // How far each take strays: milliseconds late (+) or early (-), cents sharp (+) or flat (-)
  const TAKES = [
    [{ ms: 14, cents: -8 }, { ms: 95, cents: -60 }, { ms: -12, cents: 10 }, { ms: 75, cents: 62 }],
    [{ ms: -85, cents: 50 }, { ms: 12, cents: 9 }, { ms: 110, cents: -45 }, { ms: -60, cents: -40 }],
    [{ ms: 65, cents: -65 }, { ms: -75, cents: 35 }, { ms: 80, cents: -70 }, { ms: 10, cents: -7 }],
  ];
  const WOBBLE = [1, .8, 1.15]; // the error is not identical on every note of a phrase

  function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

  // The notes as sung, after picking one take per phrase and correcting by `tune` (0 to 1)
  function sung(picks, tune) {
    return PHRASES.flatMap((notes, p) => notes.map(([beat, len, midi, vowel], i) => {
      const e = TAKES[picks[p]][p], left = WOBBLE[i] * (1 - tune);
      return { phrase: p, beat, len, midi, vowel, ms: e.ms * left, cents: e.cents * left };
    }));
  }

  /* ---------- filters ---------- */
  function biquad(x, b0, b1, b2, a1, a2) {
    const y = new Float32Array(x.length);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) {
      const v = x[i], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o;
    }
    return y;
  }
  function filter(x, type, f, q = .707, gain = 0) {
    const w = 2 * Math.PI * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** (gain / 40);
    let b;
    if (type === 'low') b = [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + al, -2 * c, 1 - al];
    else if (type === 'high') b = [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al];
    else if (type === 'band') b = [al, 0, -al, 1 + al, -2 * c, 1 - al];
    else if (type === 'peak') b = [1 + al * A, -2 * c, 1 - al * A, 1 + al / A, -2 * c, 1 - al / A];
    else throw new Error(type);
    return biquad(x, b[0] / b[3], b[1] / b[3], b[2] / b[3], b[4] / b[3], b[5] / b[3]);
  }

  /* ---------- instruments ---------- */
  const at = (beat, ms = 0) => Math.max(0, Math.round((beat * BEAT + ms / 1000 + .12) * SR)); // .12 s lead-in leaves room for early notes
  const add = (out, start, n, fn) => { for (let i = 0; i < n && start + i < out.length; i++) out[start + i] += fn(i / SR, i); };

  function kick(out, s, v = 1) {
    let ph = 0;
    add(out, s, .32 * SR, t => { ph += 2 * Math.PI * (48 + 110 * Math.exp(-t * 38)) / SR; return v * Math.sin(ph) * Math.exp(-t * 11) * Math.min(1, (.32 - t) * 40); });
  }
  function snare(out, s, v = 1) {
    const r = rng(7); let last = 0;
    add(out, s, .24 * SR, t => { const n = r() * 2 - 1, hp = n - last; last = n; return v * (.38 * hp * Math.exp(-t * 20) + .5 * Math.sin(2 * Math.PI * 185 * t) * Math.exp(-t * 26)); });
  }
  function hat(out, s, v = 1) {
    const r = rng(11); let a = 0, b = 0;
    add(out, s, .06 * SR, t => { const n = r() * 2 - 1, h = n - 2 * a + b; b = a; a = n; return v * .2 * h * Math.exp(-t * 75); });
  }
  function bassNote(out, s, midi, len, v = 1) {
    const f = hz(midi), n = len * SR;
    add(out, s, n, t => {
      const e = Math.min(1, t * 120) * Math.exp(-t * 1.6) * Math.min(1, (len - t) * 40);
      const w = 2 * Math.PI * f * t;
      return v * e * (.75 * Math.sin(w) + .32 * Math.sin(2 * w) + .16 * Math.sin(3 * w) + .08 * Math.sin(4 * w));
    });
  }
  function keysNote(out, s, midi, len, v = 1) {
    const f = hz(midi), n = (len + .25) * SR;
    add(out, s, n, t => {
      const e = Math.min(1, t * 200) * Math.exp(-t * 1.5) * Math.min(1, Math.max(0, len + .25 - t) * 6);
      const w = 2 * Math.PI * f * t;
      return v * e * (Math.sin(w) + .45 * Math.sin(2 * w) * Math.exp(-t * 2) + .22 * Math.sin(3 * w) * Math.exp(-t * 4) + .5 * Math.sin(w / 2));
    });
  }
  const VOWELS = { a: [760, 1200, 2700], o: [470, 860, 2600], e: [430, 1900, 2650] };
  function voiceNote(out, s, midi, len, vowel, cents) {
    const n = Math.round((len * .94 + .06) * SR), raw = new Float32Array(n), r = rng(midi * 31 + 3);
    const dur = n / SR; let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const bend = -70 * Math.exp(-t * 28) + 22 * Math.min(1, Math.max(0, t - .18) * 5) * Math.sin(2 * Math.PI * 5.4 * t);
      const f = hz(midi + (cents + bend) / 100), dt = f / SR;
      ph += dt; if (ph >= 1) ph -= 1;
      let v = 2 * ph - 1; // saw with a polyBLEP corner, so it does not alias
      if (ph < dt) { const k = ph / dt; v -= k + k - k * k - 1; } else if (ph > 1 - dt) { const k = (ph - 1) / dt; v -= k * k + k + k + 1; }
      raw[i] = (v + .05 * (r() * 2 - 1)) * Math.min(1, t * 26) * Math.min(1, (dur - t) * 16);
    }
    const [a, b, c] = VOWELS[vowel];
    const A = filter(raw, 'band', a, 6), B = filter(raw, 'band', b, 8), C = filter(raw, 'band', c, 9), low = filter(raw, 'low', 500);
    add(out, s, n, (t, i) => 1.0 * A[i] + .6 * B[i] + .32 * C[i] + .16 * low[i]);
  }

  /* ---------- stems ---------- */
  const cache = new Map();
  const memo = (key, make) => { if (!cache.has(key)) { if (cache.size > 60) cache.delete(cache.keys().next().value); cache.set(key, make()); } return cache.get(key); };
  const jitter = (i, amount) => [5, -13, 9, 16, -8, 12, -15, 3][i % 8] * amount; // milliseconds

  // edits: { dropBass: true } silences the bass for the first two beats of bar 3; { snareMs } moves every snare
  function stems({ picks = [0, 0, 0, 0], tune = 0, edits = {} } = {}) {
    const loose = 1 - tune, out = {};
    const track = fn => { const b = new Float32Array(N); fn(b); return b; };
    out.kick = memo(`k${loose}`, () => track(b => { [0, 2.5, 4, 6.5, 8, 10.5, 12, 14.5].forEach((x, i) => kick(b, at(x, jitter(i, loose)))); }));
    out.snare = memo(`s${loose}|${edits.snareMs || 0}`, () => track(b => { [1, 3, 5, 7, 9, 11, 13, 15].forEach((x, i) => snare(b, at(x, jitter(i + 3, loose) + (edits.snareMs || 0)))); }));
    out.hats = memo(`h${loose}`, () => track(b => { for (let i = 0; i < 32; i++) hat(b, at(i / 2, jitter(i + 1, loose * .6)), i % 2 ? .65 : 1); }));
    out.bass = memo(`b${loose}|${!!edits.dropBass}`, () => track(b => {
      BASS.forEach((m, bar) => [[0, 1.4], [1.5, .9], [2.5, 1.4]].forEach(([x, len], i) => {
        const beat = bar * 4 + x;
        if (edits.dropBass && beat >= 8 && beat < 10) return;
        bassNote(b, at(beat, jitter(i + bar, loose)), m, len * BEAT);
      }));
    }));
    out.keys = memo(`c${loose}`, () => track(b => CHORDS.forEach((c, bar) => [[0, 2.4], [2.5, 1.4]].forEach(([x, len], i) =>
      c.forEach((m, j) => keysNote(b, at(bar * 4 + x, jitter(i + bar + 2, loose) + j * 4), m, len * BEAT, .24))))));
    out.voice = memo(`v${picks}|${tune}`, () => track(b => sung(picks, tune).forEach(n => voiceNote(b, at(n.beat, n.ms), n.midi, n.len * BEAT, n.vowel, n.cents))));
    return out;
  }

  /* ---------- mixing ---------- */
  function reverb(x) { // Schroeder: parallel combs, then allpasses, different lengths for left and right
    const run = spread => {
      const y = new Float32Array(x.length);
      for (const d0 of [1557, 1617, 1491, 1422]) {
        const d = d0 + spread, buf = new Float32Array(d); let k = 0, lp = 0;
        for (let i = 0; i < x.length; i++) { const o = buf[k]; lp = o * .7 + lp * .3; buf[k] = x[i] + lp * .8; y[i] += o * .25; k = (k + 1) % d; }
      }
      for (const d0 of [225, 556]) {
        const d = d0 + (spread >> 1), buf = new Float32Array(d); let k = 0;
        for (let i = 0; i < x.length; i++) { const o = buf[k], v = y[i] + o * .5; buf[k] = v; y[i] = o - v * .5; k = (k + 1) % d; }
      }
      return filter(y, 'high', 260);
    };
    return [run(0), run(23)];
  }
  function compress(x, threshold, ratio, makeup) {
    const y = new Float32Array(x.length), up = Math.exp(-1 / (.004 * SR)), down = Math.exp(-1 / (.12 * SR)); let env = 0;
    for (let i = 0; i < x.length; i++) {
      const a = Math.abs(x[i]); env = a > env ? a + (env - a) * up : a + (env - a) * down;
      const over = db(env) - threshold;
      y[i] = x[i] * lin(makeup - (over > 0 ? over * (1 - 1 / ratio) : 0));
    }
    return y;
  }
  const NAMES = ['voice', 'keys', 'bass', 'kick', 'snare', 'hats'];

  // Every fader at the same place, everything in the middle, no processing
  function rawMix(s, on = {}) {
    const L = new Float32Array(N), g = { voice: .34, keys: 1, bass: .8, kick: .55, snare: .75, hats: 1 };
    for (const k of NAMES) if (on[k] !== false) for (let i = 0; i < N; i++) L[i] += s[k][i] * g[k];
    return { L, R: L };
  }
  function mix(s, on = {}) {
    const L = new Float32Array(N), R = new Float32Array(N);
    const put = (x, l, r = l) => { for (let i = 0; i < N; i++) { L[i] += x[i] * l; R[i] += x[i] * r; } };
    if (on.kick !== false) put(s.kick, .6);
    if (on.snare !== false) { put(s.snare, .62, .56); }
    if (on.hats !== false) put(s.hats, .32, .62);
    if (on.bass !== false) {
      const b = Float32Array.from(filter(filter(s.bass, 'peak', 110, 1, -2), 'low', 1200));
      let env = 0; const rel = Math.exp(-1 / (.09 * SR));
      for (let i = 0; i < N; i++) { env = Math.max(Math.abs(s.kick[i]), env * rel); b[i] *= 1 - .6 * Math.min(1, env); } // duck under the kick
      put(b, .5);
    }
    if (on.keys !== false) {
      const k = filter(filter(s.keys, 'high', 190), 'peak', 1100, .8, -4), d = Math.round(.011 * SR), w = new Float32Array(N);
      for (let i = d; i < N; i++) w[i] = k[i - d];
      put(k, .62, .18); put(w, .18, .62);
    }
    if (on.voice !== false) {
      const v = compress(filter(filter(s.voice, 'high', 130), 'peak', 3000, .9, 4), -20, 3.5, 5);
      put(v, .78);
      const [a, b] = reverb(v); for (let i = 0; i < N; i++) { L[i] += a[i] * .17; R[i] += b[i] * .17; }
    }
    return { L, R };
  }
  function gain(m, d) { const g = lin(d), f = x => x.map(v => v * g), L = f(m.L); return { L, R: m.R === m.L ? L : f(m.R) }; }

  // Look-ahead limiter: raise by `push` dB and hold sample peaks under `ceiling`
  function limit(m, push, ceiling = -1.3) {
    const g = lin(push), c = lin(ceiling), W = Math.round(.002 * SR), L = new Float32Array(N), R = new Float32Array(N);
    const need = new Float32Array(N), rel = 1 - Math.exp(-1 / (.07 * SR));
    for (let i = 0; i < N; i++) need[i] = Math.min(1, c / Math.max(1e-9, g * Math.max(Math.abs(m.L[i]), Math.abs(m.R[i]))));
    const q = new Int32Array(N); let h = 0, t = 0, cur = 1; const held = new Float32Array(N);
    for (let i = 0; i < N + W; i++) {
      if (i < N) { while (t > h && need[q[t - 1]] >= need[i]) t--; q[t++] = i; }
      const j = i - W; if (j < 0) continue;
      while (q[h] < j) h++;
      const target = need[q[h]]; cur = target < cur ? target : cur + (target - cur) * rel; held[j] = cur;
    }
    // Averaging the held gain over the look-ahead makes it glide down before each peak instead of jumping
    let sum = W; const ring = new Float32Array(W).fill(1); let k = 0, reduced = 0;
    for (let i = 0; i < N; i++) {
      sum += held[i] - ring[k]; ring[k] = held[i]; k = (k + 1) % W;
      const a = Math.min(sum / W, need[i]) * g; reduced = Math.min(reduced, db(a / g)); L[i] = m.L[i] * a; R[i] = m.R[i] * a;
    }
    return { L, R, reduction: -reduced };
  }

  /* ---------- meters ---------- */
  // Integrated loudness, ITU-R BS.1770: K-weighting, 400 ms blocks, gates at -70 LUFS and 10 LU below the mean
  function lufs(m) {
    const shelf = x => {
      const f = 1681.974450955533, G = 3.999843853973347, Q = .7071752369554196, K = Math.tan(Math.PI * f / SR), Vh = 10 ** (G / 20), Vb = Vh ** .4996667741545416, a0 = 1 + K / Q + K * K;
      return biquad(x, (Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
    };
    const cut = x => {
      const f = 38.13547087602444, Q = .5003270373238773, K = Math.tan(Math.PI * f / SR), a0 = 1 + K / Q + K * K;
      return biquad(x, 1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0);
    };
    const l = cut(shelf(m.L)), r = m.R === m.L ? l : cut(shelf(m.R)), size = Math.round(.4 * SR), hop = size / 4, z = [];
    for (let s = 0; s + size <= l.length; s += hop) { let e = 0; for (let i = s; i < s + size; i++) e += l[i] * l[i] + r[i] * r[i]; z.push(e / size); }
    const L = e => -.691 + 10 * Math.log10(e), mean = a => a.reduce((p, c) => p + c, 0) / a.length;
    const g1 = z.filter(e => e > 0 && L(e) > -70); if (!g1.length) return -Infinity;
    const gate = L(mean(g1)) - 10;
    return L(mean(g1.filter(e => L(e) > gate)));
  }
  // True peak: rebuild the curve between samples, four points per sample
  const SINC = [1, 2, 3].map(p => Float64Array.from({ length: 24 }, (_, k) => { const x = k - 11 - p / 4; return Math.sin(Math.PI * x) / (Math.PI * x) * (.5 + .5 * Math.cos(Math.PI * x / 12.5)); }));
  function truePeak(m) {
    let top = 0;
    for (const x of m.R === m.L ? [m.L] : [m.L, m.R]) {
      let sp = 0; for (const v of x) sp = Math.max(sp, Math.abs(v));
      top = Math.max(top, sp);
      for (let i = 12; i < x.length - 13; i++) {
        if (Math.max(Math.abs(x[i]), Math.abs(x[i + 1])) < sp * .7) continue;
        for (const h of SINC) { let v = 0; for (let k = 0; k < 24; k++) v += h[k] * x[i - 11 + k]; top = Math.max(top, Math.abs(v)); }
      }
    }
    return db(top);
  }
  // Spotify's published rule for the Normal and Quiet settings
  function spotifyGain(loudness, peak, target = -14) {
    const want = target - loudness;
    return want <= 0 ? want : Math.max(0, Math.min(want, -1 - peak));
  }
  const level = (m, target) => gain(m, target - lufs(m)); // match loudness, so a comparison is not won by volume

  /* ---------- demos ---------- */
  function bleed(s, sdr) { // the voice, plus everything else at `sdr` dB below it
    let a = 0, b = 0; const rest = new Float32Array(N), L = new Float32Array(N);
    for (let i = 0; i < N; i++) { for (const k of NAMES) if (k !== 'voice') rest[i] += s[k][i] * .5; a += s.voice[i] ** 2; b += rest[i] ** 2; }
    const g = Math.sqrt(a / b) * lin(-sdr);
    for (let i = 0; i < N; i++) L[i] = s.voice[i] + rest[i] * g;
    return { L, R: L };
  }
  function cutLows(m) { // the nearest thing to "drop the bass" on a finished file: filter lows for two beats
    const a = at(8), b = at(10), fade = .01 * SR, run = x => { const f = filter(filter(x, 'high', 220), 'high', 220); return x.map((v, i) => { const k = Math.min(1, Math.max(0, (i - a) / fade), Math.max(0, (b - i) / fade)); return v * (1 - k) + f[i] * k; }); };
    return { L: run(m.L), R: run(m.R) };
  }
  function pattern({ kick: K = '', snare: S = '', hat: H = '', bass: B = [] }, bars = 2) {
    const step = Math.round(BEAT / 4 * SR), len = step * 16 * bars, out = new Float32Array(len + SR), b = new Float32Array(len + SR);
    for (let i = 0; i < 16 * bars; i++) {
      const at0 = i * step, j = i % 16;
      if (K[j] === 'x') kick(out, at0, .8); if (S[j] === 'x') snare(out, at0, .6); if (H[j] === 'x') hat(out, at0, .7);
    }
    for (let i = 0; i < 8 * bars; i++) { const m = B[i % 8]; if (m != null) bassNote(b, i * step * 2, m, BEAT * .48, .55); }
    const L = new Float32Array(len); // wrap the tail so the loop has no gap
    for (let i = 0; i < out.length; i++) L[i % len] += out[i] + b[i];
    return { L, R: L };
  }

  const api = { SR, N, BPM, BEAT, BEATS, LEAD_IN: .12, PHRASES, TAKES, NAMES, sung, stems, rawMix, mix, gain, limit, lufs, truePeak, spotifyGain, level, bleed, cutLows, pattern, at, filter, db };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof self !== 'undefined' ? self : this);
