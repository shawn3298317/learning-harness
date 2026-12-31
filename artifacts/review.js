(() => {
  'use strict';

  const ENABLED_KEY = 'lh-review:enabled';
  const NOTES_PREFIX = 'lh-review:notes:';
  const ROOT_ID = 'lh-review-root';

  const SVG_PRIMITIVES = new Set([
    'rect', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
    'text', 'tspan', 'g', 'use', 'defs', 'clippath', 'marker',
  ]);

  // In priority order: a stage card is also a subcard.
  const CLASS_KINDS = {
    'hb-row': 'bar-chart row',
    'fig-frame': 'figure',
    'flip-card': 'flip card',
    'stage-card': 'stage card',
    'own-view': 'callout',
    'schematic-subcard': 'subcard',
    'schematic-card': 'card',
  };
  const TAG_KINDS = { figure: 'figure', img: 'image', table: 'table', tr: 'table row', blockquote: 'quote block' };
  const SEMANTIC_SELECTOR = [
    ...Object.keys(CLASS_KINDS).map((c) => `.${c}`),
    'figure', 'table', 'tr', 'blockquote', 'p', 'li', 'label', 'button',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  ].join(', ');
  const SELECTOR_CLASSES = [...Object.keys(CLASS_KINDS), 'fig-warn', 'prose-v1', 'two-col', 'fig-stage', 'v1-note'];

  const ACTIVE_PILL_RE = /\b(pill-(?:cyan|amber|emerald|purple|sky|blue)|bg-(?:sky|cyan|amber)-|border-(?:sky|cyan|amber)-)/;

  function normalizePathname(pathname) {
    let p = String(pathname || '/').split(/[?#]/)[0];
    if (!p.startsWith('/')) p = '/' + p;
    p = p.replace(/\/index\.html$/i, '/');
    if (p.length > 1 && !p.endsWith('/')) p += '/';
    return p;
  }

  function repoFileForRoute(pathname) {
    const p = normalizePathname(pathname);
    if (p === '/') return 'build-index.mjs';
    const slug = p.replace(/^\/|\/$/g, '');
    return `artifacts/${slug}/index.html`;
  }

  function notesStorageKey(pathname) {
    return NOTES_PREFIX + normalizePathname(pathname);
  }

  function cleanSpaces(text) {
    return String(text || '').replace(/\s+/g, ' ').trim();
  }

  // Preserves word boundaries when adjacent inline or block elements have no whitespace between them.
  function extractCleanText(el, maxLen = 220) {
    if (!el) return '';
    const parts = [];
    const walk = (node) => {
      if (!node) return;
      if (node.nodeType === 3) {
        const t = cleanSpaces(node.nodeValue);
        if (t) parts.push(t);
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = (node.tagName || '').toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'noscript') return;
      if (node.hidden) return;
      for (const child of node.childNodes || []) walk(child);
    };
    walk(el);
    const joined = cleanSpaces(parts.join(' '));
    return maxLen && joined.length > maxLen ? joined.slice(0, maxLen - 1) + '…' : joined;
  }

  function isSemanticContainer(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = (el.tagName || '').toLowerCase();
    if (tag === 'body' || tag === 'html' || tag === 'main') return false;
    if (el.matches(SEMANTIC_SELECTOR)) return true;
    return tag === 'svg' && Boolean(el.getAttribute('aria-label'));
  }

  function snapToSemanticTarget(rawEl) {
    if (!rawEl || rawEl.nodeType !== 1) return { target: null, clickedTag: null };
    const rawTag = (rawEl.tagName || '').toLowerCase();
    let cur = rawEl;

    // SVG primitives snap to their labeled SVG or its id-bearing wrapper (e.g. #frame-lanes).
    if (SVG_PRIMITIVES.has(rawTag) || rawTag === 'svg') {
      let svgEl = rawTag === 'svg' ? rawEl : null;
      while (cur && cur.nodeType === 1) {
        const t = (cur.tagName || '').toLowerCase();
        if (t === 'svg') {
          svgEl = cur;
          break;
        }
        cur = cur.parentElement;
      }
      if (svgEl) {
        const p = svgEl.parentElement;
        if (p && (p.id || isSemanticContainer(p))) {
          return { target: p, clickedTag: rawTag };
        }
        return { target: svgEl, clickedTag: rawTag };
      }
    }

    if (rawTag === 'img') {
      let p = rawEl.parentElement;
      while (p && p.nodeType === 1) {
        if (isSemanticContainer(p)) return { target: p, clickedTag: 'img' };
        p = p.parentElement;
      }
      return { target: rawEl, clickedTag: 'img' };
    }

    cur = rawEl;
    while (cur && cur.nodeType === 1) {
      if (isSemanticContainer(cur)) {
        return { target: cur, clickedTag: cur === rawEl ? null : rawTag };
      }
      cur = cur.parentElement;
    }
    return { target: rawEl, clickedTag: null };
  }

  function findParentSemanticTarget(el) {
    let cur = el && el.parentElement;
    while (cur && cur.nodeType === 1) {
      const tag = (cur.tagName || '').toLowerCase();
      if (tag === 'body' || tag === 'html' || tag === 'main') return null;
      if (isSemanticContainer(cur) || tag === 'section') return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  function describeComponentKind(el) {
    if (!el || el.nodeType !== 1) return 'element';
    const tag = el.tagName.toLowerCase();
    if (tag === 'svg' || el.querySelector(':scope > svg')) return 'SVG diagram';
    const cls = Object.keys(CLASS_KINDS).find((c) => el.classList.contains(c));
    return CLASS_KINDS[cls] || TAG_KINDS[tag] || `<${tag}>`;
  }

  function buildSelector(el) {
    if (!el || el.nodeType !== 1) return '';
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const tag = (cur.tagName || '').toLowerCase();
      if (tag === 'body' || tag === 'html') break;
      if (cur.id) {
        parts.unshift(`#${CSS.escape(cur.id)}`);
        break;
      }
      const found = SELECTOR_CLASSES.find((c) => cur.classList.contains(c));
      const cls = found ? `.${found}` : '';
      let seg = tag + cls;
      const parent = cur.parentElement;
      if (parent && parent.children) {
        const sameTagSiblings = [...parent.children].filter((c) => (c.tagName || '').toLowerCase() === tag);
        if (sameTagSiblings.length > 1) {
          const idx = sameTagSiblings.indexOf(cur) + 1;
          seg += `:nth-of-type(${idx})`;
        }
      }
      parts.unshift(seg);
      cur = parent;
    }
    return parts.join(' > ');
  }

  function findSectionLabel(section) {
    if (!section) return '';
    const heading = section.querySelector('h1, h2');
    const title = heading ? cleanSpaces(heading.textContent) : '';
    if (!title) return section.id ? `#${section.id}` : '';
    const prev = heading.previousElementSibling;
    const eyebrow = prev ? cleanSpaces(prev.textContent) : '';
    if (eyebrow && eyebrow.length <= 24 && !title.toLowerCase().startsWith(eyebrow.toLowerCase())) {
      return `${eyebrow}: ${title}`;
    }
    return title;
  }

  function findNearestSubheading(targetEl, section) {
    if (!section || targetEl === section) return '';
    const own = targetEl.matches('h3, h4') ? targetEl : targetEl.querySelector('h3, h4');
    const heading = own || [...section.querySelectorAll('h3, h4')]
      .filter((h) => h.compareDocumentPosition(targetEl) & 4) // 4: the target follows the heading
      .pop();
    return heading ? cleanSpaces(heading.textContent) : '';
  }

  function findActiveTriggers(section) {
    if (!section) return [];
    const seen = new Set();
    const triggers = [];
    const add = (label) => {
      const clean = cleanSpaces(label);
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        triggers.push(clean);
      }
    };

    const explicit = section.querySelectorAll('[aria-selected="true"], [aria-pressed="true"], .active');
    for (const el of explicit) {
      if (el.closest('nav')) continue;
      if (el.tagName.toLowerCase() === 'a' && el.closest('header')) continue;
      const text = extractCleanText(el, 90);
      if (text) add(text);
    }

    // Detect single highlighted pill buttons in switcher groups (e.g. #fps-switcher).
    const groups = section.querySelectorAll('div, fieldset, [role="group"]');
    for (const group of groups) {
      if (group.closest('nav')) continue;
      const buttons = [...(group.children || [])].filter((c) => (c.tagName || '').toLowerCase() === 'button');
      if (buttons.length < 2) continue;
      const activeBtns = buttons.filter((b) => ACTIVE_PILL_RE.test(b.className || ''));
      if (activeBtns.length === 1) {
        add(extractCleanText(activeBtns[0], 90));
      }
    }

    return triggers;
  }

  function findFormControls(scope) {
    if (!scope) return [];
    const controls = [];
    for (const input of scope.querySelectorAll('input[type="range"], input[type="checkbox"], select')) {
      const labelEl = (input.id && scope.querySelector(`label[for="${CSS.escape(input.id)}"]`))
        || input.closest('label');
      let name = '';
      let outputText = '';
      if (labelEl) {
        const out = labelEl.querySelector('output');
        if (out) outputText = cleanSpaces(out.textContent);
        const cloneParts = [];
        for (const node of labelEl.childNodes || []) {
          if (node.nodeType === 3) {
            const t = cleanSpaces(node.nodeValue);
            if (t) cloneParts.push(t);
          } else if (node.nodeType === 1) {
            const tag = (node.tagName || '').toLowerCase();
            if (tag !== 'input' && tag !== 'output' && tag !== 'select') {
              const t = cleanSpaces(node.textContent);
              if (t) cloneParts.push(t);
            }
          }
        }
        name = cleanSpaces(cloneParts.join(' '));
      }
      if (!name) name = input.getAttribute('aria-label') || input.name || input.id || 'control';

      let val = '';
      if (input.type === 'checkbox') {
        val = input.checked ? 'on' : 'off';
      } else if ((input.tagName || '').toLowerCase() === 'select') {
        const opt = input.options && input.options[input.selectedIndex];
        val = opt ? cleanSpaces(opt.textContent) : String(input.value);
      } else {
        val = outputText || String(input.value);
      }
      if (name && val !== '') controls.push(`${name}=${val}`);
    }
    return controls;
  }

  function captureViewState(targetEl) {
    const section = targetEl.closest('section[id], section');
    const sectionId = section && section.id ? section.id : '';
    const sectionTitle = findSectionLabel(section);
    const subheading = findNearestSubheading(targetEl, section);
    const triggers = findActiveTriggers(section);
    const cardScope = targetEl.closest('.schematic-card') || section;
    const controls = findFormControls(cardScope);
    return { sectionId, sectionTitle, subheading, triggers, controls };
  }

  function ownImage(el) {
    return el.tagName.toLowerCase() === 'img' ? el : el.querySelector(':scope > img');
  }

  function extractAriaLabel(el) {
    const own = cleanSpaces(el.getAttribute('aria-label'));
    if (own) return own;
    const svg = el.querySelector(':scope > svg[aria-label]');
    if (svg) return cleanSpaces(svg.getAttribute('aria-label'));
    const img = ownImage(el);
    return img ? cleanSpaces(img.getAttribute('alt')) : '';
  }

  // Read once, when the pick or quote is made: the page may redraw the element before the note is saved.
  function describeTarget(target) {
    const img = ownImage(target);
    return {
      componentKind: describeComponentKind(target),
      selector: buildSelector(target),
      ariaLabel: extractAriaLabel(target),
      image: img ? img.getAttribute('src') : '',
      text: extractCleanText(target, 220),
      view: captureViewState(target),
    };
  }

  function extractTextQuote(selection, doc = document) {
    if (!selection || selection.isCollapsed) return null;
    const quote = cleanSpaces(selection.toString());
    if (quote.length < 3) return null;
    const range = selection.getRangeAt(0);
    let node = range.commonAncestorContainer;
    if (node.nodeType !== 1) node = node.parentElement;
    const target = snapToSemanticTarget(node).target || node;
    // Context comes from the selection's position, not a search: a phrase can occur more than once in its block.
    const around = doc.createRange();
    around.selectNodeContents(target);
    around.setEnd(range.startContainer, range.startOffset);
    const prefix = around.toString().replace(/\s+/g, ' ').trimStart().slice(-36);
    around.selectNodeContents(target);
    around.setStart(range.endContainer, range.endOffset);
    const suffix = around.toString().replace(/\s+/g, ' ').trimEnd().slice(0, 36);
    return { quote, prefix, suffix, target };
  }

  function formatViewBadge(view) {
    if (!view) return '';
    const parts = [];
    for (const t of view.triggers || []) parts.push(`"${t}"`);
    for (const c of view.controls || []) parts.push(c);
    return parts.length ? `[active: ${parts.join(' · ')}]` : '';
  }

  function formatNoteMarkdown(note, index) {
    const view = note.view || {};
    const titleParts = [];
    if (view.sectionTitle) titleParts.push(view.sectionTitle);
    if (view.subheading && view.subheading !== view.sectionTitle) titleParts.push(view.subheading);
    const loc = titleParts.join(' › ') || 'Page';
    const badge = formatViewBadge(view);
    const heading = `## #${index + 1} · ${loc}${badge ? ' ' + badge : ''}`;

    const lines = [heading];
    if (note.quote) {
      lines.push(`- Quote: "${note.quote}"`);
      if (note.prefix || note.suffix) {
        lines.push(`- Context: …${note.prefix}«quote»${note.suffix}…`);
      }
    }
    const clickedNote = note.clickedTag && note.componentKind === 'SVG diagram' ? ` (clicked <${note.clickedTag}>)` : '';
    lines.push(`- Component: ${note.componentKind || 'element'} (\`${note.selector || ''}\`)${clickedNote}`);
    if (note.ariaLabel) {
      lines.push(`- Label: "${note.ariaLabel}"`);
    }
    if (note.image) lines.push(`- Image: \`${note.image}\``);
    if (!note.quote && note.text) {
      lines.push(`- Text: "${note.text}"`);
    }
    lines.push(`- Comment: ${note.comment.replace(/\n/g, '\n  ')}`);
    return lines.join('\n');
  }

  function formatMarkdown(notes, { pathname, href } = {}) {
    const route = normalizePathname(pathname);
    const file = repoFileForRoute(route);
    const count = notes.length;
    const header = [
      `# Page review: ${route} (${count} ${count === 1 ? 'note' : 'notes'})`,
      `File: \`${file}\` · Live: ${href || route}`,
    ].join('\n');
    if (!count) return header + '\n';
    return header + '\n\n' + notes.map((n, i) => formatNoteMarkdown(n, i)).join('\n\n') + '\n';
  }

  function isNoteVisibleInCurrentView(note, doc = document) {
    if (!note || !note.selector) return null;
    let el = null;
    try {
      el = doc.querySelector(note.selector);
    } catch {
      return null;
    }
    if (!el) return null;
    const view = note.view || {};
    if (view.triggers && view.triggers.length) {
      const section = view.sectionId ? doc.getElementById(view.sectionId) : el.closest('section[id], section');
      const currentTriggers = new Set(findActiveTriggers(section));
      for (const expected of view.triggers) {
        if (!currentTriggers.has(expected)) return null;
      }
    }
    return el;
  }

  const ReviewCore = {
    normalizePathname,
    repoFileForRoute,
    notesStorageKey,
    extractCleanText,
    snapToSemanticTarget,
    findParentSemanticTarget,
    describeComponentKind,
    describeTarget,
    buildSelector,
    captureViewState,
    extractAriaLabel,
    extractTextQuote,
    formatViewBadge,
    formatMarkdown,
    isNoteVisibleInCurrentView,
  };

  if (typeof globalThis.__LH_REVIEW_HOOK__ === 'function') {
    globalThis.__LH_REVIEW_HOOK__(ReviewCore);
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // Browser runtime UI
  let mounted = false;
  let mode = 'browse'; // 'browse' | 'pick'
  let drawerOpen = false;
  let hostEl = null;
  let shadow = null;
  let hoverBox = null;
  let hoverTag = null;
  let pinsLayer = null;
  let composerEl = null;
  let quotePillEl = null;
  let drawerEl = null;
  let toolbarEl = null;
  let toastEl = null;
  let observer = null;
  let pinRaf = 0;
  let pressAt = null;
  let dragged = false;

  let pendingDraft = null; // { target, clickedTag, quote, prefix, suffix, fields }
  let pendingQuote = null;

  function loadNotes() {
    try {
      const raw = localStorage.getItem(notesStorageKey(location.pathname));
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveNotes(notes) {
    try {
      localStorage.setItem(notesStorageKey(location.pathname), JSON.stringify(notes));
      return true;
    } catch {
      showToast('Not saved: the browser refused to store it');
      return false;
    }
  }

  function isEditableTarget(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = (el.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
  }

  function isInsideReview(node) {
    if (!node || !hostEl) return false;
    return node === hostEl || (node.getRootNode && node.getRootNode() === shadow);
  }

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastEl._timer);
    toastEl._timer = setTimeout(() => toastEl && toastEl.classList.remove('show'), 1800);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fall through to execCommand fallback.
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }

  async function copyAllMarkdown() {
    const notes = loadNotes();
    const md = formatMarkdown(notes, { pathname: location.pathname, href: location.href });
    const ok = await copyText(md);
    showToast(ok ? `Copied ${notes.length} ${notes.length === 1 ? 'note' : 'notes'}` : 'Copy failed');
    return md;
  }

  function positionHover(el) {
    if (!hoverBox || !hoverTag) return;
    if (!el) {
      hoverBox.style.display = 'none';
      hoverTag.style.display = 'none';
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      hoverBox.style.display = 'none';
      hoverTag.style.display = 'none';
      return;
    }
    hoverBox.style.display = 'block';
    hoverBox.style.left = `${r.left}px`;
    hoverBox.style.top = `${r.top}px`;
    hoverBox.style.width = `${r.width}px`;
    hoverBox.style.height = `${r.height}px`;

    const kind = describeComponentKind(el);
    const label = extractAriaLabel(el) || extractCleanText(el, 48);
    hoverTag.textContent = label ? `${kind} · ${label}` : kind;
    hoverTag.style.display = 'block';
    hoverTag.style.left = `${Math.max(8, Math.min(window.innerWidth - 260, r.left))}px`;
    hoverTag.style.top = `${Math.max(8, r.top - 26)}px`;
  }

  function schedulePins() {
    if (!mounted || pinRaf) return;
    pinRaf = requestAnimationFrame(() => {
      pinRaf = 0;
      renderPins();
    });
  }

  function renderPins() {
    if (!pinsLayer) return;
    pinsLayer.innerHTML = '';
    const notes = loadNotes();
    notes.forEach((note, idx) => {
      const el = isNoteVisibleInCurrentView(note, document);
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'pin';
      pin.textContent = String(idx + 1);
      pin.title = note.comment;
      pin.style.left = `${Math.min(window.innerWidth - 28, Math.max(4, r.right - 12))}px`;
      pin.style.top = `${Math.max(4, r.top - 10)}px`;
      pin.addEventListener('click', (e) => {
        e.stopPropagation();
        drawerOpen = true;
        renderToolbar();
        renderDrawer();
      });
      pinsLayer.appendChild(pin);
    });
  }

  function renderToolbar() {
    if (!toolbarEl) return;
    const count = loadNotes().length;
    toolbarEl.innerHTML = `
      <div class="seg" role="group" aria-label="Review mode">
        <button type="button" data-act="mode-browse" class="${mode === 'browse' ? 'on' : ''}">Browse</button>
        <button type="button" data-act="mode-pick" class="${mode === 'pick' ? 'on' : ''}">Pick</button>
      </div>
      <button type="button" data-act="toggle-drawer" class="${drawerOpen ? 'on' : ''}">Notes (${count})</button>
      <button type="button" data-act="copy-all" class="primary" ${count === 0 ? 'disabled' : ''}>Copy Markdown</button>
      <button type="button" data-act="hide" class="icon" title="Hide review bar (notes kept)">×</button>
    `;
  }

  function escapeHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderDrawer() {
    if (!drawerEl) return;
    drawerEl.style.display = drawerOpen ? 'flex' : 'none';
    if (!drawerOpen) return;
    const notes = loadNotes();
    const listHtml = notes.length
      ? notes.map((n, i) => {
          const badge = formatViewBadge(n.view);
          const loc = [n.view?.sectionTitle, n.view?.subheading].filter(Boolean).join(' › ');
          const snippet = n.quote ? `“${n.quote}”` : (n.ariaLabel || n.text || n.selector);
          return `
            <div class="note-item" data-idx="${i}">
              <div class="note-head">
                <span class="note-num">#${i + 1}</span>
                <span class="note-loc">${escapeHtml(loc || n.componentKind)}</span>
                <div class="note-actions">
                  <button type="button" data-note-copy="${i}">Copy</button>
                  <button type="button" data-note-del="${i}" class="danger">Del</button>
                </div>
              </div>
              ${badge ? `<div class="note-view">${escapeHtml(badge)}</div>` : ''}
              <div class="note-snip">${escapeHtml(snippet)}</div>
              <div class="note-comment">${escapeHtml(n.comment)}</div>
            </div>
          `;
        }).join('')
      : '<div class="empty">Switch to <b>Pick</b> (or Alt+Click) to comment on any component, or highlight text to quote it.</div>';

    drawerEl.innerHTML = `
      <div class="drawer-head">
        <span>Review notes · ${escapeHtml(normalizePathname(location.pathname))}</span>
        <button type="button" data-act="close-drawer" class="icon">×</button>
      </div>
      <div class="drawer-list">${listHtml}</div>
      <div class="drawer-foot">
        <button type="button" data-act="copy-all" class="primary" ${notes.length === 0 ? 'disabled' : ''}>Copy all (${notes.length})</button>
        <button type="button" data-act="clear-all" class="danger" ${notes.length === 0 ? 'disabled' : ''}>Clear</button>
      </div>
    `;
  }

  function closeComposer() {
    pendingDraft = null;
    if (composerEl) composerEl.style.display = 'none';
    positionHover(null);
  }

  function openComposer(draft) {
    const typed = pendingDraft ? composerEl.querySelector('textarea').value : '';
    const fields = draft.fields || describeTarget(draft.target);
    pendingDraft = { ...draft, fields };
    hideQuotePill();
    const { target } = draft;
    positionHover(target);
    const { componentKind, selector, ariaLabel, text, view } = fields;
    const parentTarget = findParentSemanticTarget(target);
    const badge = formatViewBadge(view);
    const loc = [view.sectionTitle, view.subheading].filter(Boolean).join(' › ');

    composerEl.innerHTML = `
      <div class="comp-head">
        <span class="comp-kind">${escapeHtml(componentKind)}</span>
        <button type="button" data-comp="parent" ${parentTarget ? '' : 'disabled'}>Parent ↑</button>
      </div>
      <div class="comp-meta">${escapeHtml(loc || selector)}${badge ? ' ' + escapeHtml(badge) : ''}</div>
      <div class="comp-sel">${escapeHtml(selector)}</div>
      <div class="comp-quote">${draft.quote ? `“${escapeHtml(draft.quote)}”` : escapeHtml(ariaLabel || text || '(no text)')}</div>
      <textarea placeholder="Write your comment for the agent… (⌘/Ctrl+Enter to save)" rows="3"></textarea>
      <div class="comp-foot">
        <button type="button" data-comp="cancel">Cancel</button>
        <button type="button" data-comp="save" class="primary">Save note</button>
      </div>
    `;
    composerEl.style.display = 'block';

    // Placed after it is filled, because its height depends on what it holds.
    const r = target.getBoundingClientRect();
    const height = composerEl.offsetHeight;
    const below = r.bottom + 10;
    const top = below + height + 12 <= window.innerHeight ? below : r.top - height - 10;
    composerEl.style.left = `${Math.max(12, Math.min(window.innerWidth - 372, r.left))}px`;
    composerEl.style.top = `${Math.max(12, Math.min(window.innerHeight - height - 12, top))}px`;

    const ta = composerEl.querySelector('textarea');
    ta.value = typed;
    ta.focus();
  }

  function saveDraft() {
    if (!pendingDraft) return;
    const ta = composerEl.querySelector('textarea');
    const comment = ta.value.trim();
    if (!comment) {
      ta.focus();
      return;
    }
    const { clickedTag, quote, prefix, suffix, fields } = pendingDraft;
    const notes = loadNotes();
    notes.push({ ...fields, clickedTag, quote, prefix, suffix, comment });
    if (!saveNotes(notes)) return;
    closeComposer();
    renderToolbar();
    renderDrawer();
    schedulePins();
    showToast(`Saved note #${notes.length}`);
  }

  function hideQuotePill() {
    pendingQuote = null;
    if (quotePillEl) quotePillEl.style.display = 'none';
  }

  function handleSelectionChange(e) {
    if (!mounted) return;
    if (e && isInsideReview(e.target)) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      hideQuotePill();
      return;
    }
    const anchor = sel.anchorNode;
    if (isInsideReview(anchor)) return;
    const extracted = extractTextQuote(sel, document);
    if (!extracted) {
      hideQuotePill();
      return;
    }
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      hideQuotePill();
      return;
    }
    pendingQuote = { ...extracted, clickedTag: null, fields: describeTarget(extracted.target) };
    quotePillEl.style.display = 'block';
    quotePillEl.style.left = `${Math.max(8, Math.min(window.innerWidth - 150, rect.right - 60))}px`;
    quotePillEl.style.top = `${Math.max(8, rect.top - 34)}px`;
  }

  function onPointerMove(e) {
    if (!mounted || mode !== 'pick' || pendingDraft) return;
    if (isInsideReview(e.target)) {
      positionHover(null);
      return;
    }
    const { target } = snapToSemanticTarget(e.target);
    positionHover(target);
  }

  function onPointerDown(e) {
    pressAt = { x: e.clientX, y: e.clientY };
  }

  function onPointerUp(e) {
    dragged = Boolean(pressAt) && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) > 3;
    handleSelectionChange(e);
  }

  // A selection outlives a click on a button, so only a drag or double-click over it counts as selecting.
  function endsSelection(e) {
    const sel = window.getSelection();
    return (dragged || e.detail > 1) && !sel.isCollapsed
      && cleanSpaces(sel.toString()).length >= 3 && sel.containsNode(e.target, true);
  }

  function onDocumentClick(e) {
    if (!mounted) return;
    if (isInsideReview(e.target)) return;
    const selecting = endsSelection(e);
    const picking = mode === 'pick' || e.altKey;
    if (!selecting && !picking) return;
    // The page must not see it: a flip card or step card would redraw the text just selected.
    e.preventDefault();
    e.stopPropagation();
    if (selecting) return;
    const { target, clickedTag } = snapToSemanticTarget(e.target);
    if (target) openComposer({ target, clickedTag, quote: '', prefix: '', suffix: '' });
  }

  function onShadowClick(e) {
    const btn = e.target.closest && e.target.closest('button');
    if (btn) {
      const act = btn.getAttribute('data-act');
      if (act === 'mode-browse') {
        mode = 'browse';
        positionHover(null);
        renderToolbar();
        return;
      }
      if (act === 'mode-pick') {
        mode = 'pick';
        renderToolbar();
        return;
      }
      if (act === 'toggle-drawer') {
        drawerOpen = !drawerOpen;
        renderToolbar();
        renderDrawer();
        return;
      }
      if (act === 'close-drawer') {
        drawerOpen = false;
        renderToolbar();
        renderDrawer();
        return;
      }
      if (act === 'copy-all') {
        copyAllMarkdown();
        return;
      }
      if (act === 'clear-all') {
        const cleared = saveNotes([]);
        renderToolbar();
        renderDrawer();
        schedulePins();
        if (cleared) showToast('Cleared notes');
        return;
      }
      if (act === 'hide') {
        disableReview();
        return;
      }
      if (act === 'quote-now') {
        if (pendingQuote) openComposer(pendingQuote);
        return;
      }
      const comp = btn.getAttribute('data-comp');
      if (comp === 'cancel') {
        closeComposer();
        return;
      }
      if (comp === 'save') {
        saveDraft();
        return;
      }
      if (comp === 'parent' && pendingDraft) {
        const parent = findParentSemanticTarget(pendingDraft.target);
        if (parent) openComposer({ ...pendingDraft, target: parent, clickedTag: null, fields: null });
        return;
      }
      const copyIdx = btn.getAttribute('data-note-copy');
      if (copyIdx !== null) {
        const notes = loadNotes();
        const item = notes[Number(copyIdx)];
        if (item) {
          const md = formatMarkdown([item], { pathname: location.pathname, href: location.href });
          copyText(md).then((ok) => showToast(ok ? `Copied #${Number(copyIdx) + 1}` : 'Copy failed'));
        }
        return;
      }
      const delIdx = btn.getAttribute('data-note-del');
      if (delIdx !== null) {
        const notes = loadNotes();
        notes.splice(Number(delIdx), 1);
        saveNotes(notes);
        renderToolbar();
        renderDrawer();
        schedulePins();
        return;
      }
    }

    const noteItem = e.target.closest && e.target.closest('.note-item');
    if (noteItem) {
      const idx = Number(noteItem.getAttribute('data-idx'));
      const note = loadNotes()[idx];
      const el = isNoteVisibleInCurrentView(note, document);
      if (el) {
        el.scrollIntoView({ behavior: 'instant', block: 'center' });
        positionHover(el);
        setTimeout(() => { if (!pendingDraft) positionHover(null); }, 1200);
      } else {
        showToast('Switch to that tab/view to highlight it');
      }
    }
  }

  function onShadowKeyDown(e) {
    if (e.key === 'Escape' && pendingDraft) {
      e.stopPropagation();
      closeComposer();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && pendingDraft) {
      e.preventDefault();
      e.stopPropagation();
      saveDraft();
    }
  }

  function mountReview() {
    if (mounted) return;
    mounted = true;
    try { localStorage.setItem(ENABLED_KEY, '1'); } catch {}

    hostEl = document.createElement('div');
    hostEl.id = ROOT_ID;
    hostEl.setAttribute('popover', 'manual');
    hostEl.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;pointer-events:none;z-index:2147483647;overflow:visible;';
    shadow = hostEl.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host { all: initial; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif; color: #f1f5f9; }
        * { box-sizing: border-box; }
        .hover-box { position: fixed; display: none; pointer-events: none; border: 2px solid #38bdf8; background: rgba(56, 189, 248, 0.12); border-radius: 6px; transition: all 60ms ease; }
        .hover-tag { position: fixed; display: none; pointer-events: none; background: #0f172a; color: #38bdf8; border: 1px solid #38bdf8; border-radius: 6px; padding: 2px 7px; font: 600 11px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace; max-width: 260px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .toolbar { position: fixed; right: 16px; bottom: 16px; pointer-events: auto; display: flex; align-items: center; gap: 6px; padding: 6px; background: rgba(15, 23, 42, 0.96); border: 1px solid #334155; border-radius: 10px; box-shadow: 0 10px 28px rgba(0,0,0,0.45); }
        .seg { display: inline-flex; background: #090e17; border: 1px solid #1e293b; border-radius: 7px; padding: 2px; gap: 2px; }
        button { font: 600 12px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #cbd5e1; background: #1e293b; border: 1px solid #334155; border-radius: 7px; padding: 7px 10px; cursor: pointer; }
        button:hover:not(:disabled) { border-color: #64748b; color: #fff; }
        button:disabled { opacity: 0.45; cursor: not-allowed; }
        button.on { background: rgba(56, 189, 248, 0.18); border-color: #38bdf8; color: #7dd3fc; }
        button.primary { background: #0284c7; border-color: #38bdf8; color: #fff; }
        button.primary:hover:not(:disabled) { background: #0369a1; }
        button.danger { color: #fca5a5; border-color: #7f1d1d; background: rgba(127, 29, 29, 0.35); }
        button.icon { padding: 6px 9px; font-size: 14px; }
        .seg button { border-color: transparent; background: transparent; padding: 6px 9px; }
        .seg button.on { background: rgba(56, 189, 248, 0.2); border-color: #38bdf8; color: #7dd3fc; }
        .pins { position: fixed; inset: 0; pointer-events: none; }
        .pin { position: fixed; pointer-events: auto; width: 22px; height: 22px; padding: 0; border-radius: 999px; background: #0284c7; border: 2px solid #e0f2fe; color: #fff; font: 700 11px/1 ui-monospace, monospace; display: grid; place-items: center; box-shadow: 0 2px 8px rgba(0,0,0,0.45); }
        .quote-pill { position: fixed; display: none; pointer-events: auto; padding: 6px 10px; background: #0284c7; border: 1px solid #7dd3fc; color: #fff; border-radius: 8px; box-shadow: 0 6px 18px rgba(0,0,0,0.45); }
        .composer { position: fixed; display: none; pointer-events: auto; width: 360px; background: #0f172a; border: 1px solid #38bdf8; border-radius: 10px; padding: 12px; box-shadow: 0 16px 36px rgba(0,0,0,0.55); }
        .comp-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; }
        .comp-kind { font: 700 12px/1.2 ui-monospace, monospace; color: #38bdf8; }
        .comp-meta { font-size: 11.5px; color: #cbd5e1; margin-bottom: 4px; line-height: 1.35; }
        .comp-sel { font: 11px/1.3 ui-monospace, monospace; color: #94a3b8; word-break: break-all; margin-bottom: 6px; }
        .comp-quote { font-size: 12px; color: #e2e8f0; background: #090e17; border-left: 2px solid #38bdf8; padding: 6px 8px; border-radius: 4px; margin-bottom: 8px; max-height: 72px; overflow-y: auto; line-height: 1.35; }
        textarea { width: 100%; background: #090e17; color: #f8fafc; border: 1px solid #334155; border-radius: 7px; padding: 8px; font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; resize: vertical; }
        textarea:focus { outline: 2px solid #38bdf8; border-color: #38bdf8; }
        .comp-foot { display: flex; justify-content: flex-end; gap: 6px; margin-top: 8px; }
        .drawer { position: fixed; right: 16px; bottom: 68px; width: 390px; max-height: calc(100vh - 96px); display: none; flex-direction: column; pointer-events: auto; background: rgba(15, 23, 42, 0.98); border: 1px solid #334155; border-radius: 10px; box-shadow: 0 16px 40px rgba(0,0,0,0.55); overflow: hidden; }
        .drawer-head { display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border-bottom: 1px solid #1e293b; font: 600 12px/1.2 ui-monospace, monospace; color: #94a3b8; }
        .drawer-list { overflow-y: auto; padding: 10px; display: flex; flex-direction: column; gap: 8px; }
        .drawer-foot { display: flex; justify-content: space-between; gap: 8px; padding: 10px 12px; border-top: 1px solid #1e293b; }
        .note-item { background: #090e17; border: 1px solid #1e293b; border-radius: 8px; padding: 9px 10px; cursor: pointer; }
        .note-item:hover { border-color: #334155; }
        .note-head { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; }
        .note-num { font: 700 11px/1 ui-monospace, monospace; color: #38bdf8; }
        .note-loc { flex: 1; font-size: 11.5px; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .note-actions { display: flex; gap: 4px; }
        .note-actions button { padding: 3px 6px; font-size: 11px; }
        .note-view { font: 11px/1.3 ui-monospace, monospace; color: #7dd3fc; margin-bottom: 4px; }
        .note-snip { font-size: 11.5px; color: #94a3b8; margin-bottom: 4px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .note-comment { font-size: 12.5px; color: #f8fafc; line-height: 1.4; white-space: pre-wrap; }
        .empty { font-size: 12.5px; color: #94a3b8; line-height: 1.5; padding: 12px 4px; }
        .toast { position: fixed; right: 16px; bottom: 68px; pointer-events: none; background: #0f172a; border: 1px solid #38bdf8; color: #e0f2fe; padding: 7px 11px; border-radius: 8px; font-size: 12px; opacity: 0; transform: translateY(6px); transition: all 140ms ease; }
        .toast.show { opacity: 1; transform: translateY(0); }
      </style>
      <div class="hover-box"></div>
      <div class="hover-tag"></div>
      <div class="pins"></div>
      <button type="button" class="quote-pill" data-act="quote-now">Quote &amp; comment</button>
      <div class="drawer"></div>
      <div class="composer"></div>
      <div class="toolbar"></div>
      <div class="toast" role="status" aria-live="polite"></div>
    `;

    hoverBox = shadow.querySelector('.hover-box');
    hoverTag = shadow.querySelector('.hover-tag');
    pinsLayer = shadow.querySelector('.pins');
    quotePillEl = shadow.querySelector('.quote-pill');
    composerEl = shadow.querySelector('.composer');
    drawerEl = shadow.querySelector('.drawer');
    toolbarEl = shadow.querySelector('.toolbar');
    toastEl = shadow.querySelector('.toast');

    document.body.appendChild(hostEl);
    try { if (typeof hostEl.showPopover === 'function') hostEl.showPopover(); } catch {}

    shadow.addEventListener('click', onShadowClick);
    shadow.addEventListener('keydown', onShadowKeyDown);
    // Keep the page's text selection intact until the Quote button click reads it.
    quotePillEl.addEventListener('mousedown', (e) => e.preventDefault());
    document.addEventListener('mousemove', onPointerMove, true);
    document.addEventListener('click', onDocumentClick, true);
    document.addEventListener('mousedown', onPointerDown, true);
    document.addEventListener('mouseup', onPointerUp);
    document.addEventListener('keyup', handleSelectionChange);
    window.addEventListener('scroll', schedulePins, true);
    window.addEventListener('resize', schedulePins);

    observer = new MutationObserver(schedulePins);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-pressed', 'aria-selected'] });

    renderToolbar();
    renderDrawer();
    schedulePins();
  }

  function disableReview() {
    if (!mounted) return;
    mounted = false;
    drawerOpen = false;
    mode = 'browse';
    pendingDraft = null;
    pendingQuote = null;
    try { localStorage.removeItem(ENABLED_KEY); } catch {}
    document.removeEventListener('mousemove', onPointerMove, true);
    document.removeEventListener('click', onDocumentClick, true);
    document.removeEventListener('mousedown', onPointerDown, true);
    document.removeEventListener('mouseup', onPointerUp);
    document.removeEventListener('keyup', handleSelectionChange);
    window.removeEventListener('scroll', schedulePins, true);
    window.removeEventListener('resize', schedulePins);
    if (observer) { observer.disconnect(); observer = null; }
    if (hostEl) { hostEl.remove(); hostEl = null; shadow = null; }
  }

  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && (e.code === 'KeyA' || e.key.toLowerCase() === 'a')) {
      e.preventDefault();
      if (mounted) disableReview();
      else mountReview();
      return;
    }
    if (!mounted) return;
    if (e.altKey && e.shiftKey && (e.code === 'KeyC' || e.key.toLowerCase() === 'c')) {
      e.preventDefault();
      copyAllMarkdown();
      return;
    }
    if (e.code === 'Space' && !e.metaKey && !e.ctrlKey && !e.altKey && !pendingDraft && !isEditableTarget(e.target) && !isInsideReview(e.target)) {
      e.preventDefault();
      mode = mode === 'pick' ? 'browse' : 'pick';
      if (mode === 'browse') positionHover(null);
      renderToolbar();
      showToast(mode === 'pick' ? 'Pick mode' : 'Browse mode');
    }
  });

  function shouldAutoMount() {
    if (new URLSearchParams(location.search).has('review')) return true;
    try {
      return localStorage.getItem(ENABLED_KEY) === '1';
    } catch {
      return false;
    }
  }

  if (shouldAutoMount()) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountReview, { once: true });
    } else {
      mountReview();
    }
  }
})();
