// The letter market: every letter is a stock with a price that wanders around its base value
// (letter value x 10) and reports its move, so the board always shows fresh arrows.
import { LETTER_VALUES, LETTERS, MARKET } from './config.js';

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
const RARE = new Set(['Q', 'Z', 'J', 'X']);

export function createMarket(random) {
  const prices = {};
  for (const letter of LETTERS) {
    const base = LETTER_VALUES[letter] * 10;
    prices[letter] = { price: base, prev: base, base, change: 0 };
  }
  let tickAccumulator = 0;

  function tick(dt) {
    tickAccumulator += dt;
    if (tickAccumulator < MARKET.tickSeconds) return;
    tickAccumulator -= MARKET.tickSeconds;
    for (const letter of LETTERS) {
      const entry = prices[letter];
      entry.prev = entry.price;
      const move = (random.next() * 2 - 1) * MARKET.maxMove;
      const revert = (entry.base - entry.price) / entry.base * MARKET.revert;
      entry.price = Math.max(MARKET.minPrice, Math.round(entry.price * (1 + move + revert)));
      entry.change = (entry.price - entry.prev) / entry.prev;
    }
  }

  /** Apply a between-days event to tomorrow's prices. */
  function applyEvent(eventId) {
    for (const letter of LETTERS) {
      const entry = prices[letter];
      if (eventId === 'vowel-crash' && VOWELS.has(letter)) entry.price = Math.max(MARKET.minPrice, Math.round(entry.price * 0.5));
      if (eventId === 'q-surge' && RARE.has(letter)) entry.price = Math.round(entry.price * 3);
      if (eventId === 'bull-market') entry.price = Math.round(entry.price * 1.25);
      if (eventId === 'bear-market') entry.price = Math.max(MARKET.minPrice, Math.round(entry.price * 0.75));
      entry.prev = entry.price;
      entry.change = 0;
    }
  }

  function priceOf(letter) {
    return prices[letter].price;
  }

  function changeOf(letter) {
    return prices[letter].change;
  }

  /** The ticker line: every letter with its price and move, for the scrolling tape. */
  function tickerText() {
    return LETTERS.map((l) => `${l} $${prices[l].price} ${prices[l].change >= 0 ? '▲' : '▼'}${Math.abs(Math.round(prices[l].change * 100))}%`).join('   ·   ');
  }

  return { tick, applyEvent, priceOf, changeOf, tickerText, prices };
}
