(() => {
  const E = window.Engine, F = window.Figures, $ = id => document.getElementById(id);
  const pressed = (box, i) => [...box.querySelectorAll('button')].forEach((b, k) => b.setAttribute('aria-pressed', k === i));

  /* ---------- player: one sound at a time ---------- */
  let ctx, now = null;
  function stop() {
    if (!now) return;
    const n = now; now = null; n.src.onended = null; n.src.stop(); n.btn.classList.remove('playing'); n.btn.setAttribute('aria-pressed', 'false'); n.head?.(null);
  }
  // make() returns {L, R}; opts: from/to in beats, loop, head(seconds or null)
  function play(btn, make, opts = {}) {
    const same = now?.btn === btn; stop(); if (same && !opts.restart) return;
    ctx ??= new AudioContext(); ctx.resume();
    const m = make(), buf = ctx.createBuffer(2, m.L.length, E.SR);
    buf.copyToChannel(m.L, 0); buf.copyToChannel(m.R, 1);
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = !!opts.loop; src.connect(ctx.destination);
    const a = opts.from == null ? 0 : E.at(opts.from) / E.SR, len = opts.to == null ? undefined : E.at(opts.to) / E.SR - a;
    const t0 = ctx.currentTime + .03; src.start(t0, a, len);
    now = { btn, src, head: opts.head }; const mine = now;
    btn.classList.add('playing'); btn.setAttribute('aria-pressed', 'true');
    src.onended = () => { if (now === mine) stop(); };
    if (opts.head) (function tick() { if (now !== mine) return; opts.head(Math.max(0, ctx.currentTime - t0) + a); requestAnimationFrame(tick); })();
  }
  const bind = (id, make, opts) => $(id).addEventListener('click', e => play(e.currentTarget, make, opts));

  /* ---------- chapter 1 ---------- */
  const STAGES = [
    ['Write', 'words, melody, chords', 'an idea', 'a song that works with one voice and one instrument, plus a rough recording called a demo', 'songwriters, often two or more working together', 'A song has two separate rights. The <b>composition</b> is the words and melody, and the <b>recording</b> is one performance of it. Writers should agree their shares, called splits, at this point.', 'This is the design document and the playable prototype. It is cheap to change, and expensive to have got wrong.'],
    ['Arrange', 'who plays what, and when', 'the demo', 'a plan with a fixed key, tempo and structure, and a list of parts to record', 'a producer, who runs the project much as a game director does', 'The producer decides how a verse should feel different from a chorus. The tempo is fixed now, because every later part is played against it.', 'This is greyboxing. The level has its shape and pacing, and placeholder art.'],
    ['Record', 'parts captured separately', 'the plan and a guide track', 'raw tracks for each part, with several attempts, or takes, of the voice', 'the singer, session musicians and a recording engineer', 'Players can be hired for a day or can record at home and send files. Parts are kept apart, with one microphone or room for each where possible, so that each can be changed later. Many modern songs replace some players with software instruments.', 'This is authoring source assets. A noisy room is baked in, like bad lighting in a texture scan.'],
    ['Edit', 'choose, tune, line up', 'raw takes', 'one clean performance of each part', 'an editor, the producer or an assistant', 'The best phrases from several takes are joined into one, which is called comping. <a href="https://www.soundonsound.com/techniques/vocal-comping-editing">Sound on Sound calls it</a> a technique used on almost every hit record. Pitch and timing are then corrected as far as the style wants.', 'This is motion-capture cleanup. You choose the best take, blend the joins and remove the jitter, and stop before the movement looks robotic.'],
    ['Mix', 'balance everything', 'clean parts, from a handful to more than a hundred', 'one stereo file with left and right channels', 'a mix engineer', 'The engineer sets the level, tone and position of each part, controls its swings in volume, and places it in a shared space. Related parts are grouped so they can be handled together.', 'This is scene assembly and lighting. Good assets can still look wrong together until one person balances them.'],
    ['Master', 'final polish and check', 'the stereo mix', 'the file that gets released, usually 24-bit', 'a mastering engineer, ideally someone who has not heard the song before', 'Small changes to overall tone and loudness help the song hold up beside others and across an album. A master cannot repair a poor mix, because the parts are already fused.', 'This is the release build and certification. You check it on every target device, and you no longer edit individual assets.'],
    ['Release', 'distributor, then Spotify', 'the master, cover art, credits and splits', 'a song page that listeners can play', 'a distributor or label, and the artist', 'Spotify tells artists to <a href="https://support.spotify.com/us/artists/article/getting-music-on-spotify/">work with a distributor</a>, which delivers the music and pays the royalties. Pitch the song to Spotify’s editors <a href="https://support.spotify.com/us/artists/article/pitching-music-to-playlist-editors/">at least seven days before release</a>, and it will also reach your followers’ Release Radar. A play counts <a href="https://support.spotify.com/us/artists/article/how-we-count-streams/">after 30 seconds</a>, and a track earns recording royalties only once it has <a href="https://support.spotify.com/us/artists/article/track-monetization-eligibility/">1,000 streams in the past 12 months</a>.', 'This is publishing through a store that accepts builds only from approved publishers. The metadata matters, because wrong credits send the money to the wrong person.'],
  ];
  // What each stage looks like: the small picture on its button, and the large figure with its caption
  const img = (n, w, h, alt) => `<img src="img/stage-${n}.jpg" width="${w}" height="${h}" alt="${alt}">`, thumb = n => img(n, 1, 1, ''), pinned = x => `<div class="pinned">${x}</div>`, drawn = x => `<div class="fig">${x}</div>`;
  const LOOK = [
    [thumb('write'), pinned(img('write', 792, 441, 'Illustration of a notebook with a pen, a metronome and an acoustic guitar')), 'Paper, a steady beat and one instrument are enough. If the song does not work here, later stages will not save it.'],
    [F.mini.arrange, drawn(F.arrange()), 'This example plan reads from left to right, like a level’s intensity curve. Parts are held back in the verses so that the chorus feels bigger.'],
    [thumb('rooms'), pinned(img('rooms', 822, 420, 'Floor plan of a studio, with a drum kit and a singer in rooms of their own, and amplifiers and guitars in the main room') + [['17%', '68%', 'The drums have their own room'], ['50%', '32%', 'Amplifiers'], ['56%', '86%', 'Guitars'], ['84%', '68%', 'The singer has a separate room']].map(([x, y, t]) => `<span style="left:${x};top:${y}">${t}</span>`).join('')), 'Walls stop the drums from reaching the singer’s microphone. That is how a real session gets clean parts, which splitting a finished song can only estimate.'],
    [thumb('pitch'), `<div class="pair">${pinned(img('comp', 832, 448, 'Editing screen with five takes. One boxed phrase from each take is copied into the bottom row, called the master comp'))}${pinned(img('pitch', 822, 448, 'Tuning screen with a piano on the left. Dashed curves wander around flat orange notes'))}</div>`, 'In the first screen, the boxed phrases become the bottom row. In the second, each oval is the note, and the dashed line is where the singer’s pitch really went.'],
    [F.mini.mix, drawn(F.routing()), 'Tracks join groups, and the groups join one stereo file. One control can then turn down all the drums, much like a parent object in a scene. This is a small example, and real sessions have many more tracks.'],
    [thumb('master'), pinned(img('master', 750, 426, 'Two needle meters, a waveform and a level meter with colored bars')), 'The meters show how loud the song is and how close it comes to the limit. The wave is now a single shape, because the parts are fused.'],
    [F.mini.release, drawn(F.release()), 'Money returns along the path that the credits describe. The songwriter’s share travels separately, through publishers and collecting societies.'],
  ];
  $('map').innerHTML = STAGES.map((s, i) => `<button><span class="pic" aria-hidden="true">${LOOK[i][0]}</span><b>${i + 1}. ${s[0]}</b><small>${s[1]}</small></button>`).join('');
  function showStage(i) {
    const [name, , input, out, who, what, view] = STAGES[i]; pressed($('map'), i);
    $('map-detail').innerHTML = `<div class="stage"><figure>${LOOK[i][1]}<figcaption>${LOOK[i][2]}</figcaption></figure><div><h3>${i + 1}. ${name}</h3><p>${what}</p><p><b>It starts from</b> ${input}.</p><p><b>It produces</b> ${out}.</p><p><b>It is done by</b> ${who}.</p><div class="view" style="margin:0"><h4>In game development (Claude’s view)</h4><p>${view}</p></div></div></div>`;
  }
  $('map').addEventListener('click', e => { const b = e.target.closest('button'); if (b) showStage([...$('map').children].indexOf(b)); });
  showStage(0);

  /* ---------- chapter 2 ---------- */
  const st = { step: 0, picks: [0, 0, 0, 0], tune: 1, mixed: true, mastered: true, on: {} };
  const LABEL = { voice: 'Voice', keys: 'Keys', bass: 'Bass', kick: 'Kick', snare: 'Snare', hats: 'Hats' };
  const MATCH = -19;
  const STEPS = [
    { t: 'Sketch', look: 'You hear only the voice and keys, exactly on the beat and in tune. This is the plan that later steps try to bring to life.', why: 'A weak song stays weak with a good production. Testing it with almost nothing around it is the cheapest check there is.', view: 'It is a greybox: enough to judge the idea, with nothing you would ship.' },
    { t: 'Record', look: 'The whole band is here, but the voice drifts off the note and off the beat, and the keys bury it. The hollow boxes show what was planned and the solid boxes show what was sung. Switch parts off to hear them alone.', why: 'Each part is captured on its own track. That separation is what makes every later step possible.', view: 'These are raw captures. The value lies in having the source files, and not in how they look today.' },
    { t: 'Choose takes', look: 'The singer recorded the song three times. For each phrase, pick the take you like best, then play the result. The numbers show how far each take is from the plan.', why: 'Hardly anyone sings a whole song perfectly once. Joining the best phrases keeps the feeling of a real performance.', view: 'It is best-of-N sampling with a human judge, applied phrase by phrase instead of to the whole song.' },
    { t: 'Tune and time', look: 'Move the slider and watch the solid boxes slide into the hollow ones. Compare 0% with 100%, and then try somewhere between.', why: 'Small errors distract listeners. Removing all of them can also remove the character, so many producers stop early on purpose.', view: 'It is smoothing motion capture. The last few percent often cost more life than they add polish.' },
    { t: 'Mix', look: 'Compare the two versions. In the mix, the voice comes forward, the keys lose their low rumble and spread to the sides, and the bass dips each time the kick drum hits.', why: 'Instruments compete for the same frequencies and the same headroom. The mix decides which part the listener should follow at each moment.', view: 'It is lighting. Nothing new enters the scene, and yet you finally know where to look.' },
    { t: 'Master', look: 'These two are not matched in loudness, because loudness is the change. The picture shows the wave before and after.', why: 'The song has to sit beside others at a similar level. The next chapter shows how far this can go before it hurts.', view: 'It is the release build. From here on, you hold one file, and the parts can no longer be reached.' },
  ];
  $('steps').innerHTML = STEPS.map((s, i) => `<button>${i + 1}. ${s.t}</button>`).join('');
  const effTune = () => st.step === 0 ? 1 : st.step < 3 ? 0 : st.tune;
  const effPicks = () => st.step === 0 ? [0, 0, 0, 0] : st.step === 1 ? [0, 0, 0, 0] : st.picks;
  const parts = () => E.stems({ picks: effPicks(), tune: effTune() });
  function studioSound() {
    const s = parts();
    if (st.step === 0) return E.level(E.rawMix({ ...s, voice: s.voice.map(v => v * 1.6) }, { bass: false, kick: false, snare: false, hats: false }), MATCH);
    if (st.step === 5) return master(st.mastered);
    // Match the full mix once, so muting a part does not turn the others up
    const f = st.step === 4 && st.mixed ? E.mix : E.rawMix;
    return E.gain(f(s, st.on), MATCH - E.lufs(f(s)));
  }
  const master = done => { const m = E.level(E.mix(parts()), -18); return done ? E.limit(m, 5) : m; };

  const X0 = 64, X1 = 910, SEC = E.BEATS * E.BEAT, px = t => X0 + (t - E.LEAD_IN) / SEC * (X1 - X0), bx = beat => X0 + beat / E.BEATS * (X1 - X0);
  function timeline() {
    const tune = effTune(), notes = E.sung(effPicks(), tune), py = m => 178 - (m - 64) * 11, show = k => st.step === 0 ? k === 'voice' || k === 'keys' : true, dim = k => st.on[k] === false && st.step ? .15 : 1;
    let g = '';
    for (let b = 0; b <= 16; b++) g += `<line x1="${bx(b)}" x2="${bx(b)}" y1="26" y2="330" stroke="${b % 4 ? '#1a2538' : '#3b4a63'}"/>`;
    for (let b = 0; b < 4; b++) g += `<text x="${bx(b * 4) + 5}" y="18">Bar ${b + 1}</text>`;
    g += `<text x="8" y="106">Voice</text>` + notes.map(n => {
      const w = bx(n.len) - bx(0) - 3, y = py(n.midi);
      return `<rect x="${bx(n.beat)}" y="${y - 7}" width="${w}" height="14" rx="4" fill="none" stroke="#64748b" stroke-dasharray="3 3"/>
      <rect x="${bx(n.beat) + n.ms / 1000 / SEC * (X1 - X0)}" y="${y - 6 - n.cents / 100 * 11}" width="${w}" height="12" rx="4" fill="#38bdf8" opacity="${.8 * dim('voice')}"/>`;
    }).join('');
    const lane = (k, y, hits, color) => { g += `<text x="8" y="${y + 4}" opacity="${show(k) ? 1 : .35}">${LABEL[k]}</text>`; if (show(k)) g += hits.map(([b, l]) => `<rect x="${bx(b)}" y="${y - 6}" width="${Math.max(4, bx(l) - bx(0) - 3)}" height="12" rx="3" fill="${color}" opacity="${dim(k)}"/>`).join(''); };
    const bars = f => [0, 1, 2, 3].flatMap(b => f.map(([x, l]) => [b * 4 + x, l]));
    lane('keys', 212, bars([[0, 2.4], [2.5, 1.4]]), '#a78bfa'); lane('bass', 238, bars([[0, 1.4], [1.5, .9], [2.5, 1.4]]), '#fb923c');
    lane('kick', 264, bars([[0, 0], [2.5, 0]]), '#f472b6'); lane('snare', 290, bars([[1, 0], [3, 0]]), '#facc15'); lane('hats', 316, Array.from({ length: 32 }, (_, i) => [i / 2, 0]), '#94a3b8');
    return `<svg viewBox="0 0 920 340" role="img" aria-label="Timeline of the four bars, with planned and sung notes for the voice">${g}<line id="head" x1="0" x2="0" y1="26" y2="330" stroke="#fff" stroke-width="2" visibility="hidden"/></svg>`;
  }
  function wavePath(x, y, h, g = 1) { let d = ''; const n = 420, w = Math.floor(x.length / n); for (let i = 0; i < n; i++) { let p = 0; for (let j = i * w; j < (i + 1) * w; j++) p = Math.max(p, Math.abs(x[j])); const X = X0 + i / n * (X1 - X0); p = Math.max(.5, Math.min(1, p * g) * h); d += `M${X.toFixed(1)} ${(y - p).toFixed(1)}V${(y + p).toFixed(1)}`; } return d; }
  function masterFig() {
    const a = master(false), b = master(true), row = (m, y, name, c) => `<text x="8" y="${y - 62}">${name}: ${E.lufs(m).toFixed(1)} LUFS</text><line x1="${X0}" x2="${X1}" y1="${y - 55}" y2="${y - 55}" stroke="#475569" stroke-dasharray="4 4"/><path d="${wavePath(m.L, y, 55)}" stroke="${c}" stroke-width="1.6"/>`;
    return `<svg viewBox="0 0 920 340" role="img" aria-label="Waveform before and after mastering">${row(a, 98, 'Before', '#64748b')}${row(b, 262, 'After', '#38bdf8')}<text x="912" y="36" text-anchor="end">Dashed line: the maximum level</text><line id="head" y1="26" y2="330" stroke="#fff" stroke-width="2" visibility="hidden"/></svg>`;
  }
  // The waveform starts at 0 s, while the timeline starts at the lead-in
  const head = t => { const h = $('head'); if (!h) return; const x = st.step === 5 ? X0 + t / (E.N / E.SR) * (X1 - X0) : px(t); h.setAttribute('visibility', t == null || x > X1 || x < X0 ? 'hidden' : 'visible'); if (t != null) { h.setAttribute('x1', x); h.setAttribute('x2', x); } };
  const drawStudio = () => { $('studio-fig').innerHTML = st.step === 5 ? masterFig() : timeline(); };
  const late = v => v === 0 ? 'on time' : `${Math.abs(v)} ms ${v > 0 ? 'late' : 'early'}`, sharp = v => v === 0 ? 'in tune' : `${Math.abs(v)} cents ${v > 0 ? 'sharp' : 'flat'}`;

  function replay() { const b = $('p-studio'); if (now?.btn === b) play(b, studioSound, { head, restart: true }); }
  const drawFreq = () => { $('freq-fig').innerHTML = F.frequencies(clean(), st.mixed); };
  function renderStudio() {
    if (now?.head) stop();
    pressed($('steps'), st.step); const s = STEPS[st.step], box = $('studio-ctl'); let c = '';
    if (st.step === 2) c += `<div class="fig" style="margin-top:1rem"><div class="comp" id="comp">${E.TAKES.map((t, i) => `<span>Take ${i + 1}</span>` + t.map((p, k) => `<button data-t="${i}" data-p="${k}" aria-pressed="${st.picks[k] === i}">Phrase ${k + 1}<br>${late(p.ms)}<br>${sharp(p.cents)}</button>`).join('')).join('')}</div></div>`;
    if (st.step === 3) c += `<label class="ctl" style="margin-top:1rem">Correction <input type="range" id="tune" min="0" max="100" step="5" value="${st.tune * 100}"><output id="tune-out">${Math.round(st.tune * 100)}%</output></label>`;
    if (st.step === 4) c += `<div class="row gap" id="ab" role="group" aria-label="Version"><button aria-pressed="${!st.mixed}">Unmixed</button><button aria-pressed="${st.mixed}">Mixed</button></div><figure><div class="fig" id="freq-fig"></div><figcaption>This shows which notes and tones each part fills, measured from the sound you hear. Brighter means stronger. Switch versions and watch the voice brighten while the keys give up their low end, which leaves that space to the bass and kick.</figcaption></figure>`;
    if (st.step === 5) c += `<div class="row gap" id="ab" role="group" aria-label="Version"><button aria-pressed="${!st.mastered}">Before mastering</button><button aria-pressed="${st.mastered}">After mastering</button></div>`;
    c += `<div class="row gap"><button class="play" id="p-studio">Play this step</button></div>`;
    if (st.step === 1 || st.step === 4) c += `<div class="row" id="mutes" role="group" aria-label="Parts that play"><span class="note">Parts that play:</span>${E.NAMES.map(k => `<button data-k="${k}" aria-pressed="${st.on[k] !== false}">${LABEL[k]}</button>`).join('')}</div>`;
    box.innerHTML = c; drawStudio(); if (st.step === 4) drawFreq();
    $('studio-text').innerHTML = `<h3>${st.step + 1}. ${s.t}</h3><h4>What to listen for</h4><p>${s.look}</p><h4>Why this step exists</h4><p>${s.why}</p><div class="view"><h4>In your terms (Claude’s view)</h4><p>${s.view}</p></div><div class="row"><button data-go="-1" ${st.step ? '' : 'disabled'}>Previous step</button><button data-go="1" ${st.step < 5 ? '' : 'disabled'}>Next step</button></div>`;
    $('p-studio').addEventListener('click', e => play(e.currentTarget, studioSound, { head }));
    $('comp')?.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; st.picks[b.dataset.p] = +b.dataset.t; $('comp').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', st.picks[x.dataset.p] === +x.dataset.t)); drawStudio(); replay(); });
    $('tune')?.addEventListener('input', e => { st.tune = e.target.value / 100; $('tune-out').textContent = `${e.target.value}%`; drawStudio(); });
    $('tune')?.addEventListener('change', replay);
    $('ab')?.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = [...$('ab').children].indexOf(b); pressed($('ab'), i); if (st.step === 4) { st.mixed = !!i; drawFreq(); } else st.mastered = !!i; replay(); });
    $('mutes')?.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const on = st.on[b.dataset.k] === false; st.on[b.dataset.k] = on; b.setAttribute('aria-pressed', on); drawStudio(); replay(); });
  }
  $('steps').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { st.step = [...$('steps').children].indexOf(b); st.on = {}; renderStudio(); } });
  $('studio-text').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; const go = b.dataset.go; st.step += +go; st.on = {}; renderStudio(); const q = d => $('studio-text').querySelector(`[data-go="${d}"]`); (q(go).disabled ? q(-go) : q(go)).focus({ preventScroll: true }); });
  renderStudio();

  /* ---------- chapter 3 ---------- */
  const clean = () => E.stems({ picks: [0, 1, 0, 2], tune: 1 });
  let base, gentle, yours;
  const signed = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)} dB`, neg = v => v.toFixed(1).replace('-', '−');
  function cutMaster(push) { const file = E.limit(base, push), l = E.lufs(file), tp = E.truePeak(file), g = +E.spotifyGain(l, tp).toFixed(1); return { file, l, tp, g, played: E.gain(file, g) }; }
  function drawWave() {
    const c = $('wave').getContext('2d'); c.clearRect(0, 0, 1100, 260);
    [[gentle, 70, '#94a3b8', 'Gentle master, as Spotify plays it'], [yours, 200, '#38bdf8', 'Your master, as Spotify plays it']].forEach(([m, y, col, name]) => {
      c.fillStyle = col; const n = 540, w = Math.floor(m.file.L.length / n);
      for (let i = 0; i < n; i++) { let p = 0; for (let j = i * w; j < (i + 1) * w; j++) p = Math.max(p, Math.abs(m.played.L[j])); const h = Math.max(1, p * 50); c.fillRect(10 + i * 2, y - h, 1.5, 2 * h); }
      c.font = '15px Inter, system-ui, sans-serif'; c.fillText(name, 10, y - 54);
    });
  }
  function loud() {
    base ??= E.level(E.mix(clean()), -18); gentle ??= cutMaster(4); const v = +$('push').value; yours = cutMaster(v);
    $('push-out').textContent = `+${v} dB`; $('n-lufs').textContent = `${neg(yours.l)} LUFS`; $('n-tp').textContent = `${neg(yours.tp)} dB`; $('n-gain').textContent = signed(yours.g); $('n-red').textContent = `${yours.file.reduction.toFixed(1)} dB`;
    drawWave();
    $('loud-say').textContent = yours.g < -.5
      ? `Your file is ${(yours.l - gentle.l).toFixed(1)} dB louder than the gentle master, and Spotify turns it down by ${Math.abs(yours.g).toFixed(1)} dB. Both now play at about the same loudness, but the drum peaks in yours are shorter. That is the price of the push.`
      : `Your file is close to or below Spotify’s level, so its peaks survive and Spotify changes it by ${Math.abs(yours.g).toFixed(1)} dB. Push harder to see the cost.`;
  }
  let timer; $('push').addEventListener('input', () => { $('push-out').textContent = `+${$('push').value} dB`; clearTimeout(timer); timer = setTimeout(() => { if ([$('p-yours'), $('p-file')].includes(now?.btn)) stop(); loud(); }, 90); });
  bind('p-gentle', () => gentle.played); bind('p-yours', () => yours.played); bind('p-file', () => yours.file);

  /* ---------- chapter 4 ---------- */
  const R = { s: ['same', 'Stays'], c: ['changed', 'Changes'], g: ['gone', 'Disappears'], n: ['new', 'New work'] };
  const ROUTES = [
    ['Write the lyric and melody', 'c', 'The model can write both, or you can supply the words.', 's', 'This still matters most, and it is also where human authorship starts.'],
    ['Arrange the parts', 'c', 'You describe a style and the model decides.', 'c', 'You audition several generated arrangements in minutes and keep the ideas you like.'],
    ['Hire players and record them', 'g', 'Nobody plays.', 'c', 'You hire for the parts that need a person, which are often the lead voice and one main instrument.'],
    ['Choose the best takes', 'c', 'You choose between whole songs instead of phrases.', 's', 'You choose between generations, and then between takes of the real singer.'],
    ['Split and clean the generated audio', 'g', 'You skip it.', 'n', 'You separate the parts, remove leaks and artifacts, and line everything up with the tempo grid.'],
    ['Replace weak parts', 'g', 'You can only generate again.', 'n', 'You mute what does not work, then replay or reprogram it.'],
    ['Tune, time and mix', 'g', 'They are baked into the file.', 's', 'The work is the same, with the added job of making generated and recorded parts sound like one room.'],
    ['Master', 'c', 'Automatic mastering can adjust loudness, but it cannot rebalance the parts.', 's', 'The work is the same.'],
    ['Deliver through a distributor', 's', 'The work is the same, and Spotify offers an optional AI credit for each role.', 's', 'The work is the same. You credit AI only for the roles where it was used.'],
    ['Keep a record of who made what', 'n', 'There is little to record beyond prompts.', 'n', 'You save sessions and drafts. Suno added a shareable “Liner Notes” record on 28 December 2026.'],
  ];
  $('routes').innerHTML = `<thead><tr><th>Step</th><th>The prompt is the release</th><th>Generate, then rebuild</th></tr></thead><tbody>${ROUTES.map(([n, a, at, b, bt]) => `<tr><th>${n}</th><td><span class="st ${R[a][0]}">${R[a][1]}</span>${at}</td><td><span class="st ${R[b][0]}">${R[b][1]}</span>${bt}</td></tr>`).join('')}</tbody>`;
  const sdr = () => +$('sdr').value, setSdr = v => { if (v != null) $('sdr').value = v; $('sdr-out').textContent = `${sdr().toFixed(1)} dB`; $('leak-fig').innerHTML = F.leak(clean(), sdr()); };
  $('sdr').addEventListener('input', () => { if ([$('p-sep'), $('p-back')].includes(now?.btn)) stop(); setSdr(); }); $('sdr-a').onclick = () => { stop(); setSdr(9.4); }; $('sdr-b').onclick = () => { stop(); setSdr(12.7); }; $('routes-fig').innerHTML = F.routes(); $('control-fig').innerHTML = F.control();
  bind('p-sep', () => E.level(E.bleed(clean(), sdr()), MATCH)); bind('p-true', () => { const v = clean().voice; return E.level({ L: v, R: v }, MATCH); });
  bind('p-back', () => E.level(E.mix({ ...clean(), voice: E.bleed(clean(), sdr()).L }), MATCH));

  /* ---------- chapter 5 ---------- */
  const NOTE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  function readPattern() {
    const errs = [], drum = (id, n) => { const v = $(id).value.trim().toLowerCase(); if (!/^[x.]{16}$/.test(v)) errs.push(`${n} needs 16 characters, using only x and dots.`); return v; };
    const p = { kick: drum('pk', 'Kick'), snare: drum('ps', 'Snare'), hat: drum('ph', 'Hats') }, names = $('pb').value.trim().toLowerCase().split(/\s+/);
    if (names.length !== 8 || names.some(n => !/^(\.|[a-g]#?[1-3])$/.test(n))) errs.push('Bass needs eight entries, such as a1, c#2 or a dot.');
    p.bass = names.map(n => n === '.' ? null : NOTE[n[0]] + (n.includes('#') ? 1 : 0) + 12 * (+n.slice(-1) + 1)); p.names = names; p.errs = errs; return p;
  }
  function showPattern() {
    const p = readPattern(), d = (s, n) => `s("${[...s].map(c => c === 'x' ? n : '~').join(' ')}")`; $('pat-err').textContent = p.errs.join(' '); $('p-pat').disabled = p.errs.length > 0; if (p.errs.length) return;
    $('strudel').textContent = `setcpm(${E.BPM}/4)\nstack(\n  ${d(p.kick, 'bd')},\n  ${d(p.snare, 'sd')},\n  ${d(p.hat, 'hh')},\n  note("${p.names.map(n => n === '.' ? '~' : n).join(' ')}")\n    .s("sawtooth").lpf(400)\n)`;
  }
  ['pk', 'ps', 'ph', 'pb'].forEach(id => $(id).addEventListener('input', () => { showPattern(); if (now?.btn === $('p-pat') && $('p-pat').disabled) stop(); })); showPattern();
  bind('p-pat', () => E.level(E.pattern(readPattern()), -18), { loop: true });

  /* ---------- chapter 7 ---------- */
  const bars = (id, rows, top, tick, unit = '') => { $(id).innerHTML = rows.map(([n, v, label]) => `<div class="bar"><span>${n}</span><div class="trk"><i style="width:${v / top * 100}%"></i>${tick ? `<u style="left:${tick / top * 100}%"></u>` : ''}</div><output>${label ?? v + unit}</output></div>`).join(''); };
  bars('b-listen', [['Two unrelated songs', 53], ['Two similar songs', 66], ['Two similar songs with lyrics', 75]], 100, 50, '%');
  bars('b-expert', [['Voice', 7.28], ['Instruments', 7.13], ['Arrangement', 7.11], ['Mixing', 6.96], ['Structure', 6.81], ['Melody', 6.80, '6.80'], ['Musicality', 5.96]], 10);
  bars('b-deezer', [['Share of new uploads', 50, '>50%'], ['Share of streams', 3, '1–3%']], 100);
  const EDIT = { from: 4, to: 14 }, take = edits => E.stems({ picks: [0, 1, 0, 2], tune: 1, edits });
  const fixed = m => E.gain(m, MATCH - E.lufs(E.mix(take({}))));
  bind('p-orig', () => fixed(E.mix(take({}))), EDIT); bind('p-multi', () => fixed(E.mix(take({ dropBass: true, snareMs: 15 }))), EDIT); bind('p-bounce', () => fixed(E.cutLows(E.mix(take({})))), EDIT);

  const NEEDS = {
    close: ['People will listen closely, as the main event', 'Listeners did better than guessing when songs were similar, and overall musicality is the weakest expert score. Generate many versions, and expect to rewrite the words and re-sing the lead.'],
    exact: ['Someone will ask for exact changes', 'A finished file cannot take a precise edit. Rebuild it as a session with separate parts before you show it to anyone.'],
    match: ['Several songs must share one voice and sound', 'Separate prompts can drift apart. Suno offers voice cloning and custom models for this, but no independent test of consistency turned up. A real singer and a saved session are the safer choice.'],
    stems: ['Clean separate parts must be delivered', 'Split parts can leak or be regenerated. Record or program the parts that will be heard alone.'],
    own: ['You need to own it and stop others from copying it', 'A prompt alone does not make you the author under United States guidance. Write, perform and arrange enough yourself, and keep the evidence.'],
  };
  const JOBS = [['Background study music', []], ['Podcast intro', []], ['Demo to explain an idea', []], ['Your own single', ['close', 'own']], ['Ad with a picky client', ['exact', 'own']], ['Film cue', ['exact', 'stems', 'own']], ['Ten-song album', ['close', 'match', 'own']]];
  $('needs').innerHTML = Object.entries(NEEDS).map(([k, v]) => `<label><input type="checkbox" value="${k}">${v[0]}</label>`).join('');
  const SHORT = { close: 'Close listening', exact: 'Exact changes', match: 'Songs that match', stems: 'Separate parts', own: 'Ownership' };
  function judge(needs) {
    const has = k => needs.includes(k);
    return !needs.length ? ['var(--green)', 'One prompt is a reasonable choice'] : has('exact') || has('stems') ? ['var(--red)', 'One prompt is the wrong starting point for the final version'] : has('own') || has('match') ? ['var(--red)', 'One prompt is not enough'] : ['var(--amber)', 'One prompt might work, with worse odds'];
  }
  $('jobs').innerHTML = `<thead><tr><th>Job</th>${Object.values(SHORT).map(v => `<th>${v}</th>`).join('')}<th>Verdict</th></tr></thead><tbody>${JOBS.map(([n, needs]) => { const [c, h] = judge(needs); return `<tr><th><button>${n}</button></th>${Object.keys(SHORT).map(k => `<td>${needs.includes(k) ? '<i class="dot"></i><span class="sr">Needed</span>' : '<span class="sr">Not needed</span>'}</td>`).join('')}<td style="color:${c}">${h}</td></tr>`; }).join('')}</tbody>`;
  const boxes = [...$('needs').querySelectorAll('input')];
  function verdict() {
    const on = boxes.filter(b => b.checked).map(b => b.value), has = k => on.includes(k);
    const [c, h] = judge(on);
    $('verdict').style.setProperty('--c', c);
    $('verdict').innerHTML = `<h3>${h}</h3>${on.length ? `<ul>${on.map(k => `<li>${NEEDS[k][1]}</li>`).join('')}</ul>${has('exact') || has('stems') || has('match') ? '<p>A generated song can still be useful as the sketch that you rebuild from.</p>' : ''}` : '<p>Nobody needs to edit it, own it exclusively or listen closely. Generate several versions and keep the best one. Check that your plan allows the use you have in mind.</p>'}`;
  }
  $('jobs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = [...$('jobs').querySelectorAll('button')].indexOf(b); pressed($('jobs'), i); boxes.forEach(x => { x.checked = JOBS[i][1].includes(x.value); }); verdict(); });
  $('needs').addEventListener('change', () => { pressed($('jobs'), -1); verdict(); });
  pressed($('jobs'), 0); verdict();

  /* ---------- chapter 8 ---------- */
  const a = (u, t) => `<a href="${u}">${t}</a>`, SP = 'https://support.spotify.com/us/artists/article/';
  const CLAIMS = [
    ['Spotify requires −14 LUFS.', 'c', 'Partly right', `It is ${a(SP + 'loudness-normalization/', 'Spotify’s recommendation')} and its default playback level. Louder masters are accepted and turned down.`],
    ['Spotify alters your file to change its loudness.', 'g', 'Wrong', `The change is ${a(SP + 'loudness-normalization/', 'applied during playback')}, and the web player does not apply it.`],
    ['Listeners hear only compressed audio.', 'g', 'Out of date', `Spotify now supports ${a(SP + 'audio-file-formats/', 'lossless playback up to 24-bit, 44.1 kHz')} and prefers FLAC files from distributors.`],
    ['AI disclosure is mandatory on Spotify.', 'g', 'Wrong today', `${a(SP + 'ai-credits/', 'AI credits are optional')}, in beta, and available only through some distributors. Spotify says the approach will keep changing. DistroKid ${a('https://www.digitalmusicnews.com/2026/05/14/distrokid-ai-credit-disclosure-what-it-looks-like/', 'asks about AI use at upload')}.`],
    ['Editing AI output makes the song fully yours.', 'g', 'Wrong', `In the United States, protection ${a('https://www.copyright.gov/ai/Copyright-and-Artificial-Intelligence-Part-2-Copyrightability-Report.pdf', 'covers the human contribution')} and not the generated material.`],
    ['Musicians cannot work with more than 10 ms of delay.', 'c', 'Too simple', `A listening study found ${a('https://aes2.org/publications/elibrary-page/?id=14256', 'acceptable delay from 42 ms to possibly under 1.4 ms')}, depending on the instrument and the type of monitor. Only the abstract was read.`],
    ['Suno Bridge works with any DAW.', 'g', 'Wrong today', `The beta supports ${a('https://suno.com/bridge', 'Ableton Live 12 on a Mac')} and needs a Premier plan.`],
    ['You must submit two to four weeks early.', 'c', 'Partly right', `Spotify names ${a(SP + 'pitching-music-to-playlist-editors/', 'seven days before release')} for Release Radar. Extra time helps if the distributor finds a problem.`],
    ['Lo-fi beats are 85% to 95% one-shottable.', 'c', 'No source found', 'No study found measures this. Chapter 7 uses separate tests instead of one percentage.'],
    ['90% of indie music on Spotify is made with an AI hybrid workflow.', 'c', 'No source found', `Surveys show ${a('https://www.sonarworks.com/blog/research/future-music-production-human-producer-survey-2026', 'selective use for particular tasks')}, which is a different claim.`],
  ];
  $('claims').innerHTML = CLAIMS.map(([q, k, f, t]) => `<tr><td><b>${q}</b></td><td class="${R[k][0]}">${f}</td><td>${t}</td></tr>`).join('');

  /* ---------- navigation, and slow work after first paint ---------- */
  const links = [...document.querySelectorAll('nav a')], secs = links.map(l => document.querySelector(l.getAttribute('href')));
  const spy = () => { const i = secs.findLastIndex(s => s.getBoundingClientRect().top < innerHeight * .4); links.forEach((l, k) => { l.classList.toggle('on', k === i); k === i ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'); }); };
  addEventListener('scroll', spy, { passive: true }); spy();
  setTimeout(() => { loud(); $('thesis-fig').innerHTML = F.thesis(clean()); $('hold-fig').innerHTML = F.holding(clean()); setSdr(); }, 30);
})();
