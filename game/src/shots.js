// Staged scenes for screenshots: each one puts the world into a fixed, readable state and
// returns the screen that shows it. The same seed always gives the same frame.
import { createWorld } from './world.js';

export const SHOTS = ['trading', 'events', 'debrief', 'campaign'];

/** Build a world staged for the named shot and return { world, screen }. */
export function stageShot(name, random) {
  const world = createWorld(random);
  const screen = world.stage(SHOTS.includes(name) ? name : 'trading');
  return { world, screen };
}
