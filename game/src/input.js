// Keyboard and mouse, and nothing else. Every gesture becomes one call on the hooks object
// main.js passes in, so the input layer never touches game state directly.
import { getZones } from './render.js';

export function createInput(canvas, hooks) {
  function hitZone(x, y) {
    for (const zone of getZones()) {
      if (x >= zone.x && x < zone.x + zone.w && y >= zone.y && y < zone.y + zone.h) return zone;
    }
    return null;
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;
    const zone = hitZone(x, y);
    if (!zone) return;
    if (zone.action === 'buy') hooks.buy(zone.arg);
    if (zone.action === 'type') hooks.type(zone.arg);
    if (zone.action === 'sell') hooks.sell();
    if (zone.action === 'clear') hooks.clear();
    if (zone.action === 'campaign') hooks.startCampaign();
    if (zone.action === 'free') hooks.startFree();
    if (zone.action === 'event') hooks.pickEvent(zone.arg);
    if (zone.action === 'confirm') hooks.confirm();
  }

  function onKey(event) {
    if (event.repeat) return;
    const key = event.key;
    if (key === 'Enter' || key === ' ') { event.preventDefault(); hooks.confirm(); return; }
    if (key === 'Backspace') { event.preventDefault(); hooks.remove(); return; }
    if (key === 'Escape') { hooks.clear(); return; }
    if (key === 'm' || key === 'M') { hooks.mute(); return; }
    if (key === 'p' || key === 'P') { hooks.pause(); return; }
    if (key === 'f' || key === 'F') { hooks.startFree(); return; }
    if (key === 'c' || key === 'C') { hooks.showCampaign(); return; }
    if (key >= '1' && key <= '3') { hooks.pickEvent(Number(key) - 1); return; }
    if (/^[a-zA-Z]$/.test(key)) { hooks.type(key.toUpperCase()); }
  }

  canvas.addEventListener('click', onClick);
  window.addEventListener('keydown', onKey);

  return {
    destroy() {
      canvas.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey);
    },
  };
}
