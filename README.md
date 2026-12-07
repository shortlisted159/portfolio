# Sanjukta Singha, portfolio

A static site. Vercel deploys every push to `main` to the live link, usually within a minute.

## Layout
- `index.html`: the whole page (styles, scripts and content in one file)
- `assets/`: images and video, named by content hash. A changed file gets a new name, so the long browser cache never shows a stale image.
- `vercel.json`: caching for `assets/`

## Making changes
1. Edit `index.html`, or add media to `assets/` and reference it as `assets/<name>`.
2. Never embed images as base64 `data:` URIs. They bloat the page and slow the first load.
3. Commit and push to `main`. That is the deploy.

## House rules for the copy
- Say "Kenko", never Bookee or Kenko AI.
- No real customer data, client names on Kenko pages, or release dates.
- No em dashes.

## Apps on the Shipped page
Each app lives in `apps/<name>/index.html` and is served at `/apps/<name>/`.
They were built as Claude artifacts. `apps/downloads-shim.js` stands in for the one artifact-only feature they use (saving a file), so Save becomes a normal browser download.
To add an app: put its HTML in `apps/<name>/index.html`, add `<script src="../downloads-shim.js"></script>` at the top of `<head>` if it saves files, and point its `url` on the Shipped page to `/apps/<name>/`.
