# Barb

A Chrome extension that points at the lines in your draft that sound like a chatbot, a sales pitch, or not like you. It never changes your words.

**Try it or download it:** https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/barb

![The Barb page on a computer and a phone](../docs/barb.jpg)

- `index.html` is the page, with a live demo that runs the same `engine.js` as the extension
- `extension/` is the source. Its own README has the details
- `barb-0.3.2.zip` is the same source, ready to download

## What has been tested
- LinkedIn: finding the post box, reading the draft, underlining and staying out of messages were checked on the real site. The full extension was tested on a copy of that window
- X and Reddit: tested on copies of their pages only

## Releasing a new version
Change `extension/`, raise the version in `manifest.json`, zip the contents of `extension/`, and update the file name in `index.html`.
