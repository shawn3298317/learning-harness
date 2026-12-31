import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const E = createRequire(import.meta.url)('../artifacts/music-creation-mental-model/engine.js');

const sine = (f, amp, seconds = 5, phase = 0) => Float32Array.from({ length: E.SR * seconds }, (_, i) => amp * Math.sin(2 * Math.PI * f * i / E.SR + phase));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} got ${a}, wanted ${b} ± ${tol}`);
const finite = m => m.L.every(Number.isFinite) && m.R.every(Number.isFinite);

test('loudness meter reads the BS.1770 reference tone', () => {
  // A full-scale 997 Hz sine in one channel must read -3.01 LKFS
  near(E.lufs({ L: sine(997, 1), R: new Float32Array(E.SR * 5) }), -3.01, .05);
  const L = sine(997, .1); near(E.lufs({ L, R: L }), -20, .05);
});

test('true peak finds the crest between samples', () => {
  const L = sine(E.SR / 4, 1, 1, Math.PI / 4); // samples only reach 0.707
  near(E.truePeak({ L, R: L }), 0, .15);
});

test('Spotify gain follows the published example', () => {
  assert.equal(E.spotifyGain(-20, -5), 4); // lifted to -16, not -14
  assert.equal(E.spotifyGain(-8, -1), -6);
  assert.equal(E.spotifyGain(-16, -.5), 0);
});

test('correcting removes every timing and pitch error', () => {
  assert.ok(E.sung([0, 1, 2, 0], 0).some(n => Math.abs(n.ms) > 50));
  assert.ok(E.sung([0, 1, 2, 0], 1).every(n => n.ms === 0 && n.cents === 0));
});

test('limiter holds the ceiling and gets louder with push', () => {
  const m = E.level(E.mix(E.stems({ tune: 1 })), -18); let last = -99;
  for (const push of [0, 6, 12]) {
    const out = E.limit(m, push), l = E.lufs(out);
    assert.ok(finite(out)); assert.ok(l > last); last = l;
    assert.ok(E.db(out.L.reduce((p, v) => Math.max(p, Math.abs(v)), 0)) <= -1.29);
  }
});

test('separated voice carries the stated amount of bleed', () => {
  const s = E.stems({ tune: 1 }), m = E.bleed(s, 9); let a = 0, b = 0;
  s.voice.forEach((v, i) => { a += v * v; b += (m.L[i] - v) ** 2; });
  near(10 * Math.log10(a / b), 9, .01);
});

test('the multitrack edit removes only the bass; the filter also removes the kick', () => {
  const low = (m, x0, x1) => { const f = E.filter(m.L, 'low', 90); let e = 0; for (let i = E.at(x0); i < E.at(x1); i++) e += f[i] ** 2; return e; };
  const only = { voice: false, keys: false, snare: false, hats: false };
  const before = E.mix(E.stems({ tune: 1 }), only), edit = E.mix(E.stems({ tune: 1, edits: { dropBass: true } }), only), cut = E.cutLows(before);
  const kickOnly = E.mix(E.stems({ tune: 1 }), { ...only, bass: false });
  near(low(edit, 8.02, 8.4) / low(kickOnly, 8.02, 8.4), 1, .05);
  assert.ok(low(cut, 8.1, 8.4) < .1 * low(kickOnly, 8.1, 8.4));
});
