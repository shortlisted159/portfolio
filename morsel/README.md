# Morsel

Eight questions on a picnic blanket, in two minutes. Every answer comes with the reason, and the ones you miss come back.

**Play:** https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/morsel

![Morsel on a computer and a phone](../docs/morsel.jpg)

## What is in it
- Nine topics. Eight have 12 questions written for Morsel, 96 in all. Puzzles are made as you play
- A missed question returns after 1 day, then 3, 7 and 21 days
- A daily goal, a streak, levels, and a place to save what you liked

## How it works
- `bank.js` holds the questions, one line each: level, question, right answer, three wrong ones, the reason
- `api.js` picks unseen questions from the bank first. When a topic runs out it asks the open sources below
- `snacks.js` draws the food, one bite at a time
- `app.js` runs the lesson and the review schedule

To add a question, add a line to `bank.js`.

## Sources and licences
Questions beyond the bank come from the [Open Trivia Database](https://opentdb.com/) (CC BY-SA 4.0) and [The Trivia API](https://the-trivia-api.com/). Pictures and summaries come from Wikipedia (CC BY-SA). Check their terms before using those parts in anything paid.
