// The page's drawn figures. Every wave and spectrum here is calculated from engine.js, and the rest is plain SVG.
(root => {
  const E = root.Engine || require('./engine.js');
  const COLOR = { voice: '#38bdf8', keys: '#a78bfa', bass: '#fb923c', kick: '#f472b6', snare: '#facc15', hats: '#94a3b8' };
  const GREEN = '#34d399', AMBER = '#f59e0b', RED = '#f87171', VIOLET = '#c084fc', LINE = '#475569', PANEL = '#111c30';
  const svg = (w, h, label, body, min) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"${min ? ` style="min-width:${min}px"` : ''}>${body}</svg>`;
  const text = (x, y, s, { c = '#cbd5e1', a = 'middle', b = 400, z = 16 } = {}) => `<text x="${x}" y="${y}" text-anchor="${a}" style="fill:${c};font-weight:${b};font-size:${z}px">${s}</text>`;
  const box = (x, y, w, h, c = LINE, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${PANEL}" stroke="${c}" stroke-width="1.6" ${extra}/>`;
  const arrow = (x1, y1, x2, y2, c = '#94a3b8', dash = '') => {
    const t = Math.atan2(y2 - y1, x2 - x1), p = d => `${(x2 - 10 * Math.cos(t + d)).toFixed(1)},${(y2 - 10 * Math.sin(t + d)).toFixed(1)}`;
    return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="2" fill="none" ${dash && 'stroke-dasharray="6 5"'}/><polygon points="${x2},${y2} ${p(.45)} ${p(-.45)}" fill="${c}"/>`;
  };
  const top = x => { let p = 0; for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i])); return p; };
  // One vertical stroke per step of the wave. `peak` is the sample value that fills half the height.
  function wave(x, X, Y, w, h, color, { peak = top(x), step = 2.4, o = 1, sw = 1.4 } = {}) {
    let d = ''; const n = Math.floor(w / step), k = Math.floor(x.length / n);
    for (let i = 0; i < n; i++) { let p = 0; for (let j = i * k; j < (i + 1) * k; j += 3) p = Math.max(p, Math.abs(x[j])); const H = Math.max(.6, Math.min(1, p / peak) * h / 2); d += `M${(X + i * step).toFixed(1)} ${(Y - H).toFixed(1)}v${(2 * H).toFixed(1)}`; }
    return `<path d="${d}" stroke="${color}" stroke-width="${sw}" opacity="${o}" fill="none"/>`;
  }
  const PARTS = [['voice', 'Voice'], ['keys', 'Keys'], ['bass', 'Bass'], ['kick', 'Kick'], ['snare', 'Snare']];

  /* ---------- top of the page ---------- */
  function thesis(stems) {
    const Y = i => 72 + i * 44, mix = E.mix(stems).L;
    let g = text(155, 30, 'Session: the source project', { c: '#f1f5f9', b: 600 }) + text(545, 30, 'Song: the build', { c: '#f1f5f9', b: 600 }) + text(945, 30, 'Split parts: a decompile', { c: '#f1f5f9', b: 600 });
    PARTS.forEach(([k, n], i) => {
      g += text(8, Y(i) + 5, n, { a: 'start' }) + box(64, Y(i) - 18, 222, 36, '#26344d') + wave(stems[k], 72, Y(i), 206, 28, COLOR[k]);
      g += box(842, Y(i) - 18, 222, 36, '#26344d') + wave(mix, 850, Y(i), 206, 13, RED, { o: .75 }) + wave(stems[k], 850, Y(i), 206, 28, COLOR[k], { o: .85 });
    });
    g += box(440, 110, 210, 96, '#64748b') + wave(mix, 450, 158, 190, 76, '#cbd5e1');
    g += arrow(300, 160, 428, 160) + text(364, 128, 'mix and') + text(364, 148, 'master');
    g += arrow(662, 160, 828, 160, '#94a3b8', true) + text(745, 128, 'split with') + text(745, 148, 'another model');
    g += box(440, 262, 210, 42, AMBER) + text(545, 288, 'One prompt', { c: '#f1f5f9', b: 600 }) + arrow(545, 260, 545, 216, AMBER);
    g += text(155, 288, 'Every part can still be changed.') + text(945, 288, 'Parts return with leaks, shown in red.');
    return svg(1100, 318, 'A session of five separate parts is mixed into one song. One prompt creates the song directly. Splitting the song gives five parts back, each with some of the others leaking in.', g, 860);
  }

  /* ---------- chapter 1 ---------- */
  function arrange() {
    const S = [['Intro', 1], ['Verse', 2], ['Chorus', 2], ['Verse', 2], ['Chorus', 2]], P = [['Voice', 'voice', [0, 1, 1, 1, 1]], ['Harmony', 'voice', [0, 0, 1, 0, 1]], ['Keys', 'keys', [1, 1, 1, 1, 1]], ['Bass', 'bass', [0, 0, 1, 1, 1]], ['Drums', 'snare', [0, 0, 1, 1, 1]], ['Strings', 'kick', [0, 0, 0, 0, 1]]];
    let x = 92, g = ''; const U = 60;
    S.forEach(([n, w], i) => {
      g += `<rect x="${x}" y="40" width="${w * U - 4}" height="282" rx="8" fill="${n === 'Chorus' ? '#1a2a47' : '#0f1a2e'}"/>` + text(x + w * U / 2 - 2, 28, n, { c: n === 'Chorus' ? '#f1f5f9' : '#94a3b8', b: 600 });
      P.forEach(([, k, on], j) => { if (on[i]) g += `<rect x="${x + 5}" y="${54 + j * 45}" width="${w * U - 14}" height="30" rx="6" fill="${COLOR[k]}" opacity=".85"/>`; }); x += w * U;
    });
    P.forEach(([n], j) => { g += text(8, 74 + j * 45, n, { a: 'start' }); });
    return svg(640, 336, 'An arrangement grid. The verses have few parts and each chorus adds harmony, bass and drums.', g, 480);
  }
  function routing() {
    const T = [['Lead voice', 'voice'], ['Harmonies', 'voice'], ['Kick', 'kick'], ['Snare', 'snare'], ['Bass', 'bass'], ['Keys', 'keys'], ['Guitars', 'keys']], G = [['Voices', 'voice', 56, [0, 1]], ['Drums', 'snare', 146, [2, 3]], ['Bass', 'bass', 211, [4]], ['Instruments', 'keys', 279, [5, 6]]];
    let g = ''; const Y = i => 34 + i * 45;
    G.forEach(([n, c, y, from]) => {
      from.forEach(i => { g += `<path d="M138 ${Y(i)}C185 ${Y(i)} 185 ${y} 232 ${y}" fill="none" stroke="${COLOR[c]}" stroke-width="2.5"/>`; });
      g += `<path d="M352 ${y}C400 ${y} 400 170 448 170" fill="none" stroke="${COLOR[c]}" stroke-width="4"/>` + box(232, y - 19, 120, 38, COLOR[c]) + text(292, y + 5, n, { c: '#f1f5f9' });
    });
    T.forEach(([n, c], i) => { g += box(8, Y(i) - 17, 130, 34, COLOR[c]) + text(73, Y(i) + 5, n); });
    g += box(448, 126, 180, 88, '#e2e8f0') + text(538, 164, 'One stereo file', { c: '#f1f5f9', b: 600 }) + text(538, 188, 'left and right');
    return svg(640, 340, 'Seven tracks join into four groups, and the groups join into one stereo file.', g, 480);
  }
  function release() {
    const N = [['Artist', 'or label', 8], ['Distributor', 'checks and sends', 168], ['Spotify', 'streams it', 346], ['Listener', 'presses play', 504]];
    let g = '';
    N.forEach(([a, b, x], i) => { const w = i === 1 ? 138 : 128; g += box(x, 110, w, 74, i === 2 ? GREEN : LINE) + text(x + w / 2, 142, a, { c: '#f1f5f9', b: 600 }) + text(x + w / 2, 164, b, { z: 14, c: '#94a3b8' }); });
    g += arrow(138, 128, 165, 128, COLOR.voice) + arrow(308, 128, 343, 128, COLOR.voice) + arrow(476, 128, 501, 128, COLOR.voice);
    g += text(320, 40, 'The song, its cover and its credits travel this way', { c: COLOR.voice }) + arrow(120, 62, 520, 62, COLOR.voice);
    g += arrow(410, 232, 72, 232, AMBER) + `<path d="M410 188V232" stroke="${AMBER}" stroke-width="2"/>` + text(240, 260, 'Recording royalties return through the distributor', { c: AMBER });
    return svg(640, 280, 'The song goes from the artist to a distributor, then Spotify, then listeners. Recording royalties go back from Spotify through the distributor to the artist.', g, 480);
  }
  // Small pictures for the stage buttons that have no illustration
  const mini = {
    arrange: svg(120, 62, '', [[8, 10, 104, 'keys'], [36, 24, 34, 'voice'], [78, 24, 34, 'voice'], [36, 38, 76, 'bass'], [78, 52, 34, 'kick']].map(([x, y, w, c]) => `<rect x="${x}" y="${y - 5}" width="${w}" height="10" rx="3" fill="${COLOR[c]}"/>`).join('')),
    mix: svg(120, 62, '', ['voice', 'snare', 'bass', 'keys'].map((c, i) => `<path d="M8 ${10 + i * 14}C50 ${10 + i * 14} 50 31 88 31" fill="none" stroke="${COLOR[c]}" stroke-width="3"/>`).join('') + '<rect x="86" y="20" width="26" height="22" rx="4" fill="#cbd5e1"/>'),
    release: svg(120, 62, '', [14, 50, 86].map((x, i) => `<rect x="${x}" y="20" width="20" height="22" rx="5" fill="${i === 1 ? '#475569' : i ? GREEN : COLOR.voice}"/>`).join('') + arrow(35, 31, 49, 31) + arrow(71, 31, 85, 31)),
  };

  /* ---------- chapter 2: where each part sits, from its real spectrum ---------- */
  const LOW = 40, OCT = 8, BANDS = 32, NAMES = ['Voice', 'Keys', 'Bass', 'Kick', 'Snare', 'Hats'];
  function spectrum(m) { // average power in quarter-octave bands, over both channels
    const S = 4096, out = new Float64Array(BANDS), win = Float64Array.from({ length: S }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / S));
    for (const x of m.R === m.L ? [m.L] : [m.L, m.R]) for (let s = 0; s + S <= x.length; s += S * 2) {
      const re = Float64Array.from({ length: S }, (_, i) => x[s + i] * win[i]), im = new Float64Array(S); fft(re, im);
      for (let b = 1; b < S / 2; b++) { const k = Math.floor(Math.log2(b * E.SR / S / LOW) * BANDS / OCT); if (k >= 0 && k < BANDS) out[k] += re[b] ** 2 + im[b] ** 2; }
    }
    return m.R === m.L ? out.map(v => v * 2) : out;
  }
  function fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let L = 2; L <= n; L <<= 1) for (let k = 0; k < L / 2; k++) {
      const c = Math.cos(-2 * Math.PI * k / L), s = Math.sin(-2 * Math.PI * k / L);
      for (let i = k; i < n; i += L) { const j = i + L / 2, r = re[j] * c - im[j] * s, q = re[j] * s + im[j] * c; re[j] = re[i] - r; im[j] = im[i] - q; re[i] += r; im[i] += q; }
    }
  }
  const seen = {};
  function occupancy(stems, mixed) { // each part alone, as it sits in that version, in dB below the loudest band
    return seen[mixed] ??= (() => {
      const f = mixed ? E.mix : E.rawMix, rows = E.NAMES.map(k => spectrum(f(stems, Object.fromEntries(E.NAMES.map(n => [n, n === k])))));
      const max = Math.max(...rows.flatMap(r => [...r])); return rows.map(r => [...r].map(v => 10 * Math.log10(Math.max(v, 1e-12) / max)));
    })();
  }
  function frequencies(stems, mixed) {
    const rows = occupancy(stems, mixed), X = 64, W = 846, w = W / BANDS; let g = '';
    rows.forEach((r, i) => {
      g += text(8, 45 + i * 34, NAMES[i], { a: 'start', c: '#94a3b8' }) + `<rect x="${X}" y="${26 + i * 34}" width="${W}" height="28" fill="#0f1a2e"/>`;
      r.forEach((d, b) => { const o = Math.max(0, 1 + d / 36); if (o > .04) g += `<rect x="${(X + b * w).toFixed(1)}" y="${26 + i * 34}" width="${(w + .3).toFixed(1)}" height="28" fill="${COLOR[E.NAMES[i]]}" opacity="${o.toFixed(2)}"/>`; });
    });
    [[60, '60 Hz'], [250, '250 Hz'], [1000, '1 kHz'], [4000, '4 kHz']].forEach(([f, n]) => { const x = X + Math.log2(f / LOW) / OCT * W; g += `<path d="M${x} 22V230" stroke="#64748b" stroke-dasharray="3 4"/>` + text(x + 5, 247, n, { a: 'start', c: '#94a3b8' }); });
    g += text(X, 16, 'Low notes', { a: 'start', c: '#94a3b8' }) + text(X + W, 16, 'High notes', { a: 'end', c: '#94a3b8' });
    return svg(920, 254, 'How strongly each part fills each range of frequencies. Brighter means stronger.', g);
  }

  /* ---------- chapter 4 ---------- */
  function routes() {
    const X = i => 140 + i * 137, W = 123, C = { s: [GREEN, 'stays'], c: [AMBER, 'changes'], n: [VIOLET, 'new work'], o: ['#64748b', ''] };
    const R = [
      ['Before AI', '', [[0, 1, 'Write', 'o'], [1, 1, 'Arrange', 'o'], [2, 1, 'Record', 'o'], [3, 1, 'Edit', 'o'], [4, 1, 'Mix', 'o'], [5, 1, 'Master', 'o'], [6, 1, 'Release', 'o']]],
      ['The prompt', 'is the release', [[0, 6, 'One prompt, then choose between whole songs', 'c'], [6, 1, 'Release', 's']]],
      ['Generate,', 'then rebuild', [[0, 1, 'Write', 's'], [1, 1, 'Generate ideas', 'c'], [2, 1, 'Record key parts', 'c'], [3, 1, 'Split, clean, swap', 'n'], [4, 1, 'Mix', 's'], [5, 1, 'Master', 's'], [6, 1, 'Release', 's']]],
    ];
    let g = '';
    R.forEach(([a, b, cells], r) => {
      const y = 16 + r * 96; g += text(4, y + (b ? 28 : 38), a, { a: 'start', c: '#f1f5f9', b: 600 }) + (b ? text(4, y + 48, b, { a: 'start', c: '#f1f5f9', b: 600 }) : '');
      cells.forEach(([i, n, t, k]) => { const w = W + (n - 1) * 137; g += box(X(i), y, w, 66, C[k][0], n > 1 ? 'stroke-dasharray="8 5"' : '') + text(X(i) + w / 2, y + (C[k][1] ? 29 : 38), t, { c: '#f1f5f9', z: t.length > 12 && n === 1 ? 14 : 16 }) + (C[k][1] ? text(X(i) + w / 2, y + 50, C[k][1], { c: C[k][0], z: 14 }) : ''); if (i) g += `<path d="M${X(i) - 14} ${y + 33}h13" stroke="#94a3b8" stroke-width="2"/>`; });
    });
    return svg(1100, 282, 'Three routes compared. Before AI there were seven stages. With one prompt, six of them become a single step. When you generate and then rebuild, all the positions remain, with new splitting and cleaning work.', g, 860);
  }
  function leak(stems, sdr) {
    const b = E.bleed(stems, sdr).L, rest = b.map((v, i) => v - stems.voice[i]), peak = top(stems.voice);
    return svg(640, 170, `The separated voice with the leak ${sdr.toFixed(1)} decibels below it`, wave(stems.voice, 14, 92, 612, 130, COLOR.voice, { peak, o: .6 }) + wave(rest, 14, 92, 612, 130, RED, { peak, o: .95 }) + text(14, 20, 'Voice', { a: 'start', c: COLOR.voice, b: 600 }) + text(70, 20, 'Leak from the other parts', { a: 'start', c: RED, b: 600 }), 420);
  }

  /* ---------- chapter 5 ---------- */
  function control() {
    let g = `<path d="M60 20V330H625" fill="none" stroke="${LINE}" stroke-width="2"/>` + text(340, 358, 'How exactly you decide the result', { c: '#94a3b8' }) + `<text transform="translate(24 176) rotate(-90)" text-anchor="middle">How many people it takes</text>`;
    g += [['tier-web', 80, 218, 'Suno', AMBER, 150, 56], ['tier-studio', 415, 48, 'Big studio', VIOLET, 185, 61], ['tier-desk', 270, 154, 'Home studio', GREEN, 160, 60]].map(([im, x, y, n, c, w, h]) => box(x - 5, y - 5, w + 10, h + 38, c) + `<image href="img/${im}.jpg" x="${x}" y="${y}" width="${w}" height="${h}"/>` + text(x + w / 2, y + h + 22, n, { c: '#f1f5f9', b: 600 })).join('');
    g += box(465, 228, 155, 84, COLOR.voice) + `<text x="542" y="262" text-anchor="middle" style="font:15px ui-monospace,Menlo,monospace;fill:#e2e8f0">s("bd ~ sd ~")</text>` + text(542, 296, 'Music as code', { c: '#f1f5f9', b: 600 });
    return svg(640, 370, 'A map of four tools. Suno takes one person and gives the least exact control. Music as code takes one person and gives the most. The home studio sits between them, and the big studio takes the most people.', g, 480);
  }

  /* ---------- chapter 6 ---------- */
  function holding(stems) {
    const mix = E.mix(stems).L, mid = '#94a3b8', waves = { ...stems, snare: stems.snare.map((v, i) => v + stems.kick[i]) };
    let g = box(4, 8, 420, 330, '#26344d') + box(444, 8, 652, 330, '#26344d') + text(214, 38, 'One prompt', { c: '#f1f5f9', b: 600, z: 18 }) + text(770, 38, 'AI inside a production', { c: '#f1f5f9', b: 600, z: 18 });
    g += box(134, 62, 160, 40, AMBER) + text(214, 87, 'A description') + arrow(214, 106, 214, 136, AMBER) + box(34, 142, 360, 104, '#64748b') + wave(mix, 46, 194, 336, 80, '#cbd5e1');
    g += text(214, 282, 'The result is one finished file.') + text(214, 306, 'Nothing inside it can be picked up alone.', { c: mid });
    for (let i = 0; i < 9; i++) { const x = 464 + i % 3 * 62, y = 88 + (i / 3 | 0) * 54, keep = i === 4; g += box(x, y, 54, 40, keep ? GREEN : '#334155') + wave(mix.subarray(i * 4e4, i * 4e4 + 2e5), x + 5, y + 20, 45, 26, keep ? GREEN : '#64748b', { step: 3, sw: 1.8 }) + (keep ? '' : `<path d="M${x + 14} ${y + 8}l26 24m0-24l-26 24" stroke="${RED}" stroke-width="2.5"/>`); }
    g += text(553, 74, 'Many generations', { c: mid }) + text(553, 276, 'Most are rejected.') + arrow(652, 162, 684, 162, GREEN);
    [['voice', 'Voice', 'sung by the artist'], ['keys', 'Keys', 'kept from a generation'], ['bass', 'Bass', 'replayed'], ['snare', 'Drums', 'reprogrammed']].forEach(([k, n, how], i) => { const y = 88 + i * 48; g += box(694, y - 20, 196, 40, k === 'keys' ? GREEN : '#334155') + wave(waves[k], 702, y, 180, 30, COLOR[k]) + text(902, y - 1, n, { a: 'start', c: '#f1f5f9', b: 600 }) + text(902, y + 16, how, { a: 'start', c: mid, z: 14 }); });
    g += text(850, 282, 'The result is a session.') + text(850, 306, 'Any part can still be changed or replaced.', { c: mid });
    return svg(1100, 346, 'With one prompt, a person holds one finished file. With AI inside a production, a person rejects most generations, keeps one part, and holds a session of separate parts.', g, 860);
  }

  const api = { thesis, arrange, routing, release, mini, frequencies, occupancy, routes, leak, control, holding };
  if (typeof module === 'object') module.exports = api; else root.Figures = api;
})(typeof window === 'object' ? window : globalThis);
