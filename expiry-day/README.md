# Expiry Day

A trading terminal for one option week, with pretend money. Prices move while you watch, and at the end you see what made or lost it: the move, the fear, or the time.

**Play:** https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/expiry-day

![Expiry Day on a computer and a phone](../docs/expiry-day.jpg)

For learning only. DALAL 50 is an invented index and the money is not real. Not investment advice, and not connected to any exchange or broker.

## What is in it
- Candles with volume and an average line. 15 minute, hour and day views, zoom and drag
- Option chain with live prices and delta. Market, limit and stop orders
- Positions that net off as they do at a broker, margin, and a margin call if you run out
- Exit everything at a loss or a gain that you set. A stop can slip when the market jumps
- Ten situations with news, twelve ready-made trades and eight short lessons
- If you already hold something, the strategy picture says it is showing both together
- A review that splits the result into move, fear, time and costs
- Close the tab and come back to the same trade. Dark or light

## How it works
- `engine.js` is the market and the maths, `floor.js` is the exchange floor: orders, positions, margin
- `chart.js` draws the candles, `data.js` has the situations and lessons, `app.js` is the page

Prices use Black-Scholes with zero interest and a simple skew. Lot size, Tuesday expiry and transaction tax follow Indian index options in 2026. Margin is an estimate.

## Test
- `node expiry-day/test.js` checks the maths, and that options are fairly priced over 6,000 simulated weeks
- `node expiry-day/floor.test.js` trades 400 random weeks and checks that the books balance on every tick
