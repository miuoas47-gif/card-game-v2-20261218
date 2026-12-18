// Mouse and keyboard mapping: converts canvas clicks and keys into intents the
// main loop understands (select a card, pick a lane/target, attack, end turn).

import { LAYOUT } from './config.js';
import { END_BUTTONS, MULLIGAN_BUTTON, TITLE_BUTTONS, boardCardRect, handCardRect, heroRect, laneSlotRect } from './render.js';

export const inside = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

export function hitTest(state, ui, x, y) {
  if (ui.help) return { type: 'closeHelp' };
  if (ui.screen === 'title') {
    if (inside(x, y, TITLE_BUTTONS.play)) return { type: 'start' };
    for (const d of ['novice', 'adept', 'master'])
      if (inside(x, y, TITLE_BUTTONS[d])) return { type: 'difficulty', value: d };
    return null;
  }
  if (ui.screen === 'end') {
    if (inside(x, y, END_BUTTONS.again)) return { type: 'again' };
    if (inside(x, y, END_BUTTONS.title)) return { type: 'title' };
    return null;
  }
  if (ui.canMulligan && inside(x, y, MULLIGAN_BUTTON)) return { type: 'mulligan' };
  if (inside(x, y, LAYOUT.endTurn)) return { type: 'endTurn' };
  // hand first (it overlaps the board's lower edge), topmost card last drawn
  const hand = state.heroes.player.hand;
  for (let i = hand.length - 1; i >= 0; i--)
    if (inside(x, y, handCardRect(i, hand.length))) return { type: 'hand', index: i };
  for (const side of ['keeper', 'player']) {
    if (inside(x, y, heroRect(side))) return { type: 'hero', side };
    for (let lane = 0; lane < 3; lane++) {
      if (state.board[side][lane] && inside(x, y, boardCardRect(side, lane)))
        return { type: 'creature', side, lane };
      if (side === 'player' && inside(x, y, laneSlotRect(side, lane)))
        return { type: 'lane', lane };
    }
  }
  return null;
}

export function hoverHandIndex(state, x, y) {
  const hand = state.heroes.player.hand;
  for (let i = hand.length - 1; i >= 0; i--)
    if (inside(x, y, handCardRect(i, hand.length))) return i;
  return null;
}

export function keyIntent(key, ui) {
  const k = key.toLowerCase();
  if (k === 'h') return { type: 'help' };
  if (k === 'm') return { type: 'mute' };
  if (ui.screen === 'title' && (k === 'enter' || k === ' ')) return { type: 'start' };
  if (ui.screen === 'end' && (k === 'enter' || k === 'r')) return { type: 'again' };
  if (ui.screen !== 'play') return null;
  if (k === 'escape') return { type: 'cancel' };
  if (k === ' ') return { type: 'endTurn' };
  if (/^[1-8]$/.test(k)) return { type: 'hand', index: Number(k) - 1 };
  const lane = { q: 0, w: 1, e: 2 }[k];
  if (lane !== undefined) return { type: 'lane', lane };
  if (k === 'a') return { type: 'attackLane', lane: 0 };
  if (k === 's') return { type: 'attackLane', lane: 1 };
  if (k === 'd') return { type: 'attackLane', lane: 2 };
  return null;
}
