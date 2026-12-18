// Lanternfall rules engine — pure state, no DOM, so the same code that runs
// the duel in the browser also runs thousands of headless balance simulations.
// Three lanes; a creature fights the creature opposite it, or the hero behind
// an empty lane. Clan resonance: a creature beside a clan-mate gets +1/+1.
// Every action returns events the renderer turns into lunges, floaters and log.

import { ENERGY_CAP, HAND_LIMIT, HERO_HP, LANES, STARTING_HAND } from './config.js';
import { CARDS, KEEPER_DECK, PLAYER_DECK } from './cards.js';
import { makeRng } from './rng.js';

export const other = (side) => (side === 'player' ? 'keeper' : 'player');
let nextUid = 1;

export function newGame({ seed = 1, difficulty = 'adept', round = 1 } = {}) {
  const rng = makeRng(seed * 7919 + round * 104729);
  const keeperHp = HERO_HP + 2 + (round - 1) * 4; // each rematch the Keeper burns brighter
  const state = {
    seed, difficulty, round, turn: 1, active: 'player', winner: null, over: false,
    heroes: {
      player: hero('You', HERO_HP, rng.shuffle(PLAYER_DECK)),
      keeper: hero('The Keeper', keeperHp, rng.shuffle(KEEPER_DECK)),
    },
    board: { player: [null, null, null], keeper: [null, null, null] },
    log: [], stats: { player: freshStats(), keeper: freshStats() },
    surgeUsed: { player: false, keeper: false }, mulliganUsed: false,
  };
  for (let i = 0; i < STARTING_HAND; i++) { drawCard(state, 'player'); drawCard(state, 'keeper'); }
  // The Keeper goes second and is compensated with a sixth card. (A head
  // start on energy was tried and simulations showed it overcorrected:
  // the mirror match flipped from 60% to 33% for the first player.)
  drawCard(state, 'keeper');
  beginTurn(state, 'player', true);
  pushLog(state, `Round ${round}: your lantern against the Keeper's.`);
  return state;
}

function hero(name, hp, deck) {
  return { name, hp, maxHp: hp, energy: 0, maxEnergy: 0, deck, hand: [], fatigue: 0 };
}
function freshStats() { return { played: 0, damage: 0, biggestHit: 0, creaturesLost: 0 }; }

export function pushLog(state, text, side = null) {
  state.log.push({ text, side });
  if (state.log.length > 40) state.log.shift();
}

export function drawCard(state, side) {
  const h = state.heroes[side];
  if (h.deck.length === 0) {
    h.fatigue += 1;
    damageHero(state, side, h.fatigue, 'fatigue');
    pushLog(state, `${h.name} draws from an empty deck — fatigue ${h.fatigue}!`, side);
    return null;
  }
  const id = h.deck.pop();
  if (h.hand.length >= HAND_LIMIT) { pushLog(state, `${h.name}'s hand is full — ${CARDS[id].name} burns away.`, side); return null; }
  h.hand.push(id);
  return id;
}

export function beginTurn(state, side, first = false) {
  const h = state.heroes[side];
  state.active = side;
  h.maxEnergy = Math.min(ENERGY_CAP, h.maxEnergy + 1);
  h.energy = h.maxEnergy;
  state.surgeUsed[side] = false;
  for (const c of state.board[side]) if (c) { c.ready = true; c.justPlayed = false; }
  if (!first) drawCard(state, side);
}

export function endTurn(state) {
  if (state.over) return [];
  const next = other(state.active);
  if (next === 'player') state.turn += 1;
  beginTurn(state, next);
  pushLog(state, next === 'player' ? `Turn ${state.turn} — your move.` : 'The Keeper stirs…', next);
  return [{ kind: 'turn', side: next }];
}

// --- derived creature numbers (resonance is always live, never baked in) ---
export function hasResonance(state, side, lane) {
  const c = state.board[side][lane];
  if (!c) return false;
  return state.board[side].some((o, i) => o && i !== lane && CARDS[o.cardId].clan === CARDS[c.cardId].clan);
}
export function effAtk(state, side, lane) {
  const c = state.board[side][lane];
  return c ? c.atk + (hasResonance(state, side, lane) ? 1 : 0) : 0;
}
export function effHp(state, side, lane) {
  const c = state.board[side][lane];
  return c ? c.hp + (hasResonance(state, side, lane) ? 1 : 0) : 0;
}
export function faceThreat(state, side, readyOnly = false) {
  // Damage `side` threatens the enemy hero with through open lanes. By default
  // this is next turn's threat (every living creature will be ready), which is
  // what the red telegraph arrows show; readyOnly is this turn's lethal check.
  let total = 0;
  for (let lane = 0; lane < LANES; lane++) {
    const c = state.board[side][lane];
    if (c && (!readyOnly || c.ready) && !state.board[other(side)][lane]) total += effAtk(state, side, lane);
  }
  return total;
}

// Once, before your first play: shuffle your opening hand back and redraw.
export function mulligan(state) {
  if (state.mulliganUsed || state.turn !== 1 || state.stats.player.played > 0 || state.over) return false;
  const h = state.heroes.player;
  h.deck = h.deck.concat(h.hand);
  h.hand = [];
  // Deterministic reshuffle from the duel seed so replays stay exact.
  const rng = makeRng(state.seed * 31 + 999);
  h.deck = rng.shuffle(h.deck);
  for (let i = 0; i < STARTING_HAND; i++) drawCard(state, 'player');
  state.mulliganUsed = true;
  pushLog(state, 'You mulligan: a fresh opening hand.', 'player');
  return true;
}

// --- damage, death, winning -------------------------------------------------
export function damageHero(state, side, n, source = '') {
  const h = state.heroes[side];
  h.hp -= n;
  if (h.hp <= 0 && !state.over) {
    state.over = true;
    state.winner = other(side);
    pushLog(state, side === 'keeper' ? "The Keeper's lantern goes out!" : 'Your lantern goes out…', state.winner);
  }
  return { kind: 'heroDamage', side, n, source };
}

function damageCreature(state, side, lane, n, venom = false) {
  const c = state.board[side][lane];
  if (!c || n <= 0) return null;
  if (c.aegis) {
    c.aegis = false;
    pushLog(state, `${CARDS[c.cardId].name}'s Aegis shatters — no damage.`, side);
    return { kind: 'aegisBreak', side, lane };
  }
  c.hp -= n;
  const dead = effHp(state, side, lane) <= 0 || venom;
  const ev = { kind: 'creatureDamage', side, lane, n, venom, dead, cardId: c.cardId };
  if (dead) {
    state.board[side][lane] = null;
    state.stats[side].creaturesLost += 1;
    pushLog(state, `${CARDS[c.cardId].name} is destroyed${venom ? ' by venom' : ''}.`, side);
  }
  return ev;
}

function healHero(state, side, n) {
  const h = state.heroes[side];
  const healed = Math.min(n, h.maxHp - h.hp);
  h.hp += healed;
  return { kind: 'heal', side, n: healed };
}

// --- playing cards ------------------------------------------------------------
export function legalTargets(state, side, cardId) {
  const def = CARDS[cardId];
  if (def.type === 'creature') {
    return state.board[side].map((c, lane) => (c ? null : { kind: 'lane', lane })).filter(Boolean);
  }
  switch (def.spell.kind) {
    case 'damageAny': case 'blessing': {
      const t = [{ kind: 'hero', side: 'player' }, { kind: 'hero', side: 'keeper' }];
      for (const s of ['player', 'keeper']) for (let lane = 0; lane < LANES; lane++)
        if (state.board[s][lane]) t.push({ kind: 'creature', side: s, lane });
      return t;
    }
    case 'damageCreature': case 'pact': {
      const t = [];
      for (const s of ['player', 'keeper']) for (let lane = 0; lane < LANES; lane++)
        if (state.board[s][lane]) t.push({ kind: 'creature', side: s, lane });
      return t;
    }
    default: return [{ kind: 'none' }];
  }
}

export function canPlay(state, side, handIndex) {
  const id = state.heroes[side].hand[handIndex];
  if (!id || state.over || state.active !== side) return false;
  if (CARDS[id].cost > state.heroes[side].energy) return false;
  return legalTargets(state, side, id).length > 0;
}

export function playCard(state, side, handIndex, target) {
  const h = state.heroes[side];
  const id = h.hand[handIndex];
  if (!id || !canPlay(state, side, handIndex)) return null;
  const def = CARDS[id];
  const legal = legalTargets(state, side, id);
  const ok = legal.some((t) => JSON.stringify(t) === JSON.stringify(target));
  if (!ok) return null;
  h.hand.splice(handIndex, 1);
  h.energy -= def.cost;
  state.stats[side].played += 1;
  const events = [{ kind: 'play', side, cardId: id, target }];
  if (def.type === 'creature') {
    const lane = target.lane;
    state.board[side][lane] = {
      uid: nextUid++, cardId: id, atk: def.atk, hp: def.hp, maxHp: def.hp,
      ready: def.kw.includes('swift'), justPlayed: true, aegis: def.kw.includes('aegis'),
    };
    pushLog(state, `${side === 'player' ? 'You play' : 'The Keeper plays'} ${def.name} (${def.atk}/${def.hp}) in lane ${lane + 1}.`, side);
    if (hasResonance(state, side, lane)) {
      pushLog(state, `${def.name} resonates with its clan: +1/+1!`, side);
      // Resonance Surge: the first resonating creature each turn refunds 1
      // energy, so sequencing a hand around clan matches pays for itself.
      if (!state.surgeUsed[side]) {
        state.surgeUsed[side] = true;
        h.energy += 1;
        pushLog(state, `Resonance Surge: ${side === 'player' ? 'you regain' : 'the Keeper regains'} 1 energy.`, side);
        events.push({ kind: 'surge', side, lane });
      }
    }
    if (def.onPlay) events.push(...resolveOnPlay(state, side, lane, def.onPlay));
  } else {
    pushLog(state, `${side === 'player' ? 'You cast' : 'The Keeper casts'} ${def.name}.`, side);
    events.push(...resolveSpell(state, side, def.spell, target));
  }
  return events;
}

function resolveOnPlay(state, side, lane, gift) {
  const foe = other(side);
  switch (gift.kind) {
    case 'draw': drawCard(state, side); return [{ kind: 'draw', side }];
    case 'healHero': return [healHero(state, side, gift.n)];
    case 'burnHero': state.stats[side].damage += gift.n; return [damageHero(state, foe, gift.n, 'gift')];
    case 'blessMate': {
      const mates = state.board[side].map((c, i) => (c && i !== lane ? i : -1)).filter((i) => i >= 0);
      if (!mates.length) return [];
      const mate = state.board[side][mates[0]];
      mate.atk += gift.n; mate.hp += gift.n; mate.maxHp += gift.n;
      pushLog(state, `${CARDS[mate.cardId].name} is blessed +1/+1.`, side);
      return [{ kind: 'buff', side, lane: mates[0] }];
    }
    default: return [];
  }
}

function resolveSpell(state, side, spell, target) {
  const foe = other(side);
  const events = [];
  const hitCreature = (s, lane, n) => { const e = damageCreature(state, s, lane, n); if (e) events.push(e); };
  switch (spell.kind) {
    case 'damageAny':
      if (target.kind === 'hero') { state.stats[side].damage += spell.n; events.push(damageHero(state, target.side, spell.n, 'spell')); }
      else hitCreature(target.side, target.lane, spell.n);
      break;
    case 'damageCreature': hitCreature(target.side, target.lane, spell.n); break;
    case 'pact':
      hitCreature(target.side, target.lane, spell.n);
      events.push(damageHero(state, side, spell.self, 'pact'));
      break;
    case 'nova':
      for (let lane = 0; lane < LANES; lane++) if (state.board[foe][lane]) hitCreature(foe, lane, spell.n);
      break;
    case 'drawHeal': drawCard(state, side); events.push({ kind: 'draw', side }, healHero(state, side, spell.heal)); break;
    case 'blessing':
      if (target.kind === 'hero') events.push(healHero(state, target.side, spell.heal));
      else {
        const c = state.board[target.side][target.lane];
        c.atk += spell.buff; c.hp += spell.buff; c.maxHp += spell.buff;
        pushLog(state, `${CARDS[c.cardId].name} is blessed +${spell.buff}/+${spell.buff}.`, side);
        events.push({ kind: 'buff', side: target.side, lane: target.lane });
      }
      break;
  }
  return events;
}

// --- combat -------------------------------------------------------------------
export function canAttack(state, side, lane) {
  const c = state.board[side][lane];
  return !!c && c.ready && state.active === side && !state.over;
}

export function attack(state, side, lane) {
  if (!canAttack(state, side, lane)) return null;
  const foe = other(side);
  const attacker = state.board[side][lane];
  const defender = state.board[foe][lane];
  attacker.ready = false;
  const atk = effAtk(state, side, lane);
  const events = [{ kind: 'attack', side, lane, cardId: attacker.cardId, targetLane: lane, face: !defender }];
  state.stats[side].biggestHit = Math.max(state.stats[side].biggestHit, atk);
  if (!defender) {
    state.stats[side].damage += atk;
    pushLog(state, `${CARDS[attacker.cardId].name} strikes ${state.heroes[foe].name} for ${atk}!`, side);
    events.push(damageHero(state, foe, atk, 'attack'));
    if (CARDS[attacker.cardId].kw.includes('leech')) events.push(healHero(state, side, atk));
  } else {
    const retaliation = effAtk(state, foe, lane);
    const venom = CARDS[attacker.cardId].kw.includes('venom');
    pushLog(state, `${CARDS[attacker.cardId].name} attacks ${CARDS[defender.cardId].name} (${atk} vs ${retaliation}).`, side);
    const e1 = damageCreature(state, foe, lane, atk, venom);
    if (e1) events.push(e1);
    if (CARDS[attacker.cardId].kw.includes('leech') && e1 && e1.kind === 'creatureDamage') events.push(healHero(state, side, atk));
    // The defender strikes back even as it falls — trades are honest in Lanternfall.
    const e2 = damageCreature(state, side, lane, retaliation, CARDS[defender.cardId].kw.includes('venom'));
    if (e2) events.push(e2);
  }
  return events;
}

export function cloneState(state) { return structuredClone(state); }
