# Sanjukta Singha, portfolio

**Live:** https://sanjuktasingha.vercel.app

A static site with no build step. Vercel deploys every push to `main`, usually within a minute.

## The apps
Each one has its own address, and the portfolio links to it.

| | What it is | Live |
|---|---|---|
| [Gym Buddy](https://github.com/shortlisted159/apps/tree/main/gym-buddy) | Workouts you follow one move at a time, a log for every set, and Indian meals. For one person or two | [open](https://two-lane-gym.vercel.app) |
| [Expiry Day](https://github.com/shortlisted159/apps/tree/main/expiry-day) | A trading terminal for one option week, with pretend money | [open](https://expiry-day.vercel.app) |
| [Axiom](https://github.com/shortlisted159/apps/tree/main/axiom) | Mental maths games on an old calculator | [open](https://play-axiom.vercel.app) |
| [Polymath](https://github.com/shortlisted159/apps/tree/main/polymath) | A card catalogue of ideas, a long read behind each one, and a card on anything you ask for | [open](https://polymath-cards.vercel.app) |
| [Morsel](https://github.com/shortlisted159/apps/tree/main/morsel) | Eight questions on a picnic blanket, each with the reason | [open](https://play-morsel.vercel.app) |
| [Barb](https://github.com/shortlisted159/apps/tree/main/barb) | A red pen for posts that sound like a chatbot | [open](https://ask-barb.vercel.app) |
| [Dry Run](https://github.com/shortlisted159/apps/tree/main/dry-run) | See which refunds an agent would have paid by mistake | [open](https://dry-run-agent.vercel.app) |
| [Second Listen](https://github.com/shortlisted159/apps/tree/main/second-listen) | Find the moment a voice agent call went wrong | [open](https://second-listen-calls.vercel.app) |
| [Rally](https://github.com/shortlisted159/apps/tree/main/rally) | Your camera checks your table tennis strokes | [open](https://play-rally.vercel.app) |
| [Tally](https://github.com/shortlisted159/apps/tree/main/tally) | Six habits on a chalkboard, and a dog who notices | [open](https://tally-biscuit.vercel.app) |
| [Shop](https://github.com/shortlisted159/apps/tree/main/shop) | What is for sale, and what is free | [open](https://sanjukta-shop.vercel.app) |

The code for these, and for Birth Star, Keyprint, Horizon, Grain and the UPI QR designer, is in [shortlisted159/apps](https://github.com/shortlisted159/apps). Knock-On is at [play-knock-on.vercel.app](https://play-knock-on.vercel.app), and the desk pet is in [Mochi-the-Tamagotchi](https://github.com/shortlisted159/Mochi-the-Tamagotchi).

Old links such as `/axiom` still work. `assets/moved.js` sends people on, and offers to bring their saved progress if they have any.

## Layout
- `index.html`: the whole page (styles, scripts and content in one file)
- `assets/`: images and video, named by content hash. A changed file gets a new name, so the long browser cache never shows a stale image.
- `vercel.json`: caching for `assets/`, short links, and redirects for the apps that moved

- The home page has a box that asks the Operator and answers in place. It calls the Operator's API, so if that is down the page says so and everything else still works.
- "You be the PM" on the home page (`#decide`) is six real decisions, kept in the list `D` near the end of `index.html`. `my` is what Sanjukta did, `best` is what she would do today. Every fact in it also appears in a work chapter, so change both together.
- Each work chapter opens with "The short version" (`.brief`), then a plain list of jump links built from its headings. On wide screens the same links are small marks (`.marks`) in the empty left margin. Nothing should float over the text; the main menu hides while scrolling down. Case studies take theirs from `data-short` on the template.
- The page remembers read chapters, the last reading position and game answers in the visitor's own browser. Nothing is sent anywhere.
- Case studies are plain HTML inside `<template data-doc="...">`, one per study, with `data-c` for its colour. The matching `<template data-art="...">` is drawn once and used for both the Writing card and the top of the page. Their styles are in the "Case studies" block near the end of `<head>`. Wireframes and personas are drawn in HTML and SVG, not images. Only the Still screenshots (`assets/still-*.webp`) are real pictures, with the phone number replaced.
- The Writing page is plain HTML in `#v-writing`: case studies, then Medium stories (`.wst`, one drawn cover each, Byju's as the wide `.wsf` banner), then LinkedIn posts (`.pw`, newest first, then by reactions). To add a post, copy a `.pw` link, change the drawing, words and number, and update the count in `#filters`. Styles are in the "Writing page" block.
- Look: Host Grotesk headings, Hanken Grotesk text, white or near-black pages, one orange accent, flat colour tiles. Light and dark both follow the visitor's setting.

## Making changes
1. Edit `index.html`, or add media to `assets/` and reference it as `assets/<name>`.
2. Never embed images as base64 `data:` URIs. They bloat the page and slow the first load.
3. Commit and push to `main`. That is the deploy.

## House rules for the copy
- Say "Kenko", never Bookee or Kenko AI.
- No real customer data, client names on Kenko pages, or release dates.
- No em dashes.

- Fonts are in `assets/fonts/`, so nothing loads from Google.

## The Operator
Live: https://the-operator.sanjuktas40.workers.dev/

`operator/` is a live voice and chat agent that answers from this portfolio. It runs on Cloudflare Workers, apart from the site. See [operator/README.md](operator/README.md).
