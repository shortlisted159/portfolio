# Barb 0.3.2

Points at the lines in your Reddit reply, X or LinkedIn post that sound like a chatbot, a sales pitch, or not like you. It underlines them and says why. It never changes your text.

## Try it
1. Open `chrome://extensions` and turn on Developer mode
2. Press "Load unpacked" and choose this folder
3. Barb opens its own page. Paste ten posts you wrote, or choose `tweets.js` (X archive) or `Shares.csv` (LinkedIn export)
4. Start a reply on reddit.com, or a post on x.com or linkedin.com

## New in 0.3.2
- LinkedIn now opens posts in a window that covered the panel. The panel sits inside it, folded to a small button when there is no room beside it
- The red line is easier to see in dark mode

## New in 0.3: Reddit
- Works in the reply box under a post and on the submit page. Silent in chat and messages
- Flags links, "DM me", sales talk, praise before the answer, and chatbot layout
- Tells you when the reply has nothing from the question in it, or when you mention your own thing without saying it is yours
- Notices when you are about to post nearly the same reply twice. It keeps numbers made from your last 30 replies and the page address each was on, never the words
- Links to the community's own rules
- Reads only the box you type in and the title of the post on your screen. It does not use Reddit's API, collect posts or post anything

## What changed since 0.1
- No score out of 100. It shows the lines and what to do about each one
- Learns your sentence length, punctuation, contractions and words from your own posts
- Works on LinkedIn as well as X, and stays silent in direct messages
- No longer loads fonts from Google, so it makes no network requests at all
- The old claims about how much reach a link costs are gone. I could not verify them

## Files
- `engine.js` every rule, in one readable list at the top
- `content.js` finds the post box, underlines lines, draws the panel
- `options.*` your voice, a place to try drafts, and the rules you switched off

## Known limits
- If Reddit, X or LinkedIn renames its post box, the panel stops appearing. Update `BOX` at the top of `content.js`
- It reads English only
- It finds patterns. It cannot tell who wrote something
