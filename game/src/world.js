// The game itself: one trader, seven days, a market of letters. The world holds the whole
// state; the renderer only paints it and the input only calls these methods.
import {
  COMBO_MAX, DAYS, DAY_GOALS, DAY_SECONDS, EVENTS, INSIDER_WORD, INVALID_PENALTY,
  LENGTH_BONUS, LETTERS, RARE_BONUS, RARE_LETTERS, SCORE_PER_DOLLAR, START_CASH,
} from './config.js';
import { createMarket } from './market.js';
import { isWord } from './dictionary.js';

export const EVENT_NONE = 0;
export const EVENT_SOLD = 1;
export const EVENT_INVALID = 2;
export const EVENT_DAY_END = 4;
export const EVENT_GAME_OVER = 8;

export function createWorld(random) {
  const market = createMarket(random);
  const state = freshState();

  function freshState() {
    return {
      mode: 'campaign', // 'campaign' | 'free'
      day: 1,
      timeLeft: DAY_SECONDS,
      cash: START_CASH,
      score: 0,
      combo: 0,
      owned: {}, // letter -> count
      current: [], // letters in the word being built
      wordsSold: [], // { word, value } newest last
      bestWord: null, // { word, value }
      goal: DAY_GOALS[0],
      event: null, // active event for today
      pendingEvent: null, // event picked for tomorrow
      eventChoices: [],
      dayStats: [], // { day, goal, reached, stars, words, earned }
      feedback: null, // { text, kind: 'good' | 'bad' | 'info', until }
      feedbackTimer: 0,
      tickerOffset: 0,
      muted: false,
      paused: false,
      freeWords: 0,
      dayEarned: 0,
      dayWords: 0,
      bestScore: 0,
    };
  }

  function reset() {
    const keepMuted = state.muted;
    const keepBest = state.bestScore;
    Object.assign(state, freshState());
    state.muted = keepMuted;
    state.bestScore = keepBest;
  }

  function setBestScore(value) {
    state.bestScore = value;
  }

  function portfolioValue() {
    let value = state.cash;
    for (const letter of Object.keys(state.owned)) value += state.owned[letter] * market.priceOf(letter);
    return value;
  }

  function goalProgress() {
    return Math.min(1, portfolioValue() / state.goal);
  }

  function setFeedback(text, kind) {
    state.feedback = { text, kind };
    state.feedbackTimer = 2.2;
  }

  /** What the word on the tray would sell for right now, before the sale. */
  function currentWordValue() {
    return wordValue(state.current.join(''));
  }

  function wordValue(word) {
    if (word.length < 3) return 0;
    let sum = 0;
    for (const letter of word) sum += market.priceOf(letter);
    const lengthBonus = LENGTH_BONUS[Math.min(word.length, 8)] ?? 1;
    const hasRare = [...word].some((l) => RARE_LETTERS.has(l));
    let value = sum * lengthBonus * (hasRare ? RARE_BONUS : 1);
    if (state.event && state.event.id === 'double-word') value *= 2;
    value *= 1 + (state.combo * 0.25);
    return Math.round(value);
  }

  function buyLetter(letter) {
    const price = market.priceOf(letter);
    if (state.cash < price) {
      setFeedback(`NOT ENOUGH CASH — ${letter} costs $${price}, you have $${state.cash}.`, 'bad');
      return false;
    }
    state.cash -= price;
    state.owned[letter] = (state.owned[letter] ?? 0) + 1;
    return true;
  }

  /** Move one owned letter onto the word tray. */
  function typeLetter(letter) {
    if ((state.owned[letter] ?? 0) <= 0) {
      setFeedback(`YOU OWN NO ${letter} — buy it on the market board first.`, 'bad');
      return false;
    }
    state.owned[letter] -= 1;
    state.current.push(letter);
    return true;
  }

  /** Take the last letter off the tray and back into the portfolio. */
  function removeLast() {
    const letter = state.current.pop();
    if (letter) state.owned[letter] = (state.owned[letter] ?? 0) + 1;
    return letter;
  }

  /** Return the whole tray to the portfolio. */
  function clearWord() {
    while (state.current.length > 0) removeLast();
  }

  function sellWord() {
    const word = state.current.join('');
    if (word.length < 3) {
      setFeedback('TOO SHORT — a word needs at least 3 letters.', 'bad');
      return EVENT_NONE;
    }
    if (!isWord(word)) {
      state.cash = Math.max(0, state.cash - INVALID_PENALTY);
      state.combo = 0;
      setFeedback(`"${word}" IS NOT IN THE LEXICON — -$${INVALID_PENALTY}, combo lost. Try a shorter word.`, 'bad');
      clearWord();
      return EVENT_INVALID;
    }
    const value = currentWordValue();
    state.cash += value;
    state.score += value * SCORE_PER_DOLLAR;
    state.combo = Math.min(state.combo + 1, COMBO_MAX);
    state.wordsSold.push({ word, value });
    if (state.wordsSold.length > 8) state.wordsSold.shift();
    if (!state.bestWord || value > state.bestWord.value) state.bestWord = { word, value };
    state.dayEarned += value;
    state.dayWords += 1;
    state.freeWords += 1;
    // The letters are sold with the word — they leave the portfolio for good. (clearWord()
    // would hand them back; a sold word is gone.)
    state.current.length = 0;
    setFeedback(`SOLD "${word}" FOR $${value} — combo x${state.combo}.`, 'good');
    return EVENT_SOLD;
  }

  function endDay() {
    const reached = portfolioValue();
    const goal = state.goal;
    const stars = reached >= goal * 1.25 ? 3 : reached >= goal ? 2 : reached >= goal * 0.75 ? 1 : 0;
    state.dayStats.push({ day: state.day, goal, reached, stars, words: state.dayWords, earned: state.dayEarned });
    state.dayEarned = 0;
    state.dayWords = 0;
    clearWord();
    if (state.mode === 'free') return EVENT_NONE;
    if (state.day >= DAYS) return EVENT_GAME_OVER;
    return EVENT_DAY_END;
  }

  /** Offer 3 random events for tomorrow; the player picks one. */
  function offerEvents() {
    const pool = random.shuffle(EVENTS.slice());
    state.eventChoices = pool.slice(0, 3);
  }

  function pickEvent(index) {
    const event = state.eventChoices[index];
    if (!event) return false;
    state.pendingEvent = event;
    return true;
  }

  function startDay(day) {
    state.day = day;
    state.timeLeft = DAY_SECONDS;
    state.goal = DAY_GOALS[day - 1];
    state.combo = 0;
    if (state.pendingEvent) {
      state.event = state.pendingEvent;
      state.pendingEvent = null;
      if (state.event.id === 'insider-tip') {
        // The broker hands over the letters of the tip word, free.
        for (const letter of INSIDER_WORD) state.owned[letter] = (state.owned[letter] ?? 0) + 1;
        setFeedback(`INSIDER TIP: the word is "${INSIDER_WORD}" — its letters are in your portfolio, free.`, 'info');
      } else {
        market.applyEvent(state.event.id);
      }
    } else {
      state.event = null;
    }
  }

  function startFree() {
    reset();
    state.mode = 'free';
    state.timeLeft = Infinity;
  }

  function step(dt) {
    if (state.feedbackTimer > 0) {
      state.feedbackTimer -= dt;
      if (state.feedbackTimer <= 0) state.feedback = null;
    }
    state.tickerOffset += dt * 46;
    market.tick(dt);
    if (state.mode === 'campaign' && state.timeLeft !== Infinity) {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) {
        state.timeLeft = 0;
        return endDay();
      }
    }
    return EVENT_NONE;
  }

  // ---- staged scenes for screenshots: deterministic states, same seed, same frame ----
  function stage(name) {
    reset();
    if (name === 'events') {
      state.day = 3;
      state.cash = 2410;
      state.score = 18750;
      state.dayStats = [
        { day: 1, goal: 1200, reached: 1480, stars: 3, words: 9, earned: 980 },
        { day: 2, goal: 2000, reached: 2310, stars: 2, words: 11, earned: 1310 },
        { day: 3, goal: 3000, reached: 3240, stars: 2, words: 12, earned: 1430 },
      ];
      offerEvents();
      return 'event';
    }
    if (name === 'debrief') {
      state.day = 3;
      state.cash = 3240;
      state.score = 18750;
      state.bestWord = { word: 'QUARTZ', value: 412 };
      state.wordsSold = [
        { word: 'TRADE', value: 186 }, { word: 'STOCK', value: 214 }, { word: 'QUARTZ', value: 412 },
        { word: 'GOLD', value: 148 }, { word: 'MARKET', value: 296 }, { word: 'BULL', value: 96 },
      ];
      state.dayStats = [
        { day: 1, goal: 1200, reached: 1480, stars: 3, words: 9, earned: 980 },
        { day: 2, goal: 2000, reached: 2310, stars: 2, words: 11, earned: 1310 },
        { day: 3, goal: 3000, reached: 3240, stars: 2, words: 12, earned: 1430 },
      ];
      return 'debrief';
    }
    if (name === 'campaign') {
      state.day = 4;
      state.cash = 3240;
      state.score = 18750;
      state.bestWord = { word: 'QUARTZ', value: 412 };
      state.dayStats = [
        { day: 1, goal: 1200, reached: 1480, stars: 3, words: 9, earned: 980 },
        { day: 2, goal: 2000, reached: 2310, stars: 2, words: 11, earned: 1310 },
        { day: 3, goal: 3000, reached: 3240, stars: 2, words: 12, earned: 1430 },
      ];
      return 'campaign';
    }
    // 'trading' (default): mid-Day 3, a word half-built, combo hot, Q Surge live.
    state.day = 3;
    state.timeLeft = 62;
    state.cash = 1240;
    state.score = 12450;
    state.combo = 3;
    state.goal = 3000;
    state.event = EVENTS.find((e) => e.id === 'q-surge');
    market.applyEvent('q-surge'); // rare letters really do cost 3x on this board
    // Let the market tick a few times so the ticker shows real moves, not flat 0%.
    for (let i = 0; i < 6; i++) market.tick(1);
    state.owned = { Q: 1, U: 1, A: 2, R: 2, T: 2, Z: 1, E: 3, S: 2, L: 1, O: 1, D: 1, G: 1 };
    state.current = ['Q', 'U', 'A', 'R', 'T'];
    state.wordsSold = [
      { word: 'TRADE', value: 186 }, { word: 'STOCK', value: 214 }, { word: 'GOLD', value: 148 },
      { word: 'BULL', value: 96 }, { word: 'SELL', value: 88 },
    ];
    state.bestWord = { word: 'QUARTZ', value: 412 };
    state.dayEarned = 732;
    state.dayWords = 5;
    return 'play';
  }

  return {
    state, market, reset, setBestScore, portfolioValue, goalProgress, currentWordValue, wordValue,
    buyLetter, typeLetter, removeLast, clearWord, sellWord, endDay, offerEvents,
    pickEvent, startDay, startFree, step, stage, setFeedback,
  };
}
