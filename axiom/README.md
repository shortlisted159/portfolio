# Axiom

An old desk calculator that wants to race you. Seven mental maths games, a daily set of six, and ten calculators to unlock.

**Play:** https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/axiom

![Axiom on a computer and a phone](../docs/axiom.jpg)

## What is in it
- **Lightning** is 60 seconds of sums. At the end you can send a friend a link with the same sums and your score to beat
- **Rematch** brings back every sum you got wrong, until you get it right twice
- Number Rush, Recall, Make Target, Over / Under and Brain Teasers
- Points unlock new calculators, and three small goals change every day
- Over / Under gives you less time the longer you last
- The daily six is the same for everyone on a given day
- Works with a keyboard: digits, Backspace, Escape, arrow keys

## How it works
- `app.js` has the state, the question generators, the daily set and the shared game shell
- `games.js` has the five arcade games. Each one calls `AX.registerGame`
- `extra.js` has Rematch, the challenge links and the keyboard
- `progress.js` has the points, unlocks, goals and the week strip
- `styles.css` is layout, `look.css` is the calculator

A challenge link carries a seed. The same seed gives the same sums, so nothing is stored on a server. That also means a score in a link can be edited, so treat it as a dare and not a leaderboard.

Progress is kept in the browser on your device. Plain HTML, CSS and JavaScript, no build step.
