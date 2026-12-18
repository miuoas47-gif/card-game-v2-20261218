// Rendering the duel table on one canvas: lantern-lit felt, hero panels with
// life and energy, three lanes, both hands, the action log, and the title /
// victory / defeat screens. Cards are drawn big and bold — cost gem, clan
// shape, attack sword and health heart readable even at thumbnail size.

import { CLANS, DIFFICULTIES, KEYWORDS, LANES, LAYOUT, VIEW } from './config.js';
import { CARDS } from './cards.js';
import { effAtk, effHp, faceThreat, hasResonance } from './engine.js';
import { drawCardArt, roundRect } from './cardart.js';

export const GOLD = '#ffd166';
export const INK = '#1c1233';

// --- geometry shared with input ---------------------------------------------
export function laneCenterX(lane) { return LAYOUT.laneX[lane] + LAYOUT.laneW / 2; }
export function boardCardRect(side, lane) {
  const y = side === 'keeper' ? LAYOUT.keeperBoardY : LAYOUT.playerBoardY;
  return { x: laneCenterX(lane) - LAYOUT.boardCardW / 2, y, w: LAYOUT.boardCardW, h: LAYOUT.boardCardH };
}
export function laneSlotRect(side, lane) {
  const r = boardCardRect(side, lane);
  return { x: r.x - 14, y: r.y - 8, w: r.w + 28, h: r.h + 16 };
}
export function handCardRect(index, count) {
  const spacing = count <= 5 ? 132 : count <= 6 ? 124 : count <= 7 ? 108 : 98;
  const total = spacing * (count - 1) + LAYOUT.handCardW;
  const startX = 640 - total / 2;
  return { x: startX + index * spacing, y: LAYOUT.handY, w: LAYOUT.handCardW, h: LAYOUT.handCardH };
}
export function heroRect(side) {
  return side === 'keeper' ? { x: 18, y: 16, w: 238, h: 196 } : { x: 18, y: 508, w: 238, h: 196 };
}
export const TITLE_BUTTONS = {
  play: { x: 120, y: 560, w: 300, h: 72 },
  novice: { x: 120, y: 470, w: 148, h: 52 },
  adept: { x: 282, y: 470, w: 148, h: 52 },
  master: { x: 120, y: 404, w: 310, h: 52 },
};
export const MULLIGAN_BUTTON = { x: 1052, y: 528, w: 196, h: 52 };
export const END_BUTTONS = {
  again: { x: 340, y: 566, w: 280, h: 68 },
  title: { x: 660, y: 566, w: 280, h: 68 },
};

// --- top-level scene ----------------------------------------------------------
export function drawScene(ctx, state, ui, fx) {
  ctx.save();
  if (fx.shake > 0.2) ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
  drawTable(ctx, ui.time);
  if (ui.screen === 'title') drawTitle(ctx, ui);
  else {
    drawDuel(ctx, state, ui, fx);
    if (ui.screen === 'end') drawEnd(ctx, state, ui);
  }
  if (ui.help) drawHelp(ctx);
  ctx.restore();
  fx.draw(ctx);
}

function drawTable(ctx, time) {
  const g = ctx.createRadialGradient(640, 340, 120, 640, 380, 820);
  g.addColorStop(0, '#2c5f57'); g.addColorStop(0.55, '#173f3d'); g.addColorStop(1, '#0a1f26');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // felt pattern: faint clan sigils tiled
  ctx.font = '26px Arial'; ctx.textAlign = 'center';
  const shapes = ['▲', '●', '✦', '◆'];
  for (let row = 0; row < 9; row++) for (let col = 0; col < 16; col++) {
    ctx.fillStyle = (row + col) % 2 ? 'rgba(255,255,255,0.028)' : 'rgba(0,0,0,0.05)';
    ctx.fillText(shapes[(row + col) % 4], 40 + col * 80, 44 + row * 80);
  }
  // drifting lantern motes
  for (let i = 0; i < 42; i++) {
    const x = (i * 173 + Math.sin(time * 0.24 + i * 1.7) * 26 + 1280) % 1280;
    const y = (i * 97 + Math.cos(time * 0.18 + i * 2.3) * 18 + 720) % 720;
    ctx.globalAlpha = 0.14 + 0.12 * Math.sin(time * 1.4 + i);
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(x, y, 1.8 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, VIEW.width - 12, VIEW.height - 12);
}

// --- the duel -----------------------------------------------------------------
function drawDuel(ctx, state, ui, fx) {
  drawKeeperHand(ctx, state);
  for (let lane = 0; lane < LANES; lane++) {
    drawLaneSlot(ctx, state, ui, 'keeper', lane);
    drawLaneSlot(ctx, state, ui, 'player', lane);
  }
  drawCenterBand(ctx, state, ui);
  for (const side of ['keeper', 'player']) {
    for (let lane = 0; lane < LANES; lane++) {
      const c = state.board[side][lane];
      if (!c) continue;
      const r = boardCardRect(side, lane);
      const off = fx.lungeOffset(c.uid);
      const born = ui.bornAt.get(c.uid);
      const scale = born !== undefined ? Math.min(1, 0.6 + (ui.time - born) * 2.4) : 1;
      ctx.save();
      ctx.translate(r.x + r.w / 2 + off.x, r.y + r.h / 2 + off.y);
      ctx.scale(scale, scale);
      if (!c.ready && side === 'player' && state.active === 'player') ctx.rotate(0.045);
      drawCardFace(ctx, c.cardId, -r.w / 2, -r.h / 2, r.w, r.h, {
        atk: effAtk(state, side, lane), hp: effHp(state, side, lane),
        maxHp: c.maxHp + (hasResonance(state, side, lane) ? 1 : 0),
        ready: c.ready && state.active === side, exhausted: !c.ready,
        aegis: c.aegis, resonance: hasResonance(state, side, lane),
        targetable: ui.targets.some((t) => t.kind === 'creature' && t.side === side && t.lane === lane),
        time: ui.time,
      });
      ctx.restore();
    }
  }
  drawHeroPanel(ctx, state, ui, 'keeper');
  drawHeroPanel(ctx, state, ui, 'player');
  drawPlayerHand(ctx, state, ui);
  drawLogPanel(ctx, state, ui);
  if (ui.canMulligan) drawButton(ctx, MULLIGAN_BUTTON, '↻ MULLIGAN', { fill: '#1d5c4d', size: 20, sub: 'redraw opening hand' });
  drawEndTurnButton(ctx, state, ui);
  if (ui.banner) drawBanner(ctx, ui);
}

function drawLaneSlot(ctx, state, ui, side, lane) {
  const r = laneSlotRect(side, lane);
  const isTarget = ui.targets.some((t) => t.kind === 'lane' && t.lane === lane) && side === 'player';
  ctx.save();
  roundRect(ctx, r.x, r.y, r.w, r.h, 16);
  ctx.fillStyle = side === 'keeper' ? 'rgba(70,32,110,0.20)' : 'rgba(20,90,80,0.22)';
  ctx.fill();
  ctx.strokeStyle = isTarget ? GOLD : 'rgba(255,255,255,0.16)';
  ctx.lineWidth = isTarget ? 3.5 : 1.5;
  if (isTarget) ctx.setLineDash([9, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  if (!state.board[side][lane]) {
    ctx.fillStyle = 'rgba(255,255,255,0.30)';
    ctx.font = '700 15px Arial'; ctx.textAlign = 'center';
    ctx.fillText(`LANE ${lane + 1}`, r.x + r.w / 2, r.y + r.h / 2 + 5);
  }
  ctx.restore();
}

function drawCenterBand(ctx, state, ui) {
  const y = 318;
  ctx.fillStyle = 'rgba(8,20,24,0.55)';
  ctx.fillRect(272, y - 17, 736, 34);
  ctx.strokeStyle = 'rgba(255,209,102,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(272, y - 17, 736, 34);
  // threat telegraphs: red arrows from Keeper creatures facing an empty lane
  for (let lane = 0; lane < LANES; lane++) {
    const c = state.board.keeper[lane];
    if (c && !state.board.player[lane]) {
      const x = laneCenterX(lane);
      ctx.strokeStyle = 'rgba(255,84,84,0.75)'; ctx.fillStyle = 'rgba(255,84,84,0.9)'; ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(x, 300); ctx.lineTo(x, 344); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.moveTo(x - 8, 340); ctx.lineTo(x + 8, 340); ctx.lineTo(x, 354); ctx.fill();
    }
  }
  ctx.textAlign = 'center';
  const threat = faceThreat(state, 'keeper');
  const mine = faceThreat(state, 'player', true);
  ctx.font = '800 17px Arial';
  let msg, color = '#e8f4f0';
  if (state.over) { msg = state.winner === 'player' ? 'The Keeper\'s lantern is out!' : 'Your lantern is out…'; color = GOLD; }
  else if (state.active === 'keeper') { msg = 'THE KEEPER IS THINKING…'; color = '#d9c2ff'; }
  else if (mine >= state.heroes.keeper.hp && mine > 0) { msg = `LETHAL! Your open lanes deal ${mine} — finish the Keeper!`; color = GOLD; }
  else if (threat > 0) { msg = `Turn ${state.turn} · Next turn the Keeper threatens ${threat} through open lanes — block them!`; color = '#ffb3b3'; }
  else { msg = `Turn ${state.turn} · Your move — play cards, click glowing creatures to attack`; }
  ctx.fillStyle = color;
  ctx.fillText(msg, 640, y + 6);
  void ui;
}

function drawKeeperHand(ctx, state) {
  const n = state.heroes.keeper.hand.length;
  const w = 58, h = 82, spacing = Math.min(64, 560 / Math.max(1, n));
  const startX = 640 - (spacing * (n - 1) + w) / 2;
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.translate(startX + i * spacing + w / 2, LAYOUT.keeperHandY + h / 2);
    ctx.rotate((i - (n - 1) / 2) * 0.05);
    drawCardBack(ctx, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 14px Arial'; ctx.textAlign = 'center';
  if (n) ctx.fillText(`Keeper's hand: ${n}`, 640, LAYOUT.keeperHandY + h + 16);
}

export function drawCardBack(ctx, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 9);
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#3a2066'); g.addColorStop(1, '#160b30');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
  roundRect(ctx, x + 6, y + 6, w - 12, h - 12, 7);
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.2; ctx.stroke();
  // lantern emblem
  const cx = x + w / 2, cy = y + h / 2;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, w * 0.42);
  glow.addColorStop(0, 'rgba(255,230,160,0.95)'); glow.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, w * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.16, h * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2066'; ctx.font = `${w * 0.26}px Arial`; ctx.textAlign = 'center';
  ctx.fillText('◆', cx, cy + w * 0.1);
}

function drawPlayerHand(ctx, state, ui) {
  const hand = state.heroes.player.hand;
  hand.forEach((cardId, i) => {
    const r = handCardRect(i, hand.length);
    const def = CARDS[cardId];
    const affordable = def.cost <= state.heroes.player.energy && state.active === 'player' && !state.over;
    const lift = ui.selected === i ? 26 : ui.hover === i ? 14 : 0;
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2 - lift);
    ctx.rotate((i - (hand.length - 1) / 2) * 0.022);
    if (ui.selected === i) { ctx.shadowColor = GOLD; ctx.shadowBlur = 26; }
    drawCardFace(ctx, cardId, -r.w / 2, -r.h / 2, r.w, r.h, {
      atk: def.atk, hp: def.hp, maxHp: def.hp, dim: !affordable, time: ui.time,
      keyHint: i + 1,
    });
    ctx.restore();
  });
  const hint = ui.selected !== null
    ? (CARDS[hand[ui.selected]].type === 'creature' ? 'Choose a glowing lane (Q W E, Esc cancels)' : 'Choose a glowing target (Esc cancels)')
    : 'Click a card to play it · 1–8 select · A S D attack · Space ends turn · H help · M mute';
  ctx.font = '700 14.5px Arial';
  const hw = ctx.measureText(hint).width + 30;
  roundRect(ctx, 640 - hw / 2, 524, hw, 26, 13);
  ctx.fillStyle = 'rgba(8,22,26,0.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#fff8e6'; ctx.textAlign = 'center';
  ctx.fillText(hint, 640, 542);
}

// --- one card face, used for hand, board and the title fan --------------------
export function drawCardFace(ctx, cardId, x, y, w, h, opts = {}) {
  const def = CARDS[cardId];
  const clan = CLANS[def.clan];
  ctx.save();
  if (opts.exhausted) ctx.globalAlpha = 0.72;
  roundRect(ctx, x, y, w, h, 12);
  const paper = ctx.createLinearGradient(x, y, x, y + h);
  paper.addColorStop(0, '#fff8e6'); paper.addColorStop(1, clan.pale);
  ctx.fillStyle = paper; ctx.fill();
  ctx.strokeStyle = clan.deep; ctx.lineWidth = 3; ctx.stroke();
  if (opts.ready) {
    ctx.strokeStyle = `rgba(94,255,140,${0.65 + 0.35 * Math.sin((opts.time || 0) * 5)})`;
    ctx.lineWidth = 4; roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 14); ctx.stroke();
  }
  if (opts.targetable) {
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4;
    ctx.setLineDash([8, 5]); roundRect(ctx, x - 4, y - 4, w + 8, h + 8, 14); ctx.stroke(); ctx.setLineDash([]);
  }
  // clan banner + name
  roundRect(ctx, x + 4, y + 4, w - 8, 30, 8);
  ctx.fillStyle = clan.deep; ctx.fill();
  ctx.fillStyle = clan.color; ctx.font = '17px Arial'; ctx.textAlign = 'left';
  ctx.fillText(clan.shape, x + 34, y + 26);
  ctx.fillStyle = '#fff8e6';
  ctx.font = `800 ${fitFont(ctx, def.name, w - (opts.keyHint ? 82 : 58), 16)}px Arial`;
  ctx.fillText(def.name, x + 54, y + 26);
  // cost gem
  ctx.beginPath(); ctx.arc(x + 17, y + 17, 15, 0, Math.PI * 2);
  const gem = ctx.createRadialGradient(x + 12, y + 11, 2, x + 17, y + 17, 16);
  gem.addColorStop(0, '#bfe9ff'); gem.addColorStop(1, '#1668b4');
  ctx.fillStyle = gem; ctx.fill();
  ctx.strokeStyle = '#0d3d66'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '900 18px Arial'; ctx.textAlign = 'center';
  ctx.fillText(String(def.cost), x + 17, y + 24);
  // art window
  drawCardArt(ctx, def, x + 8, y + 40, w - 16, h * 0.42);
  ctx.strokeStyle = clan.deep; ctx.lineWidth = 1.6;
  roundRect(ctx, x + 8, y + 40, w - 16, h * 0.42, 8); ctx.stroke();
  // clan + type line
  ctx.textAlign = 'center';
  if (opts.resonance) {
    ctx.fillStyle = clan.deep;
    roundRect(ctx, x + 10, y + 45 + h * 0.42, w - 20, 19, 9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 11.5px Arial';
    ctx.fillText(`${clan.shape} ${clan.name.toUpperCase()} · RESONANCE +1/+1`, x + w / 2, y + 58 + h * 0.42);
  } else {
    ctx.fillStyle = clan.deep; ctx.font = '800 11.5px Arial';
    ctx.fillText(`${clan.shape} ${clan.name.toUpperCase()} ${def.type === 'creature' ? 'CREATURE' : 'SPELL'}`, x + w / 2, y + 58 + h * 0.42);
  }
  // rules text
  ctx.fillStyle = INK; ctx.font = '600 12px Arial';
  wrapText(ctx, def.text, x + w / 2, y + 74 + h * 0.42, def.type === 'creature' ? w - 78 : w - 20, 14.5, 3);
  if (def.type === 'creature') {
    drawStatBadge(ctx, x + 4, y + h - 42, opts.atk, '#c0392b', 'sword');
    const hurt = opts.hp < opts.maxHp;
    drawStatBadge(ctx, x + w - 40, y + h - 42, opts.hp, hurt ? '#e74c3c' : '#1e8449', 'heart');
  }
  if (opts.aegis) {
    ctx.strokeStyle = 'rgba(140,220,255,0.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + w / 2, y + h * 0.42, w * 0.44, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = '#bfe9ff'; ctx.font = '800 11px Arial'; ctx.textAlign = 'center';
    ctx.fillText('AEGIS', x + w / 2, y + 52);
  }
  if (opts.keyHint) {
    ctx.fillStyle = 'rgba(20,12,40,0.82)';
    ctx.beginPath(); ctx.arc(x + w - 13, y + 13, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '800 12px Arial'; ctx.textAlign = 'center';
    ctx.fillText(String(opts.keyHint), x + w - 13, y + 17);
  }
  if (opts.dim) { roundRect(ctx, x, y, w, h, 12); ctx.fillStyle = 'rgba(16,12,36,0.45)'; ctx.fill(); }
  ctx.restore();
}

function drawStatBadge(ctx, x, y, value, color, kind) {
  ctx.save();
  ctx.beginPath(); ctx.arc(x + 18, y + 18, 18, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill();
  ctx.strokeStyle = '#fff8e6'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '900 19px Arial'; ctx.textAlign = 'center';
  ctx.fillText(String(value), x + 18, y + 21);
  ctx.font = '900 8.5px Arial';
  ctx.fillText(kind === 'sword' ? 'ATK' : 'HP', x + 18, y + 32);
  ctx.restore();
}

function fitFont(ctx, text, maxWidth, start) {
  let size = start;
  ctx.font = `800 ${size}px Arial`;
  while (ctx.measureText(text).width > maxWidth && size > 10) { size -= 1; ctx.font = `800 ${size}px Arial`; }
  return size;
}

export function wrapText(ctx, text, cx, y, maxWidth, lineHeight, maxLines = 4) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, cx, y + i * lineHeight));
  return Math.min(lines.length, maxLines);
}

// --- hero panels, log, buttons --------------------------------------------------
function drawHeroPanel(ctx, state, ui, side) {
  const r = heroRect(side);
  const h = state.heroes[side];
  const isKeeper = side === 'keeper';
  const targetable = ui.targets.some((t) => t.kind === 'hero' && t.side === side);
  ctx.save();
  roundRect(ctx, r.x, r.y, r.w, r.h, 16);
  const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  if (isKeeper) { g.addColorStop(0, '#2c1850'); g.addColorStop(1, '#150a2c'); }
  else { g.addColorStop(0, '#0f4a44'); g.addColorStop(1, '#082a30'); }
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = targetable ? GOLD : state.active === side && !state.over ? 'rgba(94,255,140,0.8)' : 'rgba(255,209,102,0.45)';
  ctx.lineWidth = targetable || state.active === side ? 3.4 : 1.8;
  if (targetable) ctx.setLineDash([8, 5]);
  ctx.stroke(); ctx.setLineDash([]);
  // portrait medallion
  const cx = r.x + 58, cy = r.y + 62;
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 58);
  glow.addColorStop(0, isKeeper ? 'rgba(182,120,255,0.75)' : 'rgba(255,209,102,0.8)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, 58, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fillStyle = isKeeper ? '#1d0f3d' : '#0b3532'; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, 42, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#0d0722';
  ctx.beginPath(); // hooded figure
  ctx.moveTo(cx, cy - 34);
  ctx.quadraticCurveTo(cx + 30, cy - 16, cx + 26, cy + 42);
  ctx.lineTo(cx - 26, cy + 42);
  ctx.quadraticCurveTo(cx - 30, cy - 16, cx, cy - 34);
  ctx.fill();
  ctx.fillStyle = isKeeper ? '#d9c2ff' : '#ffe9b0';
  for (const dir of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + dir * 8, cy - 12, 3.4, 0, Math.PI * 2); ctx.fill(); }
  // held lantern
  const lx = cx + 30, ly = cy + 14;
  const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 22);
  lg.addColorStop(0, '#fff3c4'); lg.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.ellipse(lx, ly, 6, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // name + round / difficulty
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff8e6'; ctx.font = '900 23px Georgia, serif';
  ctx.fillText(h.name, r.x + 112, r.y + 48);
  ctx.fillStyle = 'rgba(255,248,230,0.72)'; ctx.font = '700 13.5px Arial';
  ctx.fillText(isKeeper ? `${DIFFICULTIES[state.difficulty].label} · Round ${state.round}` : 'Lantern-bearer', r.x + 112, r.y + 70);
  // big life total with heart
  ctx.fillStyle = '#ff5a5a'; ctx.font = '30px Arial';
  ctx.fillText('♥', r.x + 112, r.y + 108);
  ctx.fillStyle = h.hp <= 8 ? '#ff8a8a' : '#fff';
  ctx.font = '900 40px Arial';
  ctx.fillText(String(Math.max(0, h.hp)), r.x + 146, r.y + 110);
  const hpWidth = ctx.measureText(String(Math.max(0, h.hp))).width;
  ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = '700 14px Arial';
  ctx.fillText(`/ ${h.maxHp} life`, r.x + 152 + hpWidth, r.y + 110);
  // life bar
  roundRect(ctx, r.x + 18, r.y + 122, r.w - 36, 13, 6);
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fill();
  const frac = Math.max(0, h.hp / h.maxHp);
  roundRect(ctx, r.x + 18, r.y + 122, (r.w - 36) * frac, 13, 6);
  ctx.fillStyle = frac > 0.35 ? '#5ed45e' : '#ff5a5a'; ctx.fill();
  // energy pips + deck
  ctx.fillStyle = '#bfe9ff'; ctx.font = '800 14px Arial';
  ctx.fillText(`Energy ${h.energy}/${h.maxEnergy}`, r.x + 18, r.y + 158);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.arc(r.x + 128 + i * 19, r.y + 152, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = i < h.energy ? '#39b6ff' : 'rgba(255,255,255,0.16)';
    ctx.fill(); ctx.strokeStyle = 'rgba(191,233,255,0.7)'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,248,230,0.8)'; ctx.font = '700 14px Arial';
  ctx.fillText(`Deck ${h.deck.length} · Hand ${h.hand.length}`, r.x + 18, r.y + 184);
  ctx.restore();
}

function drawLogPanel(ctx, state, ui) {
  const r = { x: 1036, y: 16, w: 226, h: 500 };
  ctx.save();
  roundRect(ctx, r.x, r.y, r.w, r.h, 14);
  ctx.fillStyle = 'rgba(8,22,26,0.78)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = '900 16px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('DUEL LOG', r.x + 16, r.y + 30);
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '700 12px Arial';
  ctx.fillText(ui.muted ? 'Sound off (M)' : 'Sound on (M)', r.x + 130, r.y + 30);
  let y = r.y + 58;
  const entries = state.log.slice(-11);
  ctx.font = '600 13px Arial';
  for (const entry of entries) {
    ctx.fillStyle = entry.side === 'keeper' ? '#d9c2ff' : entry.side === 'player' ? '#b8ffd2' : '#e8f4f0';
    const lines = wrapTextLeft(ctx, entry.text, r.x + 14, y, r.w - 28, 16);
    y += lines * 16 + 7;
    if (y > r.y + r.h - 96) break;
  }
  // clan legend pinned at the bottom of the panel
  const ly = r.y + r.h - 86;
  ctx.strokeStyle = 'rgba(255,209,102,0.3)';
  ctx.beginPath(); ctx.moveTo(r.x + 14, ly - 12); ctx.lineTo(r.x + r.w - 14, ly - 12); ctx.stroke();
  ctx.font = '800 13px Arial';
  Object.values(CLANS).forEach((clan, i) => {
    ctx.fillStyle = clan.color;
    ctx.fillText(`${clan.shape} ${clan.name}`, r.x + 16 + (i % 2) * 108, ly + 12 + Math.floor(i / 2) * 24);
  });
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '600 12px Arial';
  ctx.fillText('Same clan together: +1/+1', r.x + 16, ly + 62);
  ctx.restore();
}

function wrapTextLeft(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', lines = 0;
  ctx.textAlign = 'left';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { ctx.fillText(line, x, y + lines * lineHeight); lines++; line = word; }
    else line = trial;
  }
  if (line) { ctx.fillText(line, x, y + lines * lineHeight); lines++; }
  return lines;
}

function drawButton(ctx, r, label, { fill = '#8f5a12', text = '#fff8e6', sub = '', active = false, disabled = false, size = 24 } = {}) {
  ctx.save();
  if (disabled) ctx.globalAlpha = 0.45;
  roundRect(ctx, r.x, r.y, r.w, r.h, 14);
  const g = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  g.addColorStop(0, fill); g.addColorStop(1, '#3a2408');
  ctx.fillStyle = g; ctx.fill();
  ctx.strokeStyle = active ? '#5eff8c' : GOLD; ctx.lineWidth = active ? 3.6 : 2.2; ctx.stroke();
  ctx.fillStyle = text; ctx.textAlign = 'center';
  ctx.font = `900 ${size}px Georgia, serif`;
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + (sub ? 0 : size * 0.36));
  if (sub) { ctx.font = '600 13px Arial'; ctx.fillStyle = 'rgba(255,248,230,0.85)'; ctx.fillText(sub, r.x + r.w / 2, r.y + r.h / 2 + 22); }
  ctx.restore();
}

function drawEndTurnButton(ctx, state, ui) {
  const mine = state.active === 'player' && !state.over && ui.screen === 'play';
  drawButton(ctx, LAYOUT.endTurn, mine ? 'END TURN ▸' : state.over ? 'DUEL OVER' : 'KEEPER…', {
    fill: mine ? '#a86e14' : '#4a4a55', disabled: !mine, size: 25,
    sub: mine ? 'Space' : '',
  });
}

function drawBanner(ctx, ui) {
  const k = Math.min(1, ui.banner.t * 3);
  ctx.save();
  ctx.globalAlpha = k;
  ctx.fillStyle = 'rgba(10,6,26,0.72)';
  ctx.fillRect(0, 300, VIEW.width, 104);
  ctx.fillStyle = GOLD; ctx.textAlign = 'center';
  ctx.font = '900 52px Georgia, serif';
  ctx.fillText(ui.banner.text, 640, 366);
  ctx.restore();
}

// --- title and end screens -------------------------------------------------------
function drawTitle(ctx, ui) {
  // fanned showcase cards along the bottom-right
  const showcase = ['pyre_drake', 'deep_leviathan', 'thorn_titan', 'night_terror', 'ember_nova'];
  showcase.forEach((id, i) => {
    ctx.save();
    ctx.translate(600 + i * 132, 500 + Math.sin(ui.time * 1.1 + i * 1.3) * 7);
    ctx.rotate((i - 2) * 0.09);
    drawCardFace(ctx, id, -70, -96, 140, 192, { atk: CARDS[id].atk, hp: CARDS[id].hp, maxHp: CARDS[id].hp, time: ui.time });
    ctx.restore();
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = '900 74px Georgia, serif';
  ctx.shadowColor = 'rgba(255,150,40,0.65)'; ctx.shadowBlur = 34;
  ctx.fillText('LANTERNFALL', 104, 150);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff8e6'; ctx.font = '900 40px Georgia, serif';
  ctx.fillText('D U E L S', 110, 204);
  ctx.font = '600 21px Arial'; ctx.fillStyle = '#d8efe8';
  wrapTextLeft(ctx, 'Out-duel the Keeper across three lanes. Match clans for resonance, read the red threat arrows, and snuff the violet lantern before yours goes out.', 110, 244, 520, 29);
  // how-to panel
  const p = { x: 736, y: 56, w: 488, h: 306 };
  roundRect(ctx, p.x, p.y, p.w, p.h, 16);
  ctx.fillStyle = 'rgba(8,22,26,0.82)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = '900 24px Georgia, serif';
  ctx.fillText('HOW TO PLAY', p.x + 26, p.y + 42);
  ctx.fillStyle = '#e8f4f0'; ctx.font = '600 16.5px Arial';
  const rules = [
    '• Energy grows each turn. Play creatures into 3 lanes.',
    '• Click a glowing creature: it strikes the card opposite,',
    '   or the hero behind an empty lane. Defenders strike back.',
    '• Two of a clan resonate: +1/+1 each, and the first',
    '   Resonance each turn refunds 1 energy (Surge).',
    '• Swift · Aegis · Venom · Leech — see the cards.',
    '• Reduce the Keeper from 26 life to 0. Rematch him',
    '   stronger each round and chase a perfect lantern.',
  ];
  rules.forEach((line, i) => ctx.fillText(line, p.x + 24, p.y + 78 + i * 29));
  // difficulty + play
  ctx.fillStyle = '#fff8e6'; ctx.font = '900 19px Georgia, serif';
  ctx.fillText('CHOOSE THE KEEPER', 120, 388);
  drawButton(ctx, TITLE_BUTTONS.master, 'MASTER', { sub: DIFFICULTIES.master.blurb, active: ui.difficulty === 'master', fill: '#5b2a86', size: 22 });
  drawButton(ctx, TITLE_BUTTONS.novice, 'NOVICE', { active: ui.difficulty === 'novice', fill: '#1d5c4d', size: 20 });
  drawButton(ctx, TITLE_BUTTONS.adept, 'ADEPT', { active: ui.difficulty === 'adept', fill: '#8f5a12', size: 20 });
  drawButton(ctx, TITLE_BUTTONS.play, '▶  BEGIN THE DUEL', { fill: '#a86e14', size: 27 });
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '600 15px Arial';
  ctx.fillText('Mouse + keyboard · H for help · M for sound', 120, 676);
}

function drawEnd(ctx, state, ui) {
  const won = state.winner === 'player';
  ctx.save();
  ctx.fillStyle = won ? 'rgba(24,16,4,0.62)' : 'rgba(10,4,26,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? GOLD : '#c9a6ff';
  ctx.font = '900 104px Georgia, serif';
  ctx.shadowColor = won ? 'rgba(255,170,40,0.8)' : 'rgba(140,80,255,0.7)';
  ctx.shadowBlur = 38;
  ctx.fillText(won ? 'VICTORY!' : 'DEFEAT', 640, 176);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff8e6'; ctx.font = '600 24px Arial';
  ctx.fillText(won
    ? `The Keeper's lantern gutters out in round ${state.round}. Yours still burns at ${Math.max(0, state.heroes.player.hp)} life.`
    : `The Keeper snuffs your lantern in round ${state.round}. The dark keeps its promises — this time.`, 640, 224);
  if (won) {
    const stars = state.heroes.player.hp >= 16 ? 3 : state.heroes.player.hp >= 8 ? 2 : 1;
    ctx.font = '54px Arial';
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < stars ? GOLD : 'rgba(255,255,255,0.22)';
      ctx.fillText('★', 640 + (i - 1) * 76, 292);
    }
  } else {
    ctx.fillStyle = '#d9c2ff'; ctx.font = 'italic 600 20px Georgia, serif';
    ctx.fillText('Tip: block lanes the red arrows threaten, and save removal for Venom and Swift creatures.', 640, 282);
  }
  // stats card
  const s = state.stats.player;
  const box = { x: 400, y: 318, w: 480, h: 196 };
  roundRect(ctx, box.x, box.y, box.w, box.h, 16);
  ctx.fillStyle = 'rgba(8,22,26,0.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  const rows = [
    ['Turns fought', state.turn], ['Cards played', s.played],
    ['Damage dealt', s.damage], ['Biggest hit', s.biggestHit],
    ['Creatures lost', s.creaturesLost], ['Keeper life left', Math.max(0, state.heroes.keeper.hp)],
  ];
  ctx.font = '700 20px Arial';
  rows.forEach(([label, value], i) => {
    const col = i % 2, row = Math.floor(i / 2);
    ctx.fillStyle = 'rgba(255,248,230,0.75)'; ctx.textAlign = 'left';
    ctx.fillText(label, box.x + 30 + col * 244, box.y + 52 + row * 56);
    ctx.fillStyle = '#fff'; ctx.font = '900 26px Arial'; ctx.textAlign = 'right';
    ctx.fillText(String(value), box.x + 222 + col * 244, box.y + 52 + row * 56);
    ctx.font = '700 20px Arial';
  });
  drawButton(ctx, END_BUTTONS.again, won ? `▶  ROUND ${state.round + 1} — HARDER` : '↻  REMATCH', { fill: '#a86e14', size: 23 });
  drawButton(ctx, END_BUTTONS.title, 'TITLE SCREEN', { fill: '#1d5c4d', size: 23 });
  ctx.restore();
}

function drawHelp(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(6,10,20,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const p = { x: 290, y: 66, w: 700, h: 588 };
  roundRect(ctx, p.x, p.y, p.w, p.h, 18);
  ctx.fillStyle = '#0d2429'; ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = '900 34px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText('LANTERNFALL — FIELD GUIDE', p.x + 36, p.y + 56);
  ctx.fillStyle = '#e8f4f0'; ctx.font = '600 18px Arial';
  const lines = [
    'Goal: bring the Keeper from 26 life to 0 before he does the same to you.',
    'Energy: +1 each turn up to 6, refilled every turn. Cards cost the blue gem.',
    'Lanes: a creature attacks the creature opposite it, else the hero behind.',
    'Defenders always strike back, even as they fall — trades are honest.',
    'Resonance: two creatures of one clan on your side each gain +1/+1.',
    'Resonance Surge: the first resonating creature you play each turn',
    'refunds 1 energy. Mulligan: redraw your opening hand once, turn 1.',
    '',
    ...Object.entries(KEYWORDS).map(([k, v]) => `${v.label}: ${v.blurb}.`),
    '',
    'Reading the Keeper: red dashed arrows mark lanes he will hit your hero',
    'through next turn; the centre band totals the threat. Block or race him.',
    'Fatigue: an empty deck deals growing damage — do not stall forever.',
    '',
    'Controls: click cards and lanes · 1–8 select · Q/W/E lanes · Space end',
    'turn · H help · M mute · Esc cancel. Press H or click to close.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, p.x + 36, p.y + 102 + i * 31));
  ctx.restore();
}
