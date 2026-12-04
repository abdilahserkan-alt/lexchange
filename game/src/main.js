// LEXCHANGE — boot and main loop. Follows the kit starter's pattern: ?seed=N fixes the
// market, ?shot=<name> stages one scene and paints it twice, otherwise the game runs live.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY_END, EVENT_GAME_OVER, EVENT_INVALID, EVENT_SOLD } from './world.js';
import { draw } from './render.js';
import { createInput } from './input.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;
const shot = params.get('shot');
const random = createRandom(seed);
const sound = createSound();

const canvas = document.getElementById('game');
canvas.width = FIELD.width;
canvas.height = FIELD.height;
const ctx = canvas.getContext('2d');

let best = 0;
try { best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch (err) { best = 0; }

function saveBest(score) {
  if (score <= best) return;
  best = score;
  try { window.localStorage.setItem(BEST_KEY, String(best)); } catch (err) { /* private mode */ }
}

function announce(message) {
  const el = document.getElementById('announcer');
  if (el) el.textContent = message;
}

/** A staged screenshot: paint twice, then signal the harness. */
function runShot(name) {
  const { world, screen } = stageShot(name, random);
  world.setBestScore(best);
  draw(ctx, world, screen);
  draw(ctx, world, screen);
  window.__shotReady = true;
  window.__lexchange = { world, screen, draw };
}

function runGame() {
  const world = createWorld(random);
  world.setBestScore(best);
  let screen = 'title';
  let returnScreen = 'play';
  let lastSecond = -1;

  function startCampaign() {
    world.reset();
    world.setBestScore(best);
    world.startDay(1);
    screen = 'play';
    announce('Campaign started. Day 1 of 7 — buy letters, sell words, beat the goal.');
    sound.event();
  }

  function startFree() {
    world.startFree();
    world.setBestScore(best);
    screen = 'play';
    announce('Free market. No clock, no goal — just trade.');
    sound.event();
  }

  function toDebrief() {
    screen = 'debrief';
    announce(`Day ${world.state.day} closed. Portfolio ${world.portfolioValue()} dollars against a goal of ${world.state.goal}.`);
    sound.bell();
  }

  function toOver() {
    screen = 'over';
    saveBest(world.state.score);
    world.setBestScore(best);
    announce(`Week complete. Final score ${world.state.score}.`);
    sound.bell();
  }

  const hooks = {
    buy(letter) {
      if (screen !== 'play' || world.state.paused) return;
      if (world.buyLetter(letter)) sound.buy();
      else sound.error();
    },
    type(letter) {
      if (screen !== 'play' || world.state.paused) return;
      if (world.typeLetter(letter)) sound.click();
      else sound.error();
    },
    sell() {
      if (screen !== 'play' || world.state.paused) return;
      const result = world.sellWord();
      if (result === EVENT_SOLD) sound.sell();
      else if (result === EVENT_INVALID) sound.error();
    },
    remove() { if (screen === 'play') world.removeLast(); },
    clear() { if (screen === 'play') world.clearWord(); },
    confirm() {
      if (screen === 'title') { startCampaign(); return; }
      if (screen === 'play') {
        if (world.state.paused) return;
        const result = world.sellWord();
        if (result === EVENT_SOLD) sound.sell();
        else if (result === EVENT_INVALID) sound.error();
        return;
      }
      if (screen === 'debrief') {
        world.offerEvents();
        screen = 'event';
        sound.event();
        announce('Pick one of three market events for tomorrow.');
        return;
      }
      if (screen === 'campaign') { screen = returnScreen; return; }
      if (screen === 'over') {
        world.reset();
        world.setBestScore(best);
        screen = 'title';
        return;
      }
    },
    pickEvent(index) {
      if (screen !== 'event') return;
      if (!world.pickEvent(index)) return;
      world.startDay(world.state.day + 1);
      screen = 'play';
      announce(`Day ${world.state.day} — ${world.state.event ? world.state.event.name : 'no event'} is live.`);
      sound.event();
    },
    startCampaign() { if (screen === 'title') startCampaign(); },
    startFree() { startFree(); },
    showCampaign() {
      if (screen === 'play') { returnScreen = 'play'; screen = 'campaign'; }
    },
    mute() {
      sound.setMuted(!sound.muted);
      world.state.muted = sound.muted;
      announce(sound.muted ? 'Sound off.' : 'Sound on.');
    },
    pause() {
      if (screen === 'play') world.state.paused = !world.state.paused;
    },
  };

  createInput(canvas, hooks);

  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (screen === 'play' && !world.state.paused) {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        const event = world.step(STEP);
        if (event === EVENT_DAY_END) toDebrief();
        else if (event === EVENT_GAME_OVER) toOver();
      }
      const sec = Math.ceil(world.state.timeLeft);
      if (sec !== lastSecond && sec <= 5 && sec > 0 && world.state.mode === 'campaign') {
        lastSecond = sec;
        sound.tick();
      }
    }
    draw(ctx, world, screen);
  }
  requestAnimationFrame(frame);

  window.__lexchange = { world, get screen() { return screen; }, draw, startCampaign, startFree };
}

if (shot) runShot(shot);
else runGame();
