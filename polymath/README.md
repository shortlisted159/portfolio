# Polymath

A card catalogue of ideas worth knowing. Read a card in three minutes, answer two questions, explain it back, file it. It returns just before you would forget it.

**Open:** https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/polymath

![Polymath on a computer and a phone](../docs/polymath.jpg)

## What is in it
- 60 written cards in ten drawers, each with four ideas, a picture to hold on to, two questions and a line worth saying out loud
- **Ask for any card**: type a subject and a card is cut from its Wikipedia article in your browser
- **On this day**, from Wikipedia's daily feed
- A filed card comes back after 1 day, then 3, 7, 21 and 60. Miss one and it returns tomorrow
- **Threads**: 79 strings between cards that explain each other. File both ends and the string turns red
- No account, no key, no server. Your cards stay in your browser, and a code moves them to another device

## Files
- `cards1.js`, `cards2.js`: the written cards. The first line of each file says what the letters mean. In a question the right answer comes first and the page shuffles them
- `live.js`: turns an article into a card. It only quotes the article. It picks clear sentences, hides a year or asks which part a line is from, and never writes a sentence of its own
- `app.js`: the pages, the return dates and the map

## Checking a change
`node polymath/test.js` checks that every card is complete, every thread leads somewhere and no answer appears twice.

## Sources and licences
Live cards quote Wikipedia, under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), with a link to the article on each card.
