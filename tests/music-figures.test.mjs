import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), dir = '../artifacts/music-creation-mental-model/';
const E = require(dir + 'engine.js'), F = require(dir + 'figures.js');
const stems = E.stems({ picks: [0, 1, 0, 2], tune: 1 });

test('every drawn figure is complete and has a description', () => {
  for (const [name, s] of Object.entries({ thesis: F.thesis(stems), arrange: F.arrange(), routing: F.routing(), release: F.release(), frequencies: F.frequencies(stems, true), routes: F.routes(), leak: F.leak(stems, 9.4), control: F.control(), holding: F.holding(stems) })) {
    assert.match(s, /^<svg.*<\/svg>$/s, name); assert.match(s, /aria-label="[^"]{20,}"/, name); assert.doesNotMatch(s, /NaN|undefined|Infinity/, name);
  }
});

test('the frequency figure shows what its caption says about the mix', () => {
  const [raw, mixed] = [false, true].map(m => F.occupancy(stems, m)), VOICE = 0, KEYS = 1, avg = (r, a, b) => r.slice(a, b).reduce((x, y) => x + y) / (b - a);
  assert.ok(avg(mixed[VOICE], 12, 28) > avg(raw[VOICE], 12, 28) + 6, 'the voice gets stronger');
  assert.ok(avg(mixed[KEYS], 1, 8) < avg(raw[KEYS], 1, 8) - 6, 'the keys lose their low end');
});
