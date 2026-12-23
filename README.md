# Sanjukta Singha, portfolio

**Live:** https://portfolio-phi-khaki-ld0kixjk2l.vercel.app

A static site with no build step. Vercel deploys every push to `main`, usually within a minute.

## What lives here

| | What it is | Live |
|---|---|---|
| [Expiry Day](expiry-day/) | A trading terminal for one option week, with pretend money | [open](https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/expiry-day) |
| [Axiom](axiom/) | Mental maths games on an old calculator | [open](https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/axiom) |
| [Polymath](polymath/) | A card catalogue of ideas, and a card on anything you ask for | [open](https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/polymath) |
| [Morsel](morsel/) | Eight questions on a picnic blanket, each with the reason | [open](https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/morsel) |
| [Barb](barb/) | A red pen for posts that sound like a chatbot | [open](https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/barb) |
| [Dry Run](dry-run/) | See which refunds an agent would have paid by mistake | [open](https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/dry-run) |
| [Second Listen](second-listen/) | Find the moment a voice agent call went wrong | [open](https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/second-listen) |
| [Rally](rally/) | Your camera checks your table tennis strokes | [open](https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/rally) |
| [Tally](tally/) | Six habits on a chalkboard, and a dog who notices | [open](https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/tally) |
| Shop | What is for sale, and what is free | [open](https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/shop) |

More apps are in [shortlisted159/apps](https://github.com/shortlisted159/apps), and the desk pet is in [Mochi-the-Tamagotchi](https://github.com/shortlisted159/Mochi-the-Tamagotchi).

![Expiry Day](docs/expiry-day.jpg)
![Polymath](docs/polymath.jpg)
![Tally](docs/tally.jpg)
![Axiom](docs/axiom.jpg)
![Second Listen](docs/second-listen.jpg)

## Layout
- `index.html`: the whole page (styles, scripts and content in one file)
- `assets/`: images and video, named by content hash. A changed file gets a new name, so the long browser cache never shows a stale image.
- `shop/`: what is for sale or free, with links to Gumroad
- `docs/`: screenshots for these READMEs. Not deployed
- `tests/`: a script that walks every screen and looks for layout faults. Not deployed
- `vercel.json`: caching for `assets/`, short links

## Checking the layout
`tests/walk.py` opens every app at 390, 820 and 1366 pixels wide, taps through its screens, and reports text that is cut off, overlapping, too faint or too small. It saves a picture of each step in `tests/out`. Run it after any change to the styles; the file says how. The trading rules and Barb's notes have their own tests in `expiry-day/` and `barb/`.

## Making changes
1. Edit `index.html`, or add media to `assets/` and reference it as `assets/<name>`.
2. Never embed images as base64 `data:` URIs. They bloat the page and slow the first load.
3. Commit and push to `main`. That is the deploy.

## House rules for the copy
- Say "Kenko", never Bookee or Kenko AI.
- No real customer data, client names on Kenko pages, or release dates.
- No em dashes.

- Each app keeps its own colours and type. Fonts are in `assets/fonts/`, so nothing loads from Google.
