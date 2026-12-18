// Screenshot scenes behind ?shot=play|title|win|loss. Each frame is staged by
// playing the real rules forward with the real AI — the cover is a genuine
// mid-duel position, the win and loss are genuine finished duels — so a
// screenshot always shows exactly what a player would see.

import { endTurn, legalTargets, newGame } from './engine.js';
import { takeTurn } from './ai.js';
import { makeRng } from './rng.js';

function playDuel(seed, playerDiff, keeperDiff, stopWhen, maxTurns = 40) {
  const state = newGame({ seed, difficulty: keeperDiff, round: 1 });
  const rng = makeRng(seed * 31 + 7);
  for (let t = 0; t < maxTurns && !state.over; t++) {
    if (stopWhen && stopWhen(state)) return state;
    takeTurn(state, 'player', playerDiff, rng);
    if (state.over) break;
    endTurn(state);
    takeTurn(state, 'keeper', keeperDiff, rng);
    if (state.over) break;
    endTurn(state);
  }
  return state;
}

const boardCount = (s) => s.board.player.filter(Boolean).length + s.board.keeper.filter(Boolean).length;

// A rich mid-duel: both boards developed, both lanterns dented, a full hand,
// and a card selected so the legal lanes glow.
function stagePlay(seed) {
  for (let s = seed; s < seed + 60; s++) {
    const rich = (st) => st.turn >= 5 && st.turn <= 8 && boardCount(st) >= 4
      && st.board.player.filter(Boolean).length >= 2 && st.board.keeper.filter(Boolean).length >= 2
      && st.heroes.player.hp >= 9 && st.heroes.player.hp <= 21
      && st.heroes.keeper.hp >= 9 && st.heroes.keeper.hp <= 21
      && st.heroes.player.hand.length >= 4 && st.board.player.some((c) => !c)
      && st.board.player.some((c) => c && c.ready);
    const state = playDuel(s, 'adept', 'adept', rich);
    if (rich(state) && !state.over) return state;
  }
  return playDuel(seed, 'adept', 'adept', (st) => st.turn >= 6);
}

function stageWin(seed) {
  for (let s = seed; s < seed + 80; s++) {
    const state = playDuel(s, 'adept', 'novice', null);
    if (state.winner === 'player' && state.turn <= 14 && state.heroes.keeper.deck.length > 0) return state;
  }
  return playDuel(seed, 'adept', 'novice', null);
}

function stageLoss(seed) {
  for (let s = seed; s < seed + 80; s++) {
    const state = playDuel(s, 'novice', 'adept', null);
    if (state.winner === 'keeper' && state.heroes.keeper.hp <= 18 && state.turn <= 16) return state;
  }
  return playDuel(seed, 'novice', 'adept', null);
}

export function stageShot(name, seed) {
  if (name === 'title') return { screen: 'title', state: newGame({ seed, difficulty: 'adept' }), selected: null };
  if (name === 'win') return { screen: 'end', state: stageWin(seed), selected: null, confetti: true };
  if (name === 'loss') return { screen: 'end', state: stageLoss(seed), selected: null };
  const state = stagePlay(seed);
  // Select the priciest affordable creature so its lane choices light up.
  let selected = null;
  state.heroes.player.hand.forEach((id, i) => {
    const targets = legalTargets(state, 'player', id);
    if (targets.some((t) => t.kind === 'lane')) selected = i;
  });
  return { screen: 'play', state, selected };
}
