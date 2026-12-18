// Procedural card art: every illustration is drawn from shapes at render time —
// a clan-coloured sky, a horizon, and a silhouette creature with horns, wings,
// fins or thorns depending on the card. No image files, all original.

import { CLANS } from './config.js';

function seeded(name) {
  let h = 2166136261;
  for (const ch of name) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >> 17; h ^= h << 5; return ((h >>> 0) % 1000) / 1000; };
}

const FLYING = new Set(['drake', 'terror', 'sprite', 'saint', 'oracle']);
const SERPENT = new Set(['serpent', 'leviathan', 'wolf', 'hound']);
const ROBED = new Set(['caller', 'witch', 'acolyte', 'warden', 'knight', 'saint', 'oracle']);
const SPELL_ART = new Set(['spark', 'wind', 'snare', 'pact', 'nova', 'blessing']);

export function drawCardArt(ctx, def, x, y, w, h) {
  const clan = CLANS[def.clan];
  const rnd = seeded(def.name);
  ctx.save();
  roundRect(ctx, x, y, w, h, 8); ctx.clip();
  const sky = ctx.createLinearGradient(x, y, x, y + h);
  sky.addColorStop(0, clan.deep); sky.addColorStop(0.62, clan.color); sky.addColorStop(1, '#1a1030');
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
  // stars / embers / spores
  ctx.fillStyle = 'rgba(255,244,214,0.85)';
  for (let i = 0; i < 22; i++) { ctx.globalAlpha = 0.25 + rnd() * 0.7; ctx.beginPath(); ctx.arc(x + rnd() * w, y + rnd() * h * 0.75, 0.8 + rnd() * 1.7, 0, Math.PI * 2); ctx.fill(); }
  ctx.globalAlpha = 1;
  // moon / sun disc behind the subject
  const mx = x + w * (0.3 + rnd() * 0.4), my = y + h * 0.34, mr = h * 0.3;
  const glow = ctx.createRadialGradient(mx, my, 2, mx, my, mr * 2.1);
  glow.addColorStop(0, 'rgba(255,240,200,0.95)'); glow.addColorStop(0.35, clan.pale); glow.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(mx, my, mr * 2.1, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6dd'; ctx.beginPath(); ctx.arc(mx, my, mr * 0.62, 0, Math.PI * 2); ctx.fill();
  // horizon hills
  ctx.fillStyle = 'rgba(12,8,28,0.55)';
  ctx.beginPath(); ctx.moveTo(x, y + h);
  for (let i = 0; i <= 6; i++) ctx.lineTo(x + (w / 6) * i, y + h * (0.78 - rnd() * 0.14));
  ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();

  const cx = x + w / 2, ground = y + h * 0.92;
  ctx.fillStyle = '#140b26';
  ctx.strokeStyle = '#140b26';
  if (SPELL_ART.has(def.art)) drawSpellMotif(ctx, def, cx, y + h * 0.52, h * 0.34, clan);
  else if (ROBED.has(def.art)) drawRobedFigure(ctx, def, cx, ground, h, clan, rnd);
  else if (SERPENT.has(def.art)) drawBeast(ctx, def, cx, ground, w, h, clan, rnd);
  else drawCreature(ctx, def, cx, ground, h, clan, rnd);
  ctx.restore();
}

function drawCreature(ctx, def, cx, ground, h, clan, rnd) {
  const s = h / 100;
  if (FLYING.has(def.art)) { // wings
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, ground - 52 * s);
      ctx.quadraticCurveTo(cx + dir * 46 * s, ground - 88 * s, cx + dir * 58 * s, ground - 44 * s);
      ctx.quadraticCurveTo(cx + dir * 34 * s, ground - 52 * s, cx + dir * 30 * s, ground - 34 * s);
      ctx.quadraticCurveTo(cx + dir * 14 * s, ground - 44 * s, cx, ground - 38 * s);
      ctx.fill();
    }
  }
  ctx.beginPath(); ctx.ellipse(cx, ground - 30 * s, 24 * s, 32 * s, 0, 0, Math.PI * 2); ctx.fill(); // body
  ctx.beginPath(); ctx.arc(cx, ground - 66 * s, 17 * s, 0, Math.PI * 2); ctx.fill(); // head
  for (const dir of [-1, 1]) { // horns / ears
    ctx.beginPath();
    ctx.moveTo(cx + dir * 12 * s, ground - 78 * s);
    ctx.lineTo(cx + dir * (22 + rnd() * 8) * s, ground - (96 + rnd() * 10) * s);
    ctx.lineTo(cx + dir * 4 * s, ground - 80 * s);
    ctx.fill();
  }
  // glowing eyes + clan sigil on the chest
  ctx.fillStyle = clan.pale;
  for (const dir of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + dir * 6 * s, ground - 68 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = clan.color;
  ctx.font = `${20 * s}px Arial`; ctx.textAlign = 'center';
  ctx.fillText(clan.shape, cx, ground - 22 * s);
  // tail
  ctx.strokeStyle = '#140b26'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + 20 * s, ground - 8 * s);
  ctx.quadraticCurveTo(cx + 48 * s, ground - 4 * s, cx + 44 * s, ground - 30 * s); ctx.stroke();
}

function drawBeast(ctx, def, cx, ground, w, h, clan, rnd) {
  const s = h / 100;
  ctx.beginPath(); ctx.ellipse(cx - 6 * s, ground - 24 * s, 40 * s, 22 * s, 0, 0, Math.PI * 2); ctx.fill(); // body
  ctx.beginPath(); ctx.arc(cx + 36 * s, ground - 44 * s, 16 * s, 0, Math.PI * 2); ctx.fill(); // head
  ctx.beginPath(); // snout
  ctx.moveTo(cx + 46 * s, ground - 50 * s); ctx.lineTo(cx + 66 * s, ground - 40 * s); ctx.lineTo(cx + 46 * s, ground - 34 * s); ctx.fill();
  for (const dir of [-1, 1]) { // ears / fins
    ctx.beginPath();
    ctx.moveTo(cx + (28 + dir * 4) * s, ground - 56 * s);
    ctx.lineTo(cx + (24 + dir * 10) * s, ground - (78 + rnd() * 8) * s);
    ctx.lineTo(cx + 40 * s, ground - 58 * s); ctx.fill();
  }
  for (let i = 0; i < 5; i++) { // back spikes / thorns / fins
    const px = cx + (-38 + i * 17) * s;
    ctx.beginPath(); ctx.moveTo(px, ground - 42 * s); ctx.lineTo(px + 7 * s, ground - (62 + rnd() * 12) * s); ctx.lineTo(px + 14 * s, ground - 42 * s); ctx.fill();
  }
  for (const lx of [-30, -8, 16, 32]) ctx.fillRect(cx + lx * s, ground - 14 * s, 8 * s, 14 * s); // legs
  ctx.strokeStyle = '#140b26'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 44 * s, ground - 30 * s);
  ctx.quadraticCurveTo(cx - 66 * s, ground - 46 * s, cx - 58 * s, ground - 66 * s); ctx.stroke(); // tail
  ctx.fillStyle = clan.pale;
  ctx.beginPath(); ctx.arc(cx + 40 * s, ground - 48 * s, 2.8 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = clan.color; ctx.font = `${18 * s}px Arial`; ctx.textAlign = 'center';
  ctx.fillText(clan.shape, cx - 6 * s, ground - 16 * s);
}

function drawRobedFigure(ctx, def, cx, ground, h, clan, rnd) {
  const s = h / 100;
  ctx.beginPath(); // robe
  ctx.moveTo(cx, ground - 84 * s);
  ctx.quadraticCurveTo(cx + 30 * s, ground - 60 * s, cx + 26 * s, ground);
  ctx.lineTo(cx - 26 * s, ground);
  ctx.quadraticCurveTo(cx - 30 * s, ground - 60 * s, cx, ground - 84 * s);
  ctx.fill();
  ctx.beginPath(); ctx.arc(cx, ground - 72 * s, 15 * s, 0, Math.PI * 2); ctx.fill(); // hood
  ctx.fillStyle = clan.pale;
  for (const dir of [-1, 1]) { ctx.beginPath(); ctx.arc(cx + dir * 5 * s, ground - 73 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill(); }
  // staff with a glowing lantern orb
  ctx.strokeStyle = '#140b26'; ctx.lineWidth = 5 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + 34 * s, ground); ctx.lineTo(cx + 40 * s, ground - 88 * s); ctx.stroke();
  const orb = ctx.createRadialGradient(cx + 41 * s, ground - 94 * s, 1, cx + 41 * s, ground - 94 * s, 20 * s);
  orb.addColorStop(0, '#fff6dd'); orb.addColorStop(0.4, clan.color); orb.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(cx + 41 * s, ground - 94 * s, 20 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = clan.color; ctx.font = `${19 * s}px Arial`; ctx.textAlign = 'center';
  ctx.fillText(clan.shape, cx, ground - 34 * s);
  void rnd;
}

function drawSpellMotif(ctx, def, cx, cy, r, clan) {
  ctx.save();
  ctx.translate(cx, cy);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.5);
  glow.addColorStop(0, clan.pale); glow.addColorStop(0.45, clan.color); glow.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6dd'; ctx.strokeStyle = '#fff6dd'; ctx.lineCap = 'round';
  if (def.art === 'spark' || def.art === 'nova') { // starburst
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, len = r * (i % 2 ? 0.75 : 1.15);
      ctx.lineWidth = r * 0.16;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
      ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2); ctx.fill();
  } else if (def.art === 'wind') { // swirling arcs
    ctx.lineWidth = r * 0.18;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, r * (0.35 + i * 0.3), i * 1.4, i * 1.4 + 3.6); ctx.stroke(); }
  } else if (def.art === 'snare') { // thorn ring
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
      ctx.lineTo(Math.cos(a + 0.18) * r * 1.1, Math.sin(a + 0.18) * r * 1.1);
      ctx.lineTo(Math.cos(a + 0.36) * r * 0.55, Math.sin(a + 0.36) * r * 0.55);
      ctx.fill();
    }
    ctx.fillStyle = clan.deep; ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2); ctx.fill();
  } else if (def.art === 'pact') { // crescent over a diamond
    ctx.beginPath(); ctx.arc(0, -r * 0.2, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = clan.deep; ctx.beginPath(); ctx.arc(r * 0.34, -r * 0.38, r * 0.52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6dd';
    ctx.beginPath(); ctx.moveTo(0, r * 0.35); ctx.lineTo(r * 0.34, r * 0.78); ctx.lineTo(0, r * 1.15); ctx.lineTo(-r * 0.34, r * 0.78); ctx.fill();
  } else { // blessing: a lantern
    ctx.fillRect(-r * 0.34, -r * 0.72, r * 0.68, r * 0.18);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.52, r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = clan.color; ctx.font = `${r * 0.8}px Arial`; ctx.textAlign = 'center';
    ctx.fillText(clan.shape, 0, r * 0.3);
    ctx.fillStyle = '#fff6dd'; ctx.fillRect(-r * 0.34, r * 0.6, r * 0.68, r * 0.18);
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
