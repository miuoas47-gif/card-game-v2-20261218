// Synthesised sound: no audio files, just WebAudio oscillators. A soft plucked
// arpeggio loops under the duel; every action has its own small voice — the
// thock of a card landing, a sword hit, a lantern flaring when you heal.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  tone(freq, { type = 'sine', dur = 0.16, vol = 0.16, slide = 0, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  noise(dur = 0.12, vol = 0.12, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 1400;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'click': this.tone(660, { type: 'triangle', dur: 0.07, vol: 0.08 }); break;
      case 'draw': this.noise(0.09, 0.05); this.tone(520, { type: 'triangle', dur: 0.1, vol: 0.05, slide: 160 }); break;
      case 'play': this.noise(0.08, 0.1); this.tone(220, { type: 'triangle', dur: 0.14, vol: 0.14, slide: -60 }); break;
      case 'spell': [880, 1174, 1568].forEach((f, i) => this.tone(f, { type: 'sine', dur: 0.22, vol: 0.07, delay: i * 0.05 })); break;
      case 'hit': this.noise(0.14, 0.18); this.tone(150, { type: 'square', dur: 0.12, vol: 0.07, slide: -70 }); break;
      case 'heroHit': this.noise(0.2, 0.22); this.tone(98, { type: 'sawtooth', dur: 0.3, vol: 0.12, slide: -40 }); break;
      case 'death': this.tone(392, { type: 'triangle', dur: 0.34, vol: 0.12, slide: -260 }); this.noise(0.25, 0.08); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.tone(f, { dur: 0.3, vol: 0.07, delay: i * 0.07 })); break;
      case 'aegis': this.tone(1244, { type: 'triangle', dur: 0.25, vol: 0.1, slide: 500 }); break;
      case 'turn': this.tone(440, { type: 'triangle', dur: 0.12, vol: 0.08 }); this.tone(587, { type: 'triangle', dur: 0.16, vol: 0.08, delay: 0.09 }); break;
      case 'win': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.5, vol: 0.13, delay: i * 0.13 })); break;
      case 'lose': [392, 349, 311, 261].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.55, vol: 0.12, delay: i * 0.2 })); break;
    }
  }

  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const scale = [220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
    const pattern = [0, 2, 4, 7, 4, 5, 4, 2, 0, 2, 4, 5, 7, 5, 4, 2];
    this.musicTimer = setInterval(() => {
      if (!this.muted) this.tone(scale[pattern[this.step % pattern.length]], { type: 'triangle', dur: 0.9, vol: 0.028 });
      this.step += 1;
    }, 460);
  }

  toggleMute() { this.muted = !this.muted; return this.muted; }
}
