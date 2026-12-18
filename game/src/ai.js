// The Keeper's mind — and the autopilot that play-tests the game headlessly.
// It searches one action at a time: every legal play, spell target and attack
// is tried on a cloned state and scored by evaluateBoard, which weighs hero
// health, board presence, resonance, card advantage and the face-damage race.
// Difficulty is honest: Novice adds noise and blunders, Master plays it clean.

import { DIFFICULTIES, LANES } from './config.js';
import { CARDS } from './cards.js';
import { attack, canAttack, canPlay, cloneState, effAtk, effHp, faceThreat, hasResonance, legalTargets, other, playCard } from './engine.js';

const KW_VALUE = { swift: 0.7, aegis: 1.1, venom: 1.4, leech: 0.9 };

export function creatureValue(state, side, lane) {
  const c = state.board[side][lane];
  if (!c) return 0;
  const def = CARDS[c.cardId];
  let v = effAtk(state, side, lane) * 1.15 + effHp(state, side, lane) * 0.85;
  for (const kw of def.kw) v += KW_VALUE[kw] || 0;
  if (c.aegis && def.kw.includes('aegis')) v += 0.4;
  if (hasResonance(state, side, lane)) v += 0.8;
  if (!state.board[other(side)][lane]) v += effAtk(state, side, lane) * 0.35; // open lane = face pressure
  return v;
}

export function evaluateBoard(state, side) {
  const foe = other(side);
  if (state.over) return state.winner === side ? 10000 : -10000;
  const me = state.heroes[side], them = state.heroes[foe];
  let score = (me.hp - them.hp) * 1.25;
  // The race matters more as a lantern dims: damage into a low hero is gold.
  score += faceThreat(state, side) * (them.hp <= 10 ? 0.9 : 0.35);
  score -= faceThreat(state, foe) * (me.hp <= 10 ? 0.9 : 0.35);
  for (let lane = 0; lane < LANES; lane++) {
    score += creatureValue(state, side, lane);
    score -= creatureValue(state, foe, lane);
  }
  score += (me.hand.length - them.hand.length) * 0.85;
  score += (me.deck.length - them.deck.length) * 0.04;
  score -= me.energy * 0.12; // unspent energy is a small waste
  return score;
}

export function candidateActions(state, side) {
  const actions = [];
  for (let i = 0; i < state.heroes[side].hand.length; i++) {
    if (!canPlay(state, side, i)) continue;
    for (const target of legalTargets(state, side, state.heroes[side].hand[i]))
      actions.push({ type: 'play', handIndex: i, target });
  }
  for (let lane = 0; lane < LANES; lane++)
    if (canAttack(state, side, lane)) actions.push({ type: 'attack', lane });
  return actions;
}

export function applyAction(state, side, action) {
  if (action.type === 'play') return playCard(state, side, action.handIndex, action.target);
  return attack(state, side, action.lane);
}

// Choose the single best next action, or null to end the turn. An action must
// beat doing nothing by a margin, so the Keeper holds removal for real threats
// and does not suicide creatures into hopeless trades.
// How much the opponent's best single reply next turn gains them, used by
// Master to discount lines that walk into a devastating answer.
function replyGain(state, side) {
  const foe = other(side);
  const replyState = cloneState(state);
  replyState.active = foe;
  replyState.heroes[foe].energy = Math.min(6, replyState.heroes[foe].maxEnergy + 1);
  replyState.surgeUsed[foe] = false;
  for (const c of replyState.board[foe]) if (c) c.ready = true;
  const replyBase = evaluateBoard(replyState, foe);
  let best = 0;
  for (const reply of candidateActions(replyState, foe)) {
    const rs = cloneState(replyState);
    if (applyAction(rs, foe, reply)) best = Math.max(best, evaluateBoard(rs, foe) - replyBase);
  }
  return best;
}

export function chooseAction(state, side, difficulty, rng) {
  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.adept;
  // Master compares every line against doing nothing under the same reply
  // discount; without that, the discount alone would make it pass its turn.
  const base = evaluateBoard(state, side)
    - (difficulty === 'master' && !state.over ? 0.4 * replyGain(state, side) : 0);
  const scored = [];
  for (const action of candidateActions(state, side)) {
    const sim = cloneState(state);
    if (!applyAction(sim, side, action)) continue;
    let score = evaluateBoard(sim, side);
    if (difficulty === 'master' && !sim.over) score -= 0.4 * replyGain(sim, side);
    // Prefer spending energy and developing the board early in the turn.
    if (action.type === 'play') score += 0.25;
    if (diff.noise) score += (rng.next() - 0.5) * 2 * diff.noise;
    scored.push({ action, score });
  }
  if (!scored.length) return null;
  scored.sort((a, b) => b.score - a.score);
  if (diff.blunder && rng.next() < diff.blunder) {
    const pick = scored[Math.floor(rng.next() * Math.min(4, scored.length))];
    return pick.score > base - 6 ? pick.action : null;
  }
  return scored[0].score > base + 0.05 ? scored[0].action : null;
}

// Play a whole turn at once (headless simulations and screenshot staging).
export function takeTurn(state, side, difficulty, rng, maxActions = 24) {
  const taken = [];
  for (let i = 0; i < maxActions && !state.over; i++) {
    const action = chooseAction(state, side, difficulty, rng);
    if (!action) break;
    if (!applyAction(state, side, action)) break;
    taken.push(action);
  }
  return taken;
}
