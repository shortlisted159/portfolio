# Rally

Practise table tennis strokes with no table and no ball. Your camera watches your body and gives you one thing to fix at a time.

**Play:** https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/rally

![Rally on a computer and a phone](../docs/rally.jpg)

- Pick a stroke, stand back until you fit in the frame, and swing
- It counts strokes and checks one body position at a time
- A scorecard at the end, and your days in a row
- The video never leaves your device and is not recorded

It uses Google's MediaPipe pose model, which loads when you start. It sees your body, not a bat or a ball, so it cannot tell you where the ball would have gone. `app.js` is everything.
