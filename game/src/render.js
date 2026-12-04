// Every pixel of LEXCHANGE: a dark trading terminal in saturated green and gold. The renderer
// only paints — it never changes game state. It also records the clickable zones of the frame
// it just drew, so the input layer can hit-test clicks against them.
import { DAY_GOALS, DAYS, LETTERS } from './config.js';

export const FIELD_W = 1280;
export const FIELD_H = 720;

const BG = '#070d0a';
const PANEL = '#101c15';
const PANEL2 = '#152620';
const LINE = '#24402f';
const GREEN = '#00e676';
const GREEN_DIM = '#34d399';
const GOLD = '#fbbf24';
const GOLD_SOFT = '#fde68a';
const RED = '#f87171';
const TEXT = '#e9f7ee';
const MUTED = '#8fb39e';
const DARK_TEXT = '#06281a';

let zones = [];
export function getZones() { return zones; }

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = PANEL, stroke = LINE) {
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = TEXT, weight = 'bold', font = 'Arial, sans-serif', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function mono(ctx, str, x, y, size, color = TEXT, weight = 'bold', align = 'left') {
  text(ctx, str, x, y, size, color, weight, '"Courier New", monospace', align);
}

function fmt(n) {
  return n.toLocaleString('en-US');
}

function fmtMoney(n) {
  return '$' + fmt(Math.round(n));
}

function fmtTime(seconds) {
  if (!isFinite(seconds)) return '∞';
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function starsString(stars) {
  return '★'.repeat(stars) + '☆'.repeat(3 - stars);
}

function gradeFor(stars) {
  return stars === 3 ? 'S' : stars === 2 ? 'A' : stars === 1 ? 'B' : 'C';
}

/** The top bar: logo, day, clock, cash, portfolio, goal, score, combo — 8 readouts at a glance. */
function drawHud(ctx, world) {
  const s = world.state;
  ctx.fillStyle = '#0b1710';
  ctx.fillRect(0, 0, FIELD_W, 54);
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 54, FIELD_W, 2);
  text(ctx, 'LEXCHANGE', 16, 28, 26, GREEN, '900');
  text(ctx, 'THE WORD STOCK EXCHANGE', 186, 29, 11, MUTED, 'bold');
  const items = s.mode === 'free'
    ? [
        ['MODE', 'FREE MARKET', GOLD],
        ['CASH', fmtMoney(s.cash), TEXT],
        ['PORTFOLIO', fmtMoney(world.portfolioValue()), GREEN],
        ['WORDS SOLD', String(s.freeWords), TEXT],
        ['SCORE', fmt(s.score), GOLD],
        ['COMBO', 'x' + s.combo, s.combo >= 2 ? GOLD : MUTED],
      ]
    : [
        ['DAY', `${s.day} / ${DAYS}`, TEXT],
        ['CLOCK', fmtTime(s.timeLeft), s.timeLeft <= 15 ? RED : TEXT],
        ['CASH', fmtMoney(s.cash), TEXT],
        ['PORTFOLIO', fmtMoney(world.portfolioValue()), GREEN],
        ['GOAL', `${fmtMoney(world.portfolioValue())} / ${fmtMoney(s.goal)}`, world.portfolioValue() >= s.goal ? GREEN : GOLD],
        ['SCORE', fmt(s.score), GOLD],
        ['COMBO', 'x' + s.combo, s.combo >= 2 ? GOLD : MUTED],
      ];
  let x = 400;
  for (const [label, value, color] of items) {
    text(ctx, label, x, 18, 10, MUTED, 'bold');
    mono(ctx, value, x, 38, 17, color, '900');
    x += label === 'GOAL' ? 172 : 118;
    if (x > 1260) break;
  }
  // Goal progress bar, thin, under the HUD.
  if (s.mode === 'campaign') {
    const p = world.goalProgress();
    ctx.fillStyle = '#0a1a12';
    ctx.fillRect(400, 50, 380, 4);
    ctx.fillStyle = p >= 1 ? GREEN : GOLD;
    ctx.fillRect(400, 50, 380 * p, 4);
  }
}

/** The scrolling ticker tape of every letter's price and move. */
function drawTicker(ctx, world) {
  const s = world.state;
  const line = world.market.tickerText();
  ctx.fillStyle = '#0d1a13';
  ctx.fillRect(0, 56, FIELD_W, 24);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 56, FIELD_W, 24);
  ctx.clip();
  const width = ctx.measureText(line).width + 120;
  const offset = -(s.tickerOffset % width);
  ctx.font = 'bold 13px "Courier New", monospace';
  ctx.fillStyle = GREEN_DIM;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let x = offset; x < FIELD_W; x += width) ctx.fillText(line, x, 69);
  ctx.restore();
}

/** Today's active event, as a banner under the ticker. */
function drawEventBanner(ctx, world) {
  const s = world.state;
  if (!s.event) return;
  const ev = s.event;
  ctx.fillStyle = ev.good ? '#3a2c00' : '#2c0d0d';
  ctx.fillRect(0, 80, FIELD_W, 26);
  text(ctx, `⚡ ${ev.name} — ${ev.tag} · ACTIVE TODAY`, 16, 94, 13, GOLD, 'bold');
  text(ctx, 'EVENT ACTIVE TODAY', 1240, 94, 11, MUTED, 'bold', 'Arial, sans-serif', 'right');
}

/** The market board: 26 letter stocks, each with price and move. Click one to buy it. */
function drawMarketBoard(ctx, world) {
  const s = world.state;
  panel(ctx, 16, 116, 296, 536);
  text(ctx, 'LETTER MARKET', 28, 136, 14, GREEN, '900');
  text(ctx, 'CLICK A LETTER TO BUY IT', 300, 136, 10, MUTED, 'bold', 'Arial, sans-serif', 'right');
  const cols = 2;
  const tw = 132;
  const th = 32;
  const gapX = 8;
  const gapY = 4;
  const x0 = 24;
  const y0 = 152;
  LETTERS.forEach((letter, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = x0 + col * (tw + gapX);
    const y = y0 + row * (th + gapY);
    const price = world.market.priceOf(letter);
    const change = world.market.changeOf(letter);
    const owned = s.owned[letter] ?? 0;
    const afford = s.cash >= price;
    rr(ctx, x, y, tw, th, 5);
    ctx.fillStyle = owned > 0 ? '#1d3a28' : '#132019';
    ctx.fill();
    ctx.strokeStyle = owned > 0 ? GREEN : LINE;
    ctx.lineWidth = owned > 0 ? 1.5 : 1;
    ctx.stroke();
    text(ctx, letter, x + 10, y + 17, 17, TEXT, '900');
    mono(ctx, '$' + price, x + 34, y + 12, 13, afford ? TEXT : RED, 'bold');
    const pct = Math.round(change * 100);
    mono(ctx, (change >= 0 ? '▲' : '▼') + Math.abs(pct) + '%', x + 34, y + 25, 11, change >= 0 ? GREEN : RED, 'bold');
    if (owned > 0) {
      rr(ctx, x + tw - 26, y + 5, 21, 14, 7);
      ctx.fillStyle = GOLD;
      ctx.fill();
      text(ctx, 'x' + owned, x + tw - 15, y + 12, 10, DARK_TEXT, '900', 'Arial, sans-serif', 'center');
    }
    zones.push({ x, y, w: tw, h: th, action: 'buy', arg: letter });
  });
  text(ctx, 'PRICES TICK EVERY 1s — BUY LOW,', 28, 632, 10, MUTED, 'bold');
  text(ctx, 'SELL THE WORD HIGH.', 28, 646, 10, MUTED, 'bold');
}

/** The word tray: the word being built, its live value, SELL, and the feedback line. */
function drawWordArea(ctx, world) {
  const s = world.state;
  panel(ctx, 328, 116, 624, 536);
  text(ctx, 'YOUR WORD — TYPE LETTERS YOU OWN', 344, 136, 14, GREEN, '900');
  const value = world.currentWordValue();
  const word = s.current.join('');
  // Word tiles.
  const tileW = 62;
  const tileH = 62;
  const gap = 8;
  const startX = 344;
  const y = 156;
  for (let i = 0; i < 8; i++) {
    const x = startX + i * (tileW + gap);
    rr(ctx, x, y, tileW, tileH, 8);
    ctx.fillStyle = i < s.current.length ? '#1d3a28' : '#0d1a13';
    ctx.fill();
    ctx.strokeStyle = i < s.current.length ? GREEN : LINE;
    ctx.lineWidth = i < s.current.length ? 2 : 1;
    ctx.stroke();
    if (i < s.current.length) {
      text(ctx, s.current[i], x + tileW / 2, y + 32, 34, TEXT, '900', 'Arial, sans-serif', 'center');
      mono(ctx, '$' + world.market.priceOf(s.current[i]), x + tileW / 2, y + 52, 10, MUTED, 'bold', 'center');
    }
  }
  // Live value + SELL.
  text(ctx, 'LIVE VALUE', 344, 244, 11, MUTED, 'bold');
  mono(ctx, word.length >= 3 ? fmtMoney(value) : '—', 344, 272, 34, word.length >= 3 ? GOLD : MUTED, '900');
  text(ctx, word.length >= 3 ? `WORD VALUE = LETTERS × LENGTH BONUS × COMBO x${s.combo}` : 'BUILD A 3–8 LETTER WORD TO SEE ITS VALUE', 344, 296, 11, MUTED, 'bold');
  rr(ctx, 700, 236, 236, 62, 10);
  ctx.fillStyle = word.length >= 3 ? GREEN : '#1c2b22';
  ctx.fill();
  text(ctx, 'SELL WORD ⏎', 818, 268, 22, word.length >= 3 ? DARK_TEXT : MUTED, '900', 'Arial, sans-serif', 'center');
  zones.push({ x: 700, y: 236, w: 236, h: 62, action: 'sell' });
  rr(ctx, 700, 306, 236, 34, 8);
  ctx.fillStyle = PANEL2;
  ctx.fill();
  ctx.strokeStyle = LINE;
  ctx.stroke();
  text(ctx, 'CLEAR  (ESC)', 818, 324, 13, TEXT, 'bold', 'Arial, sans-serif', 'center');
  zones.push({ x: 700, y: 306, w: 236, h: 34, action: 'clear' });
  // Feedback banner.
  if (s.feedback) {
    rr(ctx, 344, 352, 592, 44, 8);
    ctx.fillStyle = s.feedback.kind === 'good' ? '#0f2e1a' : s.feedback.kind === 'info' ? '#2c2305' : '#2e0f0f';
    ctx.fill();
    ctx.strokeStyle = s.feedback.kind === 'good' ? GREEN : s.feedback.kind === 'info' ? GOLD : RED;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, s.feedback.text, 360, 375, 14, s.feedback.kind === 'good' ? GREEN : s.feedback.kind === 'info' ? GOLD_SOFT : RED, 'bold');
  } else {
    text(ctx, 'TIP: rare letters Q Z J X pay 25% extra — QUARTZ is worth a fortune today.', 344, 375, 12, MUTED, 'bold');
  }
  // Owned hand.
  text(ctx, 'YOUR LETTERS — CLICK ONE TO ADD IT TO THE WORD', 344, 420, 12, GREEN, '900');
  const ownedLetters = Object.keys(s.owned).filter((l) => s.owned[l] > 0).sort();
  if (ownedLetters.length === 0) {
    text(ctx, 'No letters yet — buy some on the market board (left).', 344, 462, 14, MUTED, 'bold');
  } else {
    ownedLetters.forEach((letter, i) => {
      const col = i % 10;
      const row = Math.floor(i / 10);
      const x = 344 + col * 58;
      const hy = 436 + row * 58;
      rr(ctx, x, hy, 50, 50, 8);
      ctx.fillStyle = '#1d3a28';
      ctx.fill();
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(ctx, letter, x + 25, hy + 22, 22, TEXT, '900', 'Arial, sans-serif', 'center');
      text(ctx, 'x' + s.owned[letter], x + 25, hy + 42, 11, GOLD, 'bold', 'Arial, sans-serif', 'center');
      zones.push({ x, y: hy, w: 50, h: 50, action: 'type', arg: letter });
    });
  }
  // How the money works, one line.
  text(ctx, 'WORD VALUE = SUM OF LETTER PRICES × LENGTH BONUS × RARE BONUS × COMBO — SCORE = $ × 10', 344, 628, 11, MUTED, 'bold');
}

/** Right rail: goal progress, words sold, best word, controls. */
function drawRightRail(ctx, world) {
  const s = world.state;
  panel(ctx, 968, 116, 296, 536);
  if (s.mode === 'campaign') {
    text(ctx, `DAY ${s.day} GOAL`, 984, 136, 14, GREEN, '900');
    mono(ctx, `${fmtMoney(world.portfolioValue())} / ${fmtMoney(s.goal)}`, 984, 162, 20, world.portfolioValue() >= s.goal ? GREEN : GOLD, '900');
    const p = world.goalProgress();
    ctx.fillStyle = '#0a1a12';
    rr(ctx, 984, 180, 264, 14, 7);
    ctx.fill();
    ctx.fillStyle = p >= 1 ? GREEN : GOLD;
    if (p > 0) { rr(ctx, 984, 180, Math.max(14, 264 * p), 14, 7); ctx.fill(); }
    text(ctx, p >= 1 ? 'GOAL REACHED ✓ — KEEP TRADING!' : `${Math.round(p * 100)}% OF TODAY'S GOAL`, 984, 212, 11, p >= 1 ? GREEN : MUTED, 'bold');
    text(ctx, `TIME LEFT ${fmtTime(s.timeLeft)}`, 984, 234, 12, s.timeLeft <= 15 ? RED : TEXT, 'bold');
    text(ctx, `DAY ${s.day} OF ${DAYS} — GOAL ${fmtMoney(s.goal)}`, 984, 252, 11, MUTED, 'bold');
  } else {
    text(ctx, 'FREE MARKET', 984, 136, 14, GREEN, '900');
    text(ctx, 'NO CLOCK, NO GOAL — JUST TRADE.', 984, 160, 11, MUTED, 'bold');
    mono(ctx, `${s.freeWords} WORDS SOLD`, 984, 186, 16, GOLD, '900');
    text(ctx, 'PRESS C FOR THE CAMPAIGN MAP', 984, 212, 11, MUTED, 'bold');
  }
  text(ctx, 'WORDS SOLD TODAY', 984, 286, 12, GREEN, '900');
  const sold = s.wordsSold.slice(-6).reverse();
  if (sold.length === 0) {
    text(ctx, 'Nothing sold yet.', 984, 312, 13, MUTED, 'bold');
  } else {
    sold.forEach((entry, i) => {
      mono(ctx, entry.word, 984, 310 + i * 24, 14, TEXT, 'bold');
      mono(ctx, '+' + fmtMoney(entry.value), 1248, 310 + i * 24, 14, GREEN, 'bold', 'right');
    });
  }
  const by = 310 + Math.max(sold.length, 1) * 24 + 14;
  text(ctx, 'BEST WORD', 984, by, 12, GREEN, '900');
  if (s.bestWord) {
    mono(ctx, `${s.bestWord.word}  ${fmtMoney(s.bestWord.value)}`, 984, by + 24, 18, GOLD, '900');
  } else {
    text(ctx, '—', 984, by + 24, 18, MUTED, 'bold');
  }
  text(ctx, 'CONTROLS', 984, by + 58, 12, GREEN, '900');
  const controls = ['CLICK letter — buy it', 'TYPE — add a letter', 'ENTER — sell the word', 'BKSP — remove a letter', 'ESC — clear the word', 'M — mute · P — pause'];
  controls.forEach((line, i) => text(ctx, line, 984, by + 80 + i * 20, 12, MUTED, 'bold'));
}

function drawPlay(ctx, world) {
  drawHud(ctx, world);
  drawTicker(ctx, world);
  drawEventBanner(ctx, world);
  drawMarketBoard(ctx, world);
  drawWordArea(ctx, world);
  drawRightRail(ctx, world);
  text(ctx, 'LEXCHANGE — BUY LOW · SPELL SMART · SELL HIGH', 16, 700, 11, MUTED, 'bold');
  text(ctx, 'CLICK = BUY · TYPE = BUILD · ENTER = SELL · ESC = CLEAR', 1264, 700, 11, MUTED, 'bold', 'Arial, sans-serif', 'right');
}

function drawTitle(ctx, world) {
  const s = world.state;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  // Ticker at the bottom for atmosphere.
  ctx.fillStyle = '#0d1a13';
  ctx.fillRect(0, 692, FIELD_W, 28);
  text(ctx, 'LEXCHANGE', 640, 108, 84, GREEN, '900', 'Arial, sans-serif', 'center');
  text(ctx, 'T H E   W O R D   S T O C K   E X C H A N G E', 640, 168, 20, GOLD, 'bold', 'Arial, sans-serif', 'center');
  text(ctx, 'Letters are stocks. Words are the product. Buy low, spell smart, sell high.', 640, 202, 16, TEXT, 'bold', 'Arial, sans-serif', 'center');
  // How-to-play panel: rules, controls, twist, scoring.
  panel(ctx, 140, 232, 1000, 250);
  const cols = [
    { title: 'HOW IT WORKS', lines: ['1. BUY letters on the market', '2. TYPE them into a word', '3. ENTER sells it for cash', '4. Cash + letters = portfolio'] },
    { title: 'THE TWIST', lines: ['Letter prices tick every 1s', 'Vowels crash, Q surges 3x', 'Events hit between days', 'Rare letters pay +25%'] },
    { title: 'THE CAMPAIGN', lines: ['7 trading days, 90s each', 'A portfolio goal every day', 'Pick 1 of 3 events nightly', 'Beat the goal, earn ★★★'] },
    { title: 'CONTROLS', lines: ['CLICK — buy a letter', 'TYPE — build the word', 'ENTER — sell · BKSP — undo', 'ESC — clear · M — mute'] },
  ];
  cols.forEach((col, i) => {
    const x = 170 + i * 245;
    text(ctx, col.title, x, 258, 14, GREEN, '900');
    col.lines.forEach((line, j) => text(ctx, line, x, 288 + j * 26, 13, TEXT, 'bold'));
  });
  text(ctx, '2,700+ WORDS IN THE LEXICON · 26 LETTER STOCKS · 6 MARKET EVENTS · 7 DAYS TO A FORTUNE', 640, 452, 13, MUTED, 'bold', 'Arial, sans-serif', 'center');
  // Buttons.
  rr(ctx, 340, 516, 280, 64, 12);
  ctx.fillStyle = GREEN;
  ctx.fill();
  text(ctx, '▶  START CAMPAIGN', 480, 549, 22, DARK_TEXT, '900', 'Arial, sans-serif', 'center');
  zones.push({ x: 340, y: 516, w: 280, h: 64, action: 'campaign' });
  rr(ctx, 660, 516, 280, 64, 12);
  ctx.fillStyle = PANEL2;
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'FREE MARKET', 800, 549, 22, GOLD, '900', 'Arial, sans-serif', 'center');
  zones.push({ x: 660, y: 516, w: 280, h: 64, action: 'free' });
  text(ctx, 'ENTER — start campaign · F — free market', 640, 606, 13, MUTED, 'bold', 'Arial, sans-serif', 'center');
  if (s.bestScore > 0) text(ctx, `BEST SCORE: ${fmt(s.bestScore)}`, 640, 634, 14, GOLD, 'bold', 'Arial, sans-serif', 'center');
}

function drawEventPick(ctx, world) {
  const s = world.state;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  text(ctx, `DAY ${s.day} CLOSED — THE MARKET OPENS TOMORROW`, 640, 84, 26, GREEN, '900', 'Arial, sans-serif', 'center');
  text(ctx, 'PICK 1 OF 3 MARKET EVENTS — EACH ONE CHANGES TOMORROW’S PRICES', 640, 122, 15, TEXT, 'bold', 'Arial, sans-serif', 'center');
  const cards = s.eventChoices;
  cards.forEach((ev, i) => {
    const x = 100 + i * 380;
    const y = 170;
    panel(ctx, x, y, 340, 340, i === 1 ? '#1a2c1e' : PANEL, i === 1 ? GOLD : LINE);
    text(ctx, ev.icon, x + 170, y + 62, 56, GOLD, '900', 'Arial, sans-serif', 'center');
    text(ctx, ev.name.toUpperCase(), x + 170, y + 118, 22, GREEN, '900', 'Arial, sans-serif', 'center');
    text(ctx, ev.tag, x + 170, y + 148, 12, GOLD, 'bold', 'Arial, sans-serif', 'center');
    // Wrap the description.
    const words = ev.desc.split(' ');
    let line = '';
    let ly = y + 190;
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 30) {
        text(ctx, line.trim(), x + 170, ly, 15, TEXT, 'bold', 'Arial, sans-serif', 'center');
        line = w;
        ly += 26;
      } else line += ' ' + w;
    }
    if (line.trim()) text(ctx, line.trim(), x + 170, ly, 15, TEXT, 'bold', 'Arial, sans-serif', 'center');
    text(ctx, `EFFECT: ${ev.effect}`, x + 170, y + 296, 13, MUTED, 'bold', 'Arial, sans-serif', 'center');
    rr(ctx, x + 90, y + 316, 160, 40, 8);
    ctx.fillStyle = GREEN;
    ctx.fill();
    text(ctx, `PRESS ${i + 1}`, x + 170, y + 337, 16, DARK_TEXT, '900', 'Arial, sans-serif', 'center');
    zones.push({ x, y, w: 340, h: 340, action: 'event', arg: i });
  });
  text(ctx, 'YOUR PORTFOLIO CARRIES OVER — A GOOD EVENT CAN SAVE A BAD DAY.', 640, 566, 14, MUTED, 'bold', 'Arial, sans-serif', 'center');
  text(ctx, `SCORE ${fmt(s.score)} · CASH ${fmtMoney(s.cash)} · PORTFOLIO ${fmtMoney(world.portfolioValue())}`, 640, 596, 15, GOLD, 'bold', 'Arial, sans-serif', 'center');
}

function drawDebrief(ctx, world) {
  const s = world.state;
  const last = s.dayStats[s.dayStats.length - 1] || { day: s.day, goal: s.goal, reached: world.portfolioValue(), stars: 0, words: s.dayWords, earned: s.dayEarned };
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  text(ctx, `DAY ${last.day} — CLOSING BELL`, 640, 76, 34, GREEN, '900', 'Arial, sans-serif', 'center');
  text(ctx, last.reached >= last.goal ? 'GOAL BEATEN — THE FLOOR CHEERS' : 'GOAL MISSED — TOMORROW IS ANOTHER DAY', 640, 116, 16, last.reached >= last.goal ? GREEN : GOLD, 'bold', 'Arial, sans-serif', 'center');
  panel(ctx, 340, 150, 600, 380);
  const rows = [
    ['PORTFOLIO', fmtMoney(last.reached), last.reached >= last.goal ? GREEN : TEXT],
    ['DAY GOAL', fmtMoney(last.goal), TEXT],
    ['WORDS SOLD', String(last.words), TEXT],
    ['CASH EARNED TODAY', '+' + fmtMoney(last.earned), GREEN],
    ['BEST WORD', s.bestWord ? `${s.bestWord.word}  ${fmtMoney(s.bestWord.value)}` : '—', GOLD],
    ['TOTAL SCORE', fmt(s.score), GOLD],
  ];
  rows.forEach(([label, value, color], i) => {
    const y = 186 + i * 44;
    text(ctx, label, 380, y, 15, MUTED, 'bold');
    mono(ctx, value, 900, y, 18, color, '900', 'right');
    if (i < rows.length - 1) {
      ctx.fillStyle = LINE;
      ctx.fillRect(380, y + 20, 520, 1);
    }
  });
  text(ctx, starsString(last.stars), 640, 470, 40, GOLD, '900', 'Arial, sans-serif', 'center');
  text(ctx, `GRADE ${gradeFor(last.stars)} — DAY ${last.day} OF ${DAYS}`, 640, 506, 16, TEXT, 'bold', 'Arial, sans-serif', 'center');
  rr(ctx, 500, 540, 280, 56, 10);
  ctx.fillStyle = GREEN;
  ctx.fill();
  text(ctx, 'CONTINUE ⏎', 640, 569, 20, DARK_TEXT, '900', 'Arial, sans-serif', 'center');
  zones.push({ x: 500, y: 540, w: 280, h: 56, action: 'confirm' });
  text(ctx, `NEXT GOAL: DAY ${Math.min(last.day + 1, DAYS)} — ${fmtMoney(DAY_GOALS[Math.min(last.day, DAYS - 1)])}`, 640, 636, 13, MUTED, 'bold', 'Arial, sans-serif', 'center');
}

function drawCampaign(ctx, world) {
  const s = world.state;
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  text(ctx, 'THE 7-DAY CAMPAIGN', 640, 76, 34, GREEN, '900', 'Arial, sans-serif', 'center');
  text(ctx, 'SEVEN TRADING DAYS. SEVEN GOALS. ONE FORTUNE.', 640, 116, 15, TEXT, 'bold', 'Arial, sans-serif', 'center');
  const nodeW = 150;
  const gap = 16;
  const total = 7 * nodeW + 6 * gap;
  const x0 = (FIELD_W - total) / 2;
  for (let d = 1; d <= DAYS; d++) {
    const x = x0 + (d - 1) * (nodeW + gap);
    const y = 190;
    const stat = s.dayStats.find((st) => st.day === d);
    const isCurrent = d === s.day && !stat;
    const isDone = !!stat;
    panel(ctx, x, y, nodeW, 220, isCurrent ? '#1a2c1e' : PANEL, isCurrent ? GOLD : LINE);
    text(ctx, `DAY ${d}`, x + nodeW / 2, y + 34, 20, isDone ? GREEN : isCurrent ? GOLD : MUTED, '900', 'Arial, sans-serif', 'center');
    mono(ctx, fmtMoney(DAY_GOALS[d - 1]), x + nodeW / 2, y + 70, 16, TEXT, '900', 'center');
    text(ctx, 'GOAL', x + nodeW / 2, y + 92, 11, MUTED, 'bold', 'Arial, sans-serif', 'center');
    if (isDone) {
      text(ctx, starsString(stat.stars), x + nodeW / 2, y + 130, 24, GOLD, '900', 'Arial, sans-serif', 'center');
      text(ctx, `GRADE ${gradeFor(stat.stars)}`, x + nodeW / 2, y + 160, 13, TEXT, 'bold', 'Arial, sans-serif', 'center');
      mono(ctx, fmtMoney(stat.reached), x + nodeW / 2, y + 188, 14, GREEN, 'bold', 'center');
    } else if (isCurrent) {
      text(ctx, '▶ TRADING NOW', x + nodeW / 2, y + 130, 13, GOLD, '900', 'Arial, sans-serif', 'center');
      text(ctx, '90 SECONDS', x + nodeW / 2, y + 160, 13, TEXT, 'bold', 'Arial, sans-serif', 'center');
      text(ctx, 'ON THE CLOCK', x + nodeW / 2, y + 182, 13, TEXT, 'bold', 'Arial, sans-serif', 'center');
    } else {
      text(ctx, 'LOCKED', x + nodeW / 2, y + 130, 13, MUTED, '900', 'Arial, sans-serif', 'center');
      text(ctx, 'BEAT THE DAY', x + nodeW / 2, y + 160, 12, MUTED, 'bold', 'Arial, sans-serif', 'center');
      text(ctx, 'BEFORE IT', x + nodeW / 2, y + 182, 12, MUTED, 'bold', 'Arial, sans-serif', 'center');
    }
  }
  const totalStars = s.dayStats.reduce((a, st) => a + st.stars, 0);
  text(ctx, `STARS EARNED: ${totalStars} / 21`, 640, 470, 20, GOLD, '900', 'Arial, sans-serif', 'center');
  text(ctx, `SCORE ${fmt(s.score)} · CASH ${fmtMoney(s.cash)} · PORTFOLIO ${fmtMoney(world.portfolioValue())} · BEST WORD ${s.bestWord ? s.bestWord.word + ' ' + fmtMoney(s.bestWord.value) : '—'}`, 640, 506, 15, TEXT, 'bold', 'Arial, sans-serif', 'center');
  rr(ctx, 500, 540, 280, 56, 10);
  ctx.fillStyle = GREEN;
  ctx.fill();
  text(ctx, s.day > DAYS ? 'SEE THE FINAL ⏎' : `PLAY DAY ${s.day} ⏎`, 640, 569, 20, DARK_TEXT, '900', 'Arial, sans-serif', 'center');
  zones.push({ x: 500, y: 540, w: 280, h: 56, action: 'confirm' });
  text(ctx, 'PRESS C ANYTIME IN A GAME TO SEE THIS MAP', 640, 636, 13, MUTED, 'bold', 'Arial, sans-serif', 'center');
}

function drawOver(ctx, world) {
  const s = world.state;
  const totalStars = s.dayStats.reduce((a, st) => a + st.stars, 0);
  const daysWon = s.dayStats.filter((st) => st.reached >= st.goal).length;
  const grade = totalStars >= 18 ? 'S' : totalStars >= 14 ? 'A' : totalStars >= 9 ? 'B' : 'C';
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  text(ctx, 'CLOSING BELL — WEEK COMPLETE', 640, 84, 36, GREEN, '900', 'Arial, sans-serif', 'center');
  text(ctx, 'SEVEN DAYS ON THE FLOOR. HERE IS YOUR RECORD.', 640, 126, 15, TEXT, 'bold', 'Arial, sans-serif', 'center');
  panel(ctx, 340, 160, 600, 340);
  const rows = [
    ['FINAL SCORE', fmt(s.score), GOLD],
    ['FINAL GRADE', grade, GOLD],
    ['STARS', `${totalStars} / 21`, TEXT],
    ['DAYS WON', `${daysWon} / ${DAYS}`, TEXT],
    ['WORDS SOLD', String(s.wordsSold.length + s.dayStats.reduce((a, st) => a + st.words, 0)), TEXT],
    ['BEST WORD', s.bestWord ? `${s.bestWord.word}  ${fmtMoney(s.bestWord.value)}` : '—', GOLD],
    ['FINAL CASH', fmtMoney(s.cash), GREEN],
  ];
  rows.forEach(([label, value, color], i) => {
    const y = 196 + i * 40;
    text(ctx, label, 380, y, 15, MUTED, 'bold');
    mono(ctx, value, 900, y, 18, color, '900', 'right');
    if (i < rows.length - 1) {
      ctx.fillStyle = LINE;
      ctx.fillRect(380, y + 18, 520, 1);
    }
  });
  rr(ctx, 500, 530, 280, 56, 10);
  ctx.fillStyle = GREEN;
  ctx.fill();
  text(ctx, 'TRADE AGAIN ⏎', 640, 559, 20, DARK_TEXT, '900', 'Arial, sans-serif', 'center');
  zones.push({ x: 500, y: 530, w: 280, h: 56, action: 'confirm' });
  text(ctx, 'THE MARKET NEVER SLEEPS — NEITHER DOES THE LEXICON.', 640, 626, 13, MUTED, 'bold', 'Arial, sans-serif', 'center');
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4, 8, 6, 0.78)';
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  text(ctx, 'PAUSED', 640, 330, 48, GREEN, '900', 'Arial, sans-serif', 'center');
  text(ctx, 'PRESS P TO RESUME', 640, 380, 16, TEXT, 'bold', 'Arial, sans-serif', 'center');
}

/** Paint one frame for the given screen. Zones are rebuilt every frame. */
export function draw(ctx, world, screen) {
  zones = [];
  if (screen === 'title') { drawTitle(ctx, world); return; }
  if (screen === 'event') { drawEventPick(ctx, world); return; }
  if (screen === 'debrief') { drawDebrief(ctx, world); return; }
  if (screen === 'campaign') { drawCampaign(ctx, world); return; }
  if (screen === 'over') { drawOver(ctx, world); return; }
  drawPlay(ctx, world);
  if (world.state.paused) drawPaused(ctx);
}
