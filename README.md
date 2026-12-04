[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/abdilahserkan-alt/lexchange/rank.svg)
![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/abdilahserkan-alt/lexchange/reward.svg)

Built for the [make.fun Word Game bounty](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).

# LEXCHANGE — The Word Stock Exchange

Letters are stocks. Words are the product. Buy low, spell smart, sell high.

## The game

You are a trader on a word stock exchange. Every letter of the alphabet is a stock with a
price that ticks every second — vowels crash, Q surges 3x, the whole board drifts with the
market. You buy letters with cash, type them into words from the letters you own, and sell
the words for cash and score. Cash + letters = your portfolio, and your portfolio is scored
against a daily goal.

**The campaign:** 7 trading days, 90 seconds each, with a rising portfolio goal every day
($1,200 → $2,000 → $3,000 → $4,200 → $5,600 → $7,200 → $10,000). Beat the goal and earn
stars (★★★ for 125% of goal). Between days you pick **1 of 3 market events** — Vowel Crash
(−50% on vowels), Q Surge (rare letters ×3), Double Word Day (every sale ×2), Insider Tip
(the broker hands you the letters of QUARTZ, free), Bull Market (+25% everything) and Bear
Market (−25% everything). Your portfolio carries over, so a good event can save a bad day.

**Word value** = sum of letter prices × length bonus (longer words pay more) × rare-letter
bonus (+25% for Q, Z, J, X) × combo multiplier (consecutive valid words pay more). Score =
dollars × 10. An invalid word costs $25 and breaks your combo — the game tells you why it
failed and suggests a shorter word.

**Free Market mode** has no clock and no goal: just trade, for as long as you like.

## Rules, in the game

The how-to-play panel on the title screen shows the rules, the controls and the twist, and
the trading floor itself carries the scoring formula under the word tray — so the screenshots
tell the whole game at a glance.

## Controls

| Input | Action |
|---|---|
| Click a letter on the market board | Buy it (if you can afford it) |
| Click a letter in your hand, or type A–Z | Add it to the word you are building |
| ENTER | Sell the word |
| BACKSPACE | Take the last letter off the tray |
| ESC | Clear the whole word |
| 1 / 2 / 3 | Pick a market event between days |
| C | Campaign map (7-day progress) |
| P | Pause · M | Mute |

## The twist

Most word games give you letters for free. Here you **buy** them, and their price moves
while you think. A Q bought cheap in the morning can fund a QUARTZ by the afternoon — or a
vowel crash can wipe out your E's before you spell them. Timing the market matters as much
as spelling the word.

## Files

- `game/index.html` — the page (loads `game/src/*.js`, no network requests)
- `game/src/config.js` — days, goals, prices, bonuses, events
- `game/src/dictionary.js` — ~2,700 hand-listed common English words, 3–8 letters
- `game/src/market.js` — letter prices, the 1-second tick, event price effects
- `game/src/world.js` — state machine: days, buying, selling, scoring, events
- `game/src/render.js` — the trading-terminal canvas renderer
- `game/src/input.js` — keyboard + mouse
- `game/src/sound.js` — WebAudio beeps only, no sound files
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/main.js` — boot, loop, `?shot=` / `?seed=` handling

## Screenshots

1. `1-trading.jpg` — Day 3 mid-action: the word QUART half-built with its live value, Q Surge live, combo ×3, goal bar half full.
2. `2-events.jpg` — pick 1 of 3 market events between days.
3. `3-debrief.jpg` — end-of-day debrief: P&L breakdown, best word, stars, grade.
4. `4-campaign.jpg` — the 7-day campaign map with stars and goals.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Build the hand-in dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed. Original game, original art, original word list — no commercial game was copied.
