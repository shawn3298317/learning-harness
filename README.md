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

3. Keep only web files in the folder. Move notes, scripts and hidden files to `sources/`. The build fails and names any file it rejects.

## Preview locally

```sh
node build-index.mjs && python3 -m http.server 8123 --directory artifacts
```

The build writes `artifacts/index.html`, which git ignores. It needs Node 22 or later.

## Deployment

Cloudflare Workers Builds deploys every push to `main` with `npx wrangler deploy`. `wrangler.jsonc` sets the build command, the published directory and the not-found page, so the dashboard needs no build command.

Every push to another branch gets its own public preview through `npx wrangler preview`. That command fails without the `previews` block in `wrangler.jsonc`, even though the block is empty.
