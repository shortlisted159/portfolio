# Hang Up

Practise a scam call before a real one comes. You win by putting the phone down.

**Try it:** https://the-operator.sanjuktas40.workers.dev/hangup/

![The home page](public/hangup/share.jpg)

## The problem
Indians lost about ₹52,976 crore to cyber-enabled fraud in six years, and older people are hit hardest ([National Human Rights Commission, on PIB](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2270875&reg=3&lang=1)). Most advice is a poster or a message. The scam is a voice that frightens you and will not let you think.

A 2026 study of 144 older adults found that people who took part in a simulated scam got better at spotting one ([arXiv 2601.12324](https://arxiv.org/abs/2601.12324)). So this is a drill, on the same thing the scam uses: a phone call.

## What happens
1. The phone rings. It may be a scam, or it may be a real courier or a clinic. You are not told.
2. An AI plays the caller and tries one trick after another: fear, hurry, secrecy, a code, a small payment, an app.
3. The moment you give in, it stops. You see what happened, why it matters and what to say instead, and you go back to that exact moment.
4. You hang up. You see every trick they used, line by line.

English and Hindi. There is a [card to print](https://the-operator.sanjuktas40.workers.dev/hangup/card/) and keep by the phone.

## On a real phone line
Built on [Twilio Conversation Relay](https://www.twilio.com/docs/voice/conversationrelay). Press 1 for English or 2 for Hindi, pick a scam or press 5 for a surprise. Press hash to hang up and hear how you did. Press star to go back to the moment you slipped.

```mermaid
flowchart LR
  P[Phone call] -->|Conversation Relay| D[One Durable Object per call]
  W[Web page] -->|server-sent events| S
  D --> S[step]
  S --> G[guard<br/>blanks long numbers, no AI]
  G -->|a code was said| X[Stop<br/>words written by a person]
  G --> T[talk<br/>verdict first, then the line]
  T -->|gave in| X
  T -->|did not| V[Voice]
```

## Why it is built this way
- **The verdict comes before the voice.** The model has to say whether you gave in before it writes a word of the caller's line. A slip stops the call at once.
- **Numbers never reach the model.** A run of four or more digits, written or spoken, in English or Hindi, is blanked by code first. Amounts of money and 1930 are left alone.
- **Code can overrule the model.** "No, I will not send money" cannot be marked as giving in.
- **The advice is not written by AI.** What you read after a slip is fixed text.
- **Some calls are real.** A drill that only has scams teaches people to distrust everyone.
- **Staying on is a slip too.** After eight lines it tells you so.

## Safety
- It never rings anyone. People open the page or call the number.
- It says it is practice before the first call on the phone line, and says never to use a real code.
- No real bank, police force, company or app is named, and no number, link or payment address is given.
- If someone says it has really happened to them, the practice stops and it tells them to call 1930.
- Nothing is stored. A phone call's state is deleted when the call ends.

## Run it
`src/hangup.js` is all of it, and `public/hangup/` is the page. `node test/hangup.test.mjs` checks the reading and blanking, then plays two whole pretend phone calls against the dev server, one in each language.

To put it on a number: add your Twilio auth token as a secret called `TWILIO_AUTH_TOKEN`, and set the number's voice webhook to `https://<your worker>/api/hangup/phone`, method POST.

## Others doing this
[Scamdrill on Devpost](https://devpost.com/software/scamdrill-g9ir8x) and [ScamDrill on Android](https://play.google.com/store/apps/details?id=com.scamdrillapp.android) came first with the same idea, as a typed chat and as an app. What is different here: it is a spoken call that needs no app, some of the calls are honest ones, and you go back to the moment you slipped.

## Not proven yet
It has not been tried with older people yet, and the phone line has only been tested against a pretend one.
