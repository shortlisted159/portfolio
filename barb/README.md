# Barb

A red pen for your drafts. It points at the lines that sound like a chatbot, a sales pitch, or not like you. It never changes your words.

**Use it in the browser:** https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/barb

![The Barb page on a computer and a phone](../docs/barb.jpg)

- The page is the whole tool. Paste a draft, or teach it how you write. Nothing is sent anywhere
- The extension does the same inside the LinkedIn, X and Reddit post boxes, which a web page is not allowed to look into
- `index.html` is the page. It runs the same `engine.js` as the extension
- `extension/` is the source. Its own README has the details
- `barb-0.3.2.zip` is the same source, ready to download

## What has been tested
- LinkedIn: finding the post box, reading the draft, underlining and staying out of messages were checked on the real site. The full extension was tested on a copy of that window
- X and Reddit: tested on copies of their pages only

## Test
`node barb/test.js` runs drafts that should and should not get a note. Add one there before you change a rule.

## Releasing a new version
Change `extension/`, raise the version in `manifest.json`, zip the contents of `extension/`, and update the file name in `index.html`.
