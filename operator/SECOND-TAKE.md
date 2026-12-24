# Second Take

Rehearse a hard call. When a line goes wrong, go back to that moment and say it differently.

**Try it:** https://the-operator.sanjuktas40.workers.dev/take/

![Two takes of the same call](../assets/second-take.jpg)

People put off calls about money and work because they get one try. Here you get as many as you like. An AI plays your manager, your client or your landlord, and it pushes back. Every go back starts a new take on a new colour of page, the way film scripts are revised, so you can read the two side by side.

## On the phone
The same rehearsal runs on a real phone line through [Twilio Conversation Relay](https://www.twilio.com/docs/voice/conversationrelay).

| You do | What happens |
|---|---|
| Call the number, press 1 to 5 or say which call | The scene is set and the other person picks up |
| Talk | They answer. Talk over them and they stop, and the script keeps only what you heard |
| Press star, or say "go back" | The last line is wiped and you try it again |
| Press pound, or say "notes please" | The scene is cut and you hear what helped, what cost you, and a better line |
| Press star after the notes | You land just before the line that cost you |

## How it works
```mermaid
flowchart LR
  P[Phone call] -->|Conversation Relay| L[Take<br/>one Durable Object per call]
  W[Web page] -->|server-sent events| S[Say, Notes]
  L --> R[Reply<br/>plays the other person]
  S --> R
  R --> M[Mood and state<br/>read off the last line]
  L --> C[Coach<br/>points at lines by number]
  S --> C
  C --> K[Check in code]
```
- **The other person has secrets.** Your client can send ₹40,000 today, but only says so if you ask for an amount and a date. That is what makes a second take worth it.
- **The coach is checked by code.** It can only point at a line you really said. A figure nobody said becomes [your number]. A line that won the call cannot be called a mistake.
- **Some notes need no AI.** How much you talked, how often you said sorry and whether you said a number are counted.
- **It stops** if a scene turns to violence, sex, or someone wanting to hurt themselves.
- **Nothing is kept.** The page holds the script. On the phone it is deleted when the call ends.

`src/take.js` is all of it. `public/take/` is the page. `node test/take.test.mjs` checks the reading of notes, then plays a whole pretend phone call against the dev server: menu, a line, go back, notes, go back to the weak line, win, hang up.

## Why it does not sound like a robot (as much)
The first version did. [What was wrong and what changed](https://the-operator.sanjuktas40.workers.dev/take/how/), with the before and after to listen to.

- The page guesses that you have finished at your first short pause, and hangs up on the guess if you carry on
- Speech to text is Deepgram Nova 3, with Whisper behind it if that fails
- Each sentence is spoken while the next one is being written, and the sound plays as it arrives (`test/pour.test.mjs` checks that the joins are silent)
- If the answer is late you hear a small "hmm" in the same voice
- `public/take/line.js` puts the voice on a phone line, or in a room
- When the free voice for the day runs out, the page goes silent. It never falls back to the device's own reader

Add `?time` to the address to see how long each step took.

## Put it on a phone number
1. Deploy the worker (`npx wrangler deploy`).
2. Add your Twilio auth token as a secret called `TWILIO_AUTH_TOKEN` in the Cloudflare dashboard. Until then the phone line is off. Every request is checked against Twilio's signature.
3. In Twilio, set your number's voice webhook to `https://<your worker>/api/take/phone`, method POST.

Conversation Relay must be switched on for the Twilio account, and it needs a paid or credited account.
