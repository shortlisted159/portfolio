# Expiry Day

Trade one option week with pretend money, in about five minutes. Then see what made or lost it: the move, the fear, or the time.

**Play:** https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/expiry-day

![Expiry Day on a computer and a phone](../docs/expiry-day.jpg)

For learning only. The market is invented and the money is not real. Not investment advice, and not connected to any exchange or broker.

## What is in it
- Ten situations, such as a quiet week, a budget speech and a bad night. Each has an aim about how you trade, not about luck
- Twelve ready-made trades, or build your own from the option chain
- Payoff picture you can drag, worst case, break-even, chance of profit, and what a day or a 100 point move does to you
- Loss limit and profit target. A limit can slip when the market jumps, as it does in real life
- A review that splits the result into move, fear, time and costs, and names your mistakes
- Play the same week again to see what a different choice would have done
- Eight short lessons

## How it works
- `engine.js` is the market and the maths, with no page code in it
- `data.js` has the situations, trades and lessons
- `app.js` is the page

Prices use Black-Scholes with zero interest and a simple skew. A week is 5 days of 25 quarter-hours, and a night counts as 8 quarter-hours of risk. Lot size, Tuesday expiry and transaction tax follow Indian index options in 2026. Margin is an estimate.

## Test
`node expiry-day/test.js` checks put-call parity, payoffs, break-evens, that the split adds up, and that options are fairly priced over 6,000 simulated weeks.
