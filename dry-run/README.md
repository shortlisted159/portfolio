# Dry Run

You want an AI agent to handle refunds. Before it touches money, let it refund last month again and see who it would have paid by mistake.

**Try it:** https://portfolio-phi-khaki-ld0kixjk2l.vercel.app/dry-run

![Dry Run on a computer and a phone](../docs/dry-run.jpg)

- Every request is a slip on a counter: paid, asked, or paid by mistake
- Set the rules in plain words, and 64 made-up requests are decided again on the spot
- See each mistake, the check that would catch it, and what it costs you in extra questions
- Copy the rules as JSON

`data.js` has the requests, `engine.js` the rules. No AI model runs on the page.
