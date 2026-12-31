import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const allowed = new Set('html css js mjs json svg png jpg jpeg webp avif gif ico woff2 mp4 webm glb txt'.split(' ').map((e) => `.${e}`));
const rootAllowed = new Set(['index.html', '404.html', 'review.js', '.DS_Store']);
// Source text is already entity-encoded, so a "&" that starts an entity stays as it is.
const escape = (s) => s.replace(/&(?!#?\w+;)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function hasReviewScript(html) {
  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, '');
  for (const [tag] of withoutComments.matchAll(/<script\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const hasSrc = /\bsrc\s*=\s*(?:"\/review\.js"|'\/review\.js')/i.test(tag);
    const hasDefer = /\bdefer\b/i.test(tag);
    if (hasSrc && hasDefer) return true;
  }
  return false;
}

function readArtifact(root, slug) {
  const fail = (problem) => { throw new Error(`artifacts/${slug}: ${problem}`); };
  if (!/^[a-z0-9-]+$/.test(slug)) fail('folder name must be lowercase letters, digits and hyphens');
  const dir = join(root, slug);
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (entry.name === '.DS_Store') continue;
    const published = !entry.name.startsWith('.') && (entry.isDirectory() || (entry.isFile() && allowed.has(extname(entry.name).toLowerCase())));
    if (!published) fail(`${join(entry.parentPath, entry.name).slice(dir.length + 1)} is not a web file; move it to sources/`);
  }
  const indexPath = join(dir, 'index.html');
  if (!existsSync(indexPath)) fail('missing index.html');
  const html = readFileSync(indexPath, 'utf8');
  const head = html.replace(/<!--[\s\S]*?-->/g, '').split(/<\/head>/i)[0];
  const meta = {};
  for (const [tag] of head.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const attrs = Object.fromEntries([...tag.matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m) => [m[1].toLowerCase(), m[2] ?? m[3]]));
    if (attrs.name) meta[attrs.name.toLowerCase()] = attrs.content?.trim();
  }
  const title = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1].trim();
  const { description, thumbnail } = meta;
  if (!title) fail('index.html has no <title>');
  if (!description) fail('index.html has no <meta name="description" content="...">');
  if (!hasReviewScript(html)) fail('index.html must include <script src="/review.js" defer></script>');
  if (thumbnail) {
    const file = resolve(dir, thumbnail.replace(/&amp;/g, '&'));
    if (!file.startsWith(dir + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) fail(`thumbnail ${thumbnail} does not exist in the folder`);
  }
  return { slug, title, description, thumbnail };
}

export function buildIndex(root = join(import.meta.dirname, 'artifacts')) {
  const entries = readdirSync(root, { withFileTypes: true });
  const stray = entries.find((e) => !e.isDirectory() && !rootAllowed.has(e.name));
  if (stray) throw new Error(`artifacts/${stray.name}: move it into an artifact folder or to sources/`);

  const artifacts = entries.filter((e) => e.isDirectory()).map((e) => readArtifact(root, e.name))
    .sort((a, b) => a.title.localeCompare(b.title));

  const card = ({ slug, title, description, thumbnail }) => {
    const src = thumbnail && `./${slug}/${thumbnail.replace(/&amp;/g, '&').split('/').map(encodeURIComponent).join('/')}`;
    return `<li><a href="./${slug}/">${src ? `<img class="thumb" src="${src}" alt="">` : '<div class="thumb"></div>'}<h2>${escape(title)}</h2><p>${escape(description)}</p></a></li>`;
  };

  writeFileSync(join(root, 'index.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Learning artifacts</title>
<style>
:root{color-scheme:dark;--bg-page:#090e17;--bg-card:#111827;--bg-card-2:#0f172a;--border-subtle:#1e293b;--border-strong:#334155;--text-primary:#f1f5f9;--text-secondary:#94a3b8;--cyan:#38bdf8}
*{box-sizing:border-box}body{margin:0;background:var(--bg-page);color:var(--text-primary);font:1rem/1.5 'Inter',-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;overflow-wrap:anywhere}
main{max-width:72rem;margin:0 auto;padding:3rem 1.25rem}h1{margin:0 0 2rem;font-size:1.75rem}
ul{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(18rem,100%),1fr));gap:1.25rem;margin:0;padding:0;list-style:none}
a{display:block;height:100%;overflow:hidden;background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:.875rem;color:inherit;text-decoration:none}
a:hover{border-color:var(--border-strong)}a:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
.thumb{display:block;width:100%;aspect-ratio:16/10;object-fit:contain;background:var(--bg-card-2);border-bottom:1px solid var(--border-subtle)}
h2{margin:1rem 1.25rem .5rem;font-size:1.125rem;line-height:1.35}p{margin:0 1.25rem 1.25rem;color:var(--text-secondary);font-size:.9375rem}
</style></head>
<body><main><h1>Learning artifacts</h1><ul>
${artifacts.map(card).join('\n')}
</ul></main><script src="/review.js" defer></script></body></html>
`);
  return artifacts;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    buildIndex();
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
