import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { buildIndex } from '../build-index.mjs';

const repoRoot = join(import.meta.dirname, '..');

function loadReviewCore() {
  let core = null;
  const code = readFileSync(join(repoRoot, 'artifacts/review.js'), 'utf8');
  const ctx = vm.createContext({
    __LH_REVIEW_HOOK__: (api) => { core = api; },
    CSS: { escape: (s) => String(s).replace(/[^a-zA-Z0-9_-]/g, '\\$&') },
  });
  vm.runInContext(code, ctx);
  assert.ok(core, 'review.js must expose ReviewCore to the test hook');
  return core;
}

// Minimal DOM node helper for pure unit tests of capture & selector logic.
function makeEl(tag, { id = '', classes = [], attrs = {}, text = '', children = [], value = '', checked = false } = {}) {
  const el = {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    id,
    className: classes.join(' '),
    classList: {
      contains: (c) => classes.includes(c),
      [Symbol.iterator]: () => classes[Symbol.iterator](),
    },
    attrs: { ...attrs },
    value,
    checked,
    type: attrs.type || '',
    name: attrs.name || '',
    parentElement: null,
    children: [],
    childNodes: [],
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    matches(sel) {
      return sel.split(',').some((part) => {
        const s = part.trim();
        const attrMatch = s.match(/^([a-z0-9-]*)?\[([^\]=]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]*)))?\]$/i);
        if (attrMatch) {
          const [, tagPart, key, v1, v2, v3] = attrMatch;
          if (tagPart && tag.toLowerCase() !== tagPart.toLowerCase()) return false;
          const actual = this.getAttribute(key);
          const expected = v1 ?? v2 ?? v3;
          return expected === undefined ? actual !== null : actual === expected;
        }
        if (s.startsWith('.')) return classes.includes(s.slice(1));
        return tag.toLowerCase() === s.toLowerCase();
      });
    },
    closest(sel) {
      let cur = this;
      while (cur) {
        if (cur.matches(sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    get previousElementSibling() {
      if (!this.parentElement) return null;
      const idx = this.parentElement.children.indexOf(this);
      return idx > 0 ? this.parentElement.children[idx - 1] : null;
    },
    get textContent() {
      return this.childNodes.map((n) => (n.nodeType === 3 ? n.nodeValue : n.textContent)).join('');
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    querySelectorAll(sel) {
      const results = [];
      const directChild = sel.startsWith(':scope > ');
      const effectiveSel = directChild ? sel.slice(':scope > '.length) : sel;
      const visit = (node, depth) => {
        for (const child of node.children) {
          if (child.matches(effectiveSel)) results.push(child);
          if (!directChild) visit(child, depth + 1);
        }
      };
      visit(this, 0);
      return results;
    },
  };

  if (text) el.childNodes.push({ nodeType: 3, nodeValue: text });
  for (const child of children) {
    if (typeof child === 'string') {
      el.childNodes.push({ nodeType: 3, nodeValue: child });
    } else {
      child.parentElement = el;
      el.children.push(child);
      el.childNodes.push(child);
    }
  }
  return el;
}

test('build-index.mjs allows artifacts/review.js, injects it in index.html, and enforces it on artifacts', () => {
  // Intent: LEH-5 build contract + captain standing rule to enforce contracts in code.
  const out = execFileSync(process.execPath, [join(repoRoot, 'build-index.mjs')], { encoding: 'utf8' });
  assert.equal(out, '');
  const indexHtml = readFileSync(join(repoRoot, 'artifacts/index.html'), 'utf8');
  assert.match(indexHtml, /<script src="\/review\.js" defer><\/script><\/body>/);

  const tmp = mkdtempSync(join(tmpdir(), 'lh-build-test-'));
  try {
    writeFileSync(join(tmp, 'review.js'), '// review');
    mkdirSync(join(tmp, 'missing-script'));
    writeFileSync(
      join(tmp, 'missing-script/index.html'),
      '<!DOCTYPE html><html><head><title>Test</title><meta name="description" content="Desc"></head><body><p>Hi</p></body></html>'
    );
    assert.throws(
      () => buildIndex(tmp),
      /artifacts\/missing-script: index\.html must include <script src="\/review\.js" defer><\/script>/
    );

    writeFileSync(
      join(tmp, 'missing-script/index.html'),
      '<!DOCTYPE html><html><head><title>Test</title><meta name="description" content="Desc"></head><body><p>Hi</p><script src="/review.js" defer></script></body></html>'
    );
    const built = buildIndex(tmp);
    assert.equal(built.length, 1);
    assert.equal(built[0].slug, 'missing-script');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test('review.js normalizes pathname across #ch hashes and maps routes to repo files', () => {
  // Intent: captain ask for copy/paste friendly Markdown with repo path and single bucket across #ch navigation.
  const core = loadReviewCore();
  assert.equal(core.normalizePathname('/game-dev-mental-model/index.html#ch2'), '/game-dev-mental-model/');
  assert.equal(core.normalizePathname('/game-dev-mental-model#ch7'), '/game-dev-mental-model/');
  assert.equal(core.normalizePathname('/'), '/');
  assert.equal(core.notesStorageKey('/game-dev-mental-model/#ch2'), 'lh-review:notes:/game-dev-mental-model/');
  assert.equal(core.repoFileForRoute('/game-dev-mental-model/'), 'artifacts/game-dev-mental-model/index.html');
  assert.equal(core.repoFileForRoute('/'), 'build-index.mjs');
});

test('review.js snaps SVG primitives to #frame-lanes and preserves spaces across child spans', () => {
  // Intent: captain ask to quote specific visual components cleanly instead of raw SVG primitives.
  const core = loadReviewCore();
  const rect = makeEl('rect');
  const svg = makeEl('svg', {
    attrs: { 'aria-label': 'Three frames overlapping on a CPU lane and a GPU lane, with a deadline every 8.33 milliseconds' },
    children: [rect],
  });
  const frameLanes = makeEl('div', { id: 'frame-lanes', children: [svg] });

  const snapped = core.snapToSemanticTarget(rect);
  assert.equal(snapped.target, frameLanes);
  assert.equal(snapped.clickedTag, 'rect');
  assert.equal(core.describeComponentKind(frameLanes), 'SVG diagram');
  assert.equal(core.buildSelector(frameLanes), '#frame-lanes');
  assert.equal(core.extractAriaLabel(frameLanes), 'Three frames overlapping on a CPU lane and a GPU lane, with a deadline every 8.33 milliseconds');

  const row = makeEl('div', {
    classes: ['hb-row'],
    children: [makeEl('span', { text: 'Complete content' }), makeEl('span', { text: '21/30' })],
  });
  assert.equal(core.extractCleanText(row), 'Complete content 21/30');
});

test('review.js captures active tabs, FPS pills, slider values, and formats agent Markdown', () => {
  // Intent: captain ask for precise component, quote, active view, and Markdown copy output.
  const core = loadReviewCore();
  const cpuOut = makeEl('output', { id: 'cpu-out', text: '11.0 ms' });
  const cpuIn = makeEl('input', { id: 'cpu-ms', attrs: { type: 'range' }, value: '11' });
  const cpuLabel = makeEl('label', { attrs: { for: 'cpu-ms' }, children: ['CPU work ', cpuIn, cpuOut] });

  const fps60 = makeEl('button', { classes: ['text-slate-400'], text: '60 FPS (16.67ms)' });
  const fps120 = makeEl('button', { classes: ['pill-cyan'], text: '120 FPS (8.33ms)' });
  const fpsSwitcher = makeEl('div', { id: 'fps-switcher', children: [fps60, fps120] });

  const svg = makeEl('svg', { attrs: { 'aria-label': 'Three frames overlapping on a CPU lane and a GPU lane' } });
  const frameLanes = makeEl('div', { id: 'frame-lanes', children: [svg] });
  const card = makeEl('div', { classes: ['schematic-card'], children: [cpuLabel, frameLanes] });

  const ch3 = makeEl('section', {
    id: 'ch3',
    children: [
      makeEl('div', {
        children: [
          makeEl('div', { text: 'Chapter 03' }),
          makeEl('h2', { text: 'The 16.6ms Frame Budget & Real-Time Proxies' }),
        ],
      }),
      fpsSwitcher,
      card,
    ],
  });

  const view = core.captureViewState(frameLanes);
  assert.equal(view.sectionId, 'ch3');
  assert.equal(view.sectionTitle, 'Chapter 03: The 16.6ms Frame Budget & Real-Time Proxies');
  assert.deepEqual([...view.triggers], ['120 FPS (8.33ms)']);
  assert.deepEqual([...view.controls], ['CPU work=11.0 ms']);

  const md = core.formatMarkdown([
    {
      componentKind: 'SVG diagram',
      clickedTag: 'rect',
      selector: '#frame-lanes',
      ariaLabel: 'Three frames overlapping on a CPU lane and a GPU lane',
      text: 'CPU GPU 8.3 ms',
      view,
      comment: 'Label the 2.7 ms overrun directly on Frame 1.',
    },
    {
      componentKind: '<p>',
      selector: '#ch2-step-detail > p.fig-warn',
      quote: 'The picture\'s own "root bone" pointer is wrong.',
      prefix: 'hangs from it.',
      suffix: ' It lands on the spine',
      view: {
        sectionId: 'ch2',
        sectionTitle: 'Chapter 02: How a character becomes a game asset',
        subheading: 'What to look for',
        triggers: ['4. Rigging'],
        controls: [],
      },
      comment: 'Fix the wrong label in ch2-4-rigging.jpg.',
    },
  ], {
    pathname: '/game-dev-mental-model/#ch3',
    href: 'https://learning-harness.shawnwlin.workers.dev/game-dev-mental-model/',
  });

  assert.match(md, /# Page review: \/game-dev-mental-model\/ \(2 notes\)/);
  assert.match(md, /File: `artifacts\/game-dev-mental-model\/index\.html`/);
  assert.match(md, /\[active: "120 FPS \(8\.33ms\)" · CPU work=11\.0 ms\]/);
  assert.match(md, /- Component: SVG diagram \(`#frame-lanes`\) \(clicked <rect>\)/);
  assert.match(md, /- Quote: "The picture's own "root bone" pointer is wrong\."/);
  assert.match(md, /- Context: …hangs from it\.«quote» It lands on the spine…/);
  assert.match(md, /- Comment: Fix the wrong label in ch2-4-rigging\.jpg\./);
});

test('review.js hides pins on inactive tabs and widens selection via Parent', () => {
  // Intent: LEH-5 active-view pin hiding and Parent container widening.
  const core = loadReviewCore();
  const row = makeEl('div', { classes: ['hb-row'], text: 'Complete content 21/30' });
  const card = makeEl('div', { classes: ['schematic-card'], children: [row] });
  const tabActive = makeEl('button', { classes: ['active'], attrs: { 'aria-pressed': 'true' }, text: 'GameDevBench' });
  const ch7 = makeEl('section', { id: 'ch7', children: [tabActive, card] });

  assert.equal(core.findParentSemanticTarget(row), card);

  const fakeDoc = {
    querySelector: (sel) => (sel === '#ch7 > .hb-row' ? row : null),
    getElementById: (id) => (id === 'ch7' ? ch7 : null),
  };

  const cegameNote = {
    selector: '#ch7 > .hb-row',
    view: { sectionId: 'ch7', triggers: ['CEGame-Bench'] },
  };
  assert.equal(core.isNoteVisibleInCurrentView(cegameNote, fakeDoc), null);

  const gamedevNote = {
    selector: '#ch7 > .hb-row',
    view: { sectionId: 'ch7', triggers: ['GameDevBench'] },
  };
  assert.equal(core.isNoteVisibleInCurrentView(gamedevNote, fakeDoc), row);
});
