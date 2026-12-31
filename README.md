# Learning harness

HTML learning artifacts, served from one Cloudflare Workers site. The index is at `/` and each artifact is at `/<folder-name>/`.

- `artifacts/` is the published directory. **Everything in it is public.**
- `sources/` holds working material. The site does not serve it, but this repo is public.
  Original images in `source-images/` folders use Git LFS. Run `git lfs install` once before you clone to get them.

## Add an artifact

1. Create `artifacts/<slug>/index.html`. Use lowercase letters, digits and hyphens in `<slug>`.
2. In its `<head>`, add a title and a description. The thumbnail is optional and its path is relative to the artifact folder.

   ```html
   <title>My topic</title>
   <meta name="description" content="One plain sentence about the page.">
   <meta name="thumbnail" content="img/cover.jpg">
   ```

3. Include the dormant review layer before `</body>` so live pages support component commenting and Markdown copy for agents:

   ```html
   <script src="/review.js" defer></script>
   ```

4. Keep only web files in the folder. Move notes, scripts and hidden files to `sources/`. The build fails and names any file or missing review script it rejects.

## Agent skills

Project skills live in `.agents/skills/` and follow the open [Agent Skills](https://agentskills.io/specification) format, so any tool that supports it can use them. Edit them there. `.claude/skills/` holds only symlinks, because Claude Code looks in that folder.

- `domain-onboarding` builds or extends a learning page for an unfamiliar domain. It is a draft.

## Review mode

Pages stay clean for public readers until you opt in on your browser with `?review` in the URL or `Alt+Shift+A` (remembered in `localStorage`; press `×` on the bar to hide while keeping saved notes).

- **Browse / Pick** (`Space` toggles, or `Alt+Click` to quick-pick from Browse mode): keep interactive tabs and sliders clickable, then pick any visual component or highlight text to quote it.
- **Copy Markdown** (`Alt+Shift+C` or the bar button): copies all notes for the current route with the repo file path, active tab/step/slider state, component selector or text quote, and comment.

## Preview locally

```sh
node build-index.mjs && python3 -m http.server 8123 --directory artifacts
```

The build writes `artifacts/index.html`, which git ignores. It needs Node 22 or later.

The tests in `tests/` cover the build rule and review mode. Nothing runs them automatically: `node --test tests/review.test.mjs`.

## Deployment

Cloudflare Workers Builds deploys every push to `main` with `npx wrangler deploy`. `wrangler.jsonc` sets the build command, the published directory and the not-found page, so the dashboard needs no build command.

Every push to another branch gets its own public preview through `npx wrangler preview`. That command fails without the `previews` block in `wrangler.jsonc`, even though the block is empty.
