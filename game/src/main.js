// Lanternfall Duels — main loop and turn orchestration. Owns the UI state,
// steps the Keeper's turn one visible action at a time, and turns engine
// events into lunges, damage numbers, particles and sound.

import { CARDS } from './cards.js';
import { attack, canAttack, canPlay, endTurn, legalTargets, mulligan, newGame, playCard } from './engine.js';
import { applyAction, chooseAction } from './ai.js';
import { makeRng } from './rng.js';
import { Effects } from './effects.js';
import { Sound } from './audio.js';
import { boardCardRect, drawScene, handCardRect, heroRect } from './render.js';
import { hitTest, hoverHandIndex, keyIntent } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed')) || 7;

const fx = new Effects();
const sound = new Sound();
const ui = {
  screen: 'title', difficulty: 'adept', selected: null, hover: null,
  targets: [], help: false, muted: false, time: 0, banner: null, canMulligan: false,
  bornAt: new Map(), keeperTimer: 0,
};
let state = newGame({ seed: seedParam, difficulty: ui.difficulty });
let aiRng = makeRng(seedParam * 131 + 17);
let duelSeed = seedParam;

if (shotName) {
  const staged = stageShot(shotName, seedParam);
  state = staged.state;
  ui.screen = staged.screen;
  ui.difficulty = state.difficulty;
  ui.time = 2.4; // frozen, flattering light
  if (staged.selected !== null && staged.selected !== undefined) selectCard(staged.selected, true);
  if (staged.confetti) { fx.confetti(1280, 720); for (let i = 0; i < 90; i++) fx.update(1 / 30); }
  refreshTargets();
  drawScene(ctx, state, ui, fx);
  window.__lanternfallReady = true;
} else {
  requestAnimationFrame(frame);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ui.time += dt;
  if (ui.banner) { ui.banner.t += dt; if (ui.banner.t > 1.5) ui.banner = null; }
  fx.update(dt);
  if (ui.screen === 'play' && state.active === 'keeper' && !state.over) {
    ui.keeperTimer -= dt;
    if (ui.keeperTimer <= 0) { keeperStep(); ui.keeperTimer = 0.72; }
  }
  drawScene(ctx, state, ui, fx);
  requestAnimationFrame(frame);
}

function announce(text) { if (statusEl) statusEl.textContent = text; }

function startDuel(round = 1) {
  duelSeed = Math.floor(Math.random() * 100000) + 1;
  state = newGame({ seed: duelSeed, difficulty: ui.difficulty, round });
  aiRng = makeRng(duelSeed * 131 + 17);
  ui.screen = 'play';
  ui.selected = null;
  ui.bornAt.clear();
  refreshTargets();
  ui.banner = { text: round > 1 ? `ROUND ${round}` : 'DUEL!', t: 0 };
  sound.ensure(); sound.startMusic(); sound.play('turn');
  announce(`Round ${round}. Your move. You have ${state.heroes.player.energy} energy.`);
}

function refreshTargets() {
  ui.canMulligan = ui.screen === 'play' && !state.mulliganUsed && state.turn === 1
    && state.stats.player.played === 0 && state.active === 'player' && !state.over;
  ui.targets = ui.selected !== null && state.heroes.player.hand[ui.selected]
    ? legalTargets(state, 'player', state.heroes.player.hand[ui.selected])
    : [];
}

function selectCard(index, silent = false) {
  if (index >= state.heroes.player.hand.length) return;
  if (!canPlay(state, 'player', index)) {
    if (!silent) {
      const def = CARDS[state.heroes.player.hand[index]];
      const r = handCardRect(index, state.heroes.player.hand.length);
      fx.addFloater(r.x + r.w / 2, r.y - 8, def.cost > state.heroes.player.energy ? `Needs ${def.cost} energy` : 'No legal target', '#ffb3b3', 21);
      sound.play('click');
    }
    return;
  }
  ui.selected = ui.selected === index && !silent ? null : index;
  refreshTargets();
  if (!silent) sound.play('click');
  if (ui.selected !== null) announce(`${CARDS[state.heroes.player.hand[index]].name} selected. Choose a target.`);
}

function afterAction(events) {
  presentEvents(events);
  ui.selected = null;
  refreshTargets();
  if (state.over) finishDuel();
}

function playerPlay(target) {
  if (ui.selected === null) return;
  const events = playCard(state, 'player', ui.selected, target);
  if (events) afterAction(events);
}

function playerAttack(lane) {
  if (!canAttack(state, 'player', lane)) return;
  const events = attack(state, 'player', lane);
  if (events) afterAction(events);
}

function playerEndTurn() {
  if (ui.screen !== 'play' || state.active !== 'player' || state.over) return;
  ui.selected = null; refreshTargets();
  endTurn(state);
  ui.keeperTimer = 0.65;
  sound.play('turn');
  announce("The Keeper's turn.");
}

function keeperStep() {
  const action = chooseAction(state, 'keeper', state.difficulty, aiRng);
  if (!action) {
    endTurn(state);
    ui.banner = { text: `TURN ${state.turn}`, t: 0 };
    sound.play('turn');
    announce(`Turn ${state.turn}. Your move.`);
    return;
  }
  const events = applyAction(state, 'keeper', action);
  if (events) presentEvents(events);
  if (state.over) finishDuel();
}

function finishDuel() {
  ui.screen = 'end';
  ui.selected = null; refreshTargets();
  if (state.winner === 'player') {
    fx.confetti(1280, 720);
    fx.screenFlash('#ffd166');
    sound.play('win');
    announce('Victory! The Keeper\'s lantern is out.');
  } else {
    fx.screenFlash('#5b2a86');
    fx.kick(10);
    sound.play('lose');
    announce('Defeat. Your lantern is out.');
  }
}

// Engine events -> juice. Positions come from the same geometry the renderer uses.
function presentEvents(events) {
  for (const ev of events || []) {
    if (ev.kind === 'play') {
      sound.play(CARDS[ev.cardId].type === 'spell' ? 'spell' : 'play');
      if (ev.target && ev.target.kind === 'lane') {
        const c = state.board[ev.side][ev.target.lane];
        if (c) ui.bornAt.set(c.uid, ui.time);
        const r = boardCardRect(ev.side, ev.target.lane);
        fx.burst(r.x + r.w / 2, r.y + r.h / 2, '#ffd166', 16, 150);
      }
    } else if (ev.kind === 'attack') {
      const c = state.board[ev.side][ev.lane];
      if (c) fx.lunge(c.uid, 0, ev.side === 'player' ? -86 : 86);
      sound.play('hit');
    } else if (ev.kind === 'creatureDamage') {
      const r = boardCardRect(ev.side, ev.lane);
      fx.addFloater(r.x + r.w / 2, r.y + 34, `-${ev.n}`, ev.venom ? '#b6ff7a' : '#ff8a8a', 32);
      fx.burst(r.x + r.w / 2, r.y + r.h / 2, ev.dead ? '#ff7a3c' : '#ffd9b8', ev.dead ? 30 : 12, 210);
      if (ev.dead) sound.play('death');
    } else if (ev.kind === 'aegisBreak') {
      const r = boardCardRect(ev.side, ev.lane);
      fx.addFloater(r.x + r.w / 2, r.y + 30, 'AEGIS!', '#bfe9ff', 26);
      sound.play('aegis');
    } else if (ev.kind === 'heroDamage') {
      const r = heroRect(ev.side);
      fx.addFloater(r.x + r.w / 2, r.y + 66, `-${ev.n}`, '#ff5a5a', 42);
      fx.burst(r.x + 58, r.y + 62, '#ff7a3c', 24, 220);
      fx.kick(ev.side === 'player' ? 9 : 5);
      sound.play('heroHit');
    } else if (ev.kind === 'heal' && ev.n > 0) {
      const r = heroRect(ev.side);
      fx.addFloater(r.x + r.w / 2, r.y + 66, `+${ev.n}`, '#7dff9a', 34);
      sound.play('heal');
    } else if (ev.kind === 'buff') {
      const r = boardCardRect(ev.side, ev.lane);
      fx.addFloater(r.x + r.w / 2, r.y + 30, 'BLESSED', '#ffd166', 24);
    } else if (ev.kind === 'surge') {
      const r = boardCardRect(ev.side, ev.lane);
      fx.addFloater(r.x + r.w / 2, r.y + 26, 'SURGE +1 energy', '#7dff9a', 25);
      fx.burst(r.x + r.w / 2, r.y + 40, '#5eff8c', 18, 170);
      sound.play('heal');
    } else if (ev.kind === 'draw') {
      sound.play('draw');
    }
  }
}

// --- input wiring -----------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}

canvas.addEventListener('pointermove', (event) => {
  if (shotName) return;
  const p = canvasPoint(event);
  ui.hover = ui.screen === 'play' ? hoverHandIndex(state, p.x, p.y) : null;
});

canvas.addEventListener('pointerdown', (event) => {
  if (shotName) return;
  sound.ensure();
  const p = canvasPoint(event);
  const hit = hitTest(state, ui, p.x, p.y);
  if (hit) handleIntent(hit);
});

window.addEventListener('keydown', (event) => {
  if (shotName) return;
  if (event.key === ' ') event.preventDefault();
  sound.ensure();
  const intent = keyIntent(event.key, ui);
  if (intent) handleIntent(intent);
});

function handleIntent(intent) {
  switch (intent.type) {
    case 'help': ui.help = !ui.help; break;
    case 'closeHelp': ui.help = false; break;
    case 'mute': ui.muted = sound.toggleMute(); break;
    case 'difficulty': ui.difficulty = intent.value; sound.play('click'); break;
    case 'start': startDuel(1); break;
    case 'again': startDuel(state.winner === 'player' ? state.round + 1 : state.round); break;
    case 'title': ui.screen = 'title'; break;
    case 'cancel': ui.selected = null; refreshTargets(); break;
    case 'endTurn': playerEndTurn(); break;
    case 'mulligan':
      if (mulligan(state)) { ui.selected = null; refreshTargets(); sound.play('draw'); announce('Fresh opening hand drawn.'); }
      break;
    case 'hand':
      if (ui.screen === 'play' && state.active === 'player') selectCard(intent.index);
      break;
    case 'lane':
      if (ui.selected !== null) playerPlay({ kind: 'lane', lane: intent.lane });
      else playerAttack(intent.lane);
      break;
    case 'attackLane': playerAttack(intent.lane); break;
    case 'creature':
      if (ui.selected !== null) playerPlay({ kind: 'creature', side: intent.side, lane: intent.lane });
      else if (intent.side === 'player') playerAttack(intent.lane);
      break;
    case 'hero':
      if (ui.selected !== null) playerPlay({ kind: 'hero', side: intent.side });
      break;
  }
}
