// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Trading days in one campaign. */
export const DAYS = 7;

/** Seconds of trading per day. */
export const DAY_SECONDS = 90;

/** Cash the trader starts Day 1 with. */
export const START_CASH = 500;

/** Portfolio goal (cash + letters at market value) for each day, index 0 = Day 1. */
export const DAY_GOALS = [1200, 2000, 3000, 4200, 5600, 7200, 10000];

/** Length bonus on a word sale, by word length (index = length). */
export const LENGTH_BONUS = [0, 0, 0, 1.0, 1.25, 1.5, 1.75, 2.0, 2.5];

/** Extra multiplier when a word uses a rare letter (Q, Z, J, X). */
export const RARE_BONUS = 1.25;

/** Score points per $1 of word sale value. */
export const SCORE_PER_DOLLAR = 10;

/** Combo multiplier caps at x4; +1 per consecutive valid word, reset by an invalid word. */
export const COMBO_MAX = 4;

/** Cash penalty for an invalid word. */
export const INVALID_PENALTY = 25;

/** Letter base values (Scrabble-style): the market price of a letter starts near value x 10. */
export const LETTER_VALUES = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1,
  M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8,
  Y: 4, Z: 10,
};
export const RARE_LETTERS = new Set(['Q', 'Z', 'J', 'X']);
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** Market drift: each tick a letter price moves by up to this fraction, mean-reverting to base. */
export const MARKET = { tickSeconds: 1, maxMove: 0.04, revert: 0.02, minPrice: 2 };

/** The six market events offered between days (pick 1 of 3). */
export const EVENTS = [
  { id: 'vowel-crash', name: 'VOWEL CRASH', desc: 'Vowels A E I O U fall 50% tomorrow. Buy them cheap, sell the words dear.', tag: 'BUY LOW', icon: '−50%', effect: 'VOWELS −50% TOMORROW', good: true },
  { id: 'q-surge', name: 'Q SURGE', desc: 'Rare letters Q Z J X jump +200% tomorrow. Words with rare letters pay triple.', tag: 'RARE BOOM', icon: 'Q×3', effect: 'RARE LETTERS ×3 TOMORROW', good: true },
  { id: 'double-word', name: 'DOUBLE WORD DAY', desc: 'Every word sale pays DOUBLE tomorrow. Volume is king.', tag: 'x2 SALES', icon: '×2', effect: 'ALL SALES ×2 TOMORROW', good: true },
  { id: 'insider-tip', name: 'INSIDER TIP', desc: 'A broker whispers a high-value word and hands you its letters free.', tag: 'FREE LETTERS', icon: '★', effect: 'FREE LETTERS: QUARTZ', good: true },
  { id: 'bull-market', name: 'BULL MARKET', desc: 'Every letter price rises +25% tomorrow. Sell into strength.', tag: 'SELL HIGH', icon: '▲25%', effect: 'ALL PRICES +25% TOMORROW', good: true },
  { id: 'bear-market', name: 'BEAR MARKET', desc: 'Every letter price drops 25% tomorrow. Load up while it is cheap.', tag: 'BUY THE DIP', icon: '▼25%', effect: 'ALL PRICES −25% TOMORROW', good: true },
];

/** The insider tip word (must be in the dictionary). */
export const INSIDER_WORD = 'QUARTZ';

export const PALETTE = {
  backdrop: '#0a0f0a',
  panel: '#101a12',
  panel2: '#14211a',
  line: '#1e3324',
  green: '#22c55e',
  brightGreen: '#4ade80',
  gold: '#f2c94c',
  amber: '#f59e0b',
  red: '#ef4444',
  text: '#e8f5e9',
  muted: '#8aa893',
  dim: '#5c7a64',
  tile: '#16241b',
  tileHot: '#1d3a24',
  blue: '#38bdf8',
  purple: '#c084fc',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lexchange.best';
