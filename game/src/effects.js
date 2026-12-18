// Juice: floating damage numbers, particle bursts, attack lunges, screen
// shake and the slow lantern motes that drift behind the table. All cosmetic —
// the engine has already decided what happened; this makes it land.

export class Effects {
  constructor() {
    this.floaters = [];
    this.particles = [];
    this.lunges = new Map(); // creature uid -> {dx, dy, t}
    this.shake = 0;
    this.flash = null; // {color, t}
  }

  addFloater(x, y, text, color = '#fff', size = 30) {
    this.floaters.push({ x, y, text, color, size, t: 0, life: 1.15 });
  }

  burst(x, y, color, n = 22, speed = 190) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: 0, life: 0.55 + Math.random() * 0.5, color, r: 2 + Math.random() * 3.5 });
    }
  }

  confetti(width, height) {
    const colors = ['#ffd166', '#ff7a3c', '#39b6ff', '#5ed45e', '#b678ff', '#fff3d6'];
    for (let i = 0; i < 160; i++) {
      this.particles.push({
        x: Math.random() * width, y: -20 - Math.random() * height * 0.5,
        vx: (Math.random() - 0.5) * 70, vy: 90 + Math.random() * 150,
        t: 0, life: 2.6 + Math.random() * 1.6, color: colors[i % colors.length], r: 3 + Math.random() * 4, confetti: true,
      });
    }
  }

  lunge(uid, dx, dy) { this.lunges.set(uid, { dx, dy, t: 0 }); }
  kick(amount = 7) { this.shake = Math.max(this.shake, amount); }
  screenFlash(color) { this.flash = { color, t: 0 }; }

  lungeOffset(uid) {
    const l = this.lunges.get(uid);
    if (!l) return { x: 0, y: 0 };
    const k = Math.sin(Math.min(1, l.t / 0.42) * Math.PI); // out fast, back soft
    return { x: l.dx * k, y: l.dy * k };
  }

  update(dt) {
    for (const f of this.floaters) { f.t += dt; f.y -= 46 * dt; }
    this.floaters = this.floaters.filter((f) => f.t < f.life);
    for (const p of this.particles) {
      p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.confetti ? 26 : 330) * dt;
      if (p.confetti) p.vx += Math.sin(p.t * 6 + p.y * 0.02) * 22 * dt;
    }
    this.particles = this.particles.filter((p) => p.t < p.life);
    for (const [uid, l] of this.lunges) { l.t += dt; if (l.t > 0.45) this.lunges.delete(uid); }
    this.shake = Math.max(0, this.shake - dt * 26);
    if (this.flash) { this.flash.t += dt; if (this.flash.t > 0.4) this.flash = null; }
  }

  draw(ctx) {
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      if (p.confetti) ctx.fillRect(p.x, p.y, p.r * 1.7, p.r);
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const f of this.floaters) {
      const k = f.t / f.life;
      ctx.globalAlpha = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;
      ctx.font = `900 ${f.size}px Arial, sans-serif`;
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,6,20,0.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    if (this.flash) {
      ctx.globalAlpha = 0.22 * (1 - this.flash.t / 0.4);
      ctx.fillStyle = this.flash.color;
      ctx.fillRect(0, 0, 1280, 720);
      ctx.globalAlpha = 1;
    }
  }
}

export const easeOut = (t) => 1 - Math.pow(1 - t, 3);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
