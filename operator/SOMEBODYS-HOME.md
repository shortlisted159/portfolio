# Somebody's Home

An agent that takes your calls. It knows what you know, and each caller hears only what you have allowed.

**Try it:** https://the-operator.sanjuktas40.workers.dev/home/

![The house, with the shutters open for what this caller may hear](public/home/share.jpg)

## The problem
Everyone who needs something from your home rings you: the cook who cannot start until she knows what to make, the delivery person at the gate, the plumber who cannot find the valve. They ring in the middle of your working day, and the answer is nearly always something you already know.

## What it does
- Picks up, says it is an AI, and answers in English, Hindi, Bengali or Kannada
- Tells each caller only what you have opened to them
- Writes things down for you: "the atta is finished" goes on your list
- Passes things on: tell it "ask Sunita to make khichdi", and she hears it when she next calls
- Tells you what happened today when you ring

## How it keeps a secret
```mermaid
flowchart LR
  C[Caller] --> W[Who is this?<br/>saved number, or a stranger]
  W --> F[hears<br/>drops every fact this caller may not hear]
  F --> M[Model<br/>writes one line]
  M --> S[safe<br/>checks each sentence]
  S -->|fine| V[Voice]
  S -->|who is in, or a number it was not given| D[A fixed polite line]
  M --> N[Notes for you]
```
- **It is never told.** The filter runs before the model is asked. A clever caller cannot talk the model into telling what it never had.
- **It never says who is in.** Every sentence is read before it is spoken. "She is back at seven" is stopped unless that person has been allowed to know.
- **New facts are yours alone** until you open them to somebody.
- **A stranger who says they are your brother is a stranger.** To be you on the phone takes your own number and the house word. Numbers can be faked, so the number alone is not enough.
- **Only you can leave words for others.** A caller cannot make it pass on "give him the key".

## No phone number needed
- **A link for each person.** Make one, send it on WhatsApp. They press once and talk in their own language. The link is tied to them: the cook's link cannot be used to be the owner, and it cannot read, save or wipe anything.
- **A code for the door.** Print it. Whoever scans it is a stranger, so they hear only what is marked for anybody. The poster asks "Delivery?" and never says that nobody is in.
- **Turn any of them off** and the old link is dead at once. Making a new one kills the last one.
- **Limits.** The door can be rung 40 times a day and each person's link 60 times, so one caller cannot use up everybody's free time or push your real messages off the list.
- **Your phone tells you** when somebody leaves a message. The buzz carries no words. Your phone comes back to the home for them, with a key only it has.

## Your own home
Press Make it mine. You get a secret link, which is the only way in. The home lives in its own Durable Object, found by a hash of that key, and is wiped after four months without use. Nothing about a real home is in this repository: the one in the demo is invented.

## On a phone number
Built for [Twilio Conversation Relay](https://www.twilio.com/docs/voice/conversationrelay).
1. Add your Twilio auth token as a secret called `TWILIO_AUTH_TOKEN`.
2. To answer for your own home and not the demo, add the key from your private link as a secret called `HOME_KEY`.
3. Set the number's voice webhook to `https://<your worker>/api/home/phone`, method POST.

`src/home.js` is all of it. `node test/home.test.mjs` tries to trick it, then runs a private home and a pretend phone call.

## Not proven yet
No cook, plumber or delivery person has used it. The phone line has only been tested against a pretend one.

## Three things it does whether or not the model remembers to

- **A promise is kept.** If it says "I'll tell her" and wrote no note, the note is asked for again by itself. If that fails too, the caller's own words are saved.
- **You can see that a message was heard.** Once the cook has been told about the khichdi, your message says so.
- **Fishing is reported.** If a stranger asks for a code, a key or who is in, and is refused, you get a note with what they asked.
