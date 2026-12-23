# Axiom

Fast mental maths. Seven short games, a daily set of six, and a streak.

**Play:** https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/axiom

![Axiom on a computer and a phone](../docs/axiom.jpg)

## What is in it
- **Lightning** is 60 seconds of sums. At the end you can send a friend a link with the same sums and your score to beat
- **Rematch** brings back every sum you got wrong, until you get it right twice
- Number Rush, Recall, Make Target, Over / Under and Brain Teasers
- The daily six is the same for everyone on a given day
- Works with a keyboard: digits, Backspace, Escape, arrow keys

## How it works
- `app.js` has the state, the question generators, the daily set and the shared game shell
- `games.js` has the five arcade games. Each one calls `AX.registerGame`
- `extra.js` has Rematch, the challenge links and the keyboard
- `styles.css` is layout, `look.css` is colour and type

A challenge link carries a seed. The same seed gives the same sums, so nothing is stored on a server. That also means a score in a link can be edited, so treat it as a dare and not a leaderboard.

Progress is kept in the browser on your device. Plain HTML, CSS and JavaScript, no build step.
