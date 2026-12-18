// fx.js — atmosphere and feedback: drifting embers on a background
// canvas, burst particles, floating combat numbers, screen shake, and a
// tiny synthesized soundscape (no audio files, everything is WebAudio).

const TAU = Math.PI * 2;

export class EmberField {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.motes = [];
    this.bursts = [];
    this.resize();
    addEventListener('resize', () => this.resize());
    for (let i = 0; i < 90; i++) this.motes.push(this.newMote(true));
    this.last = performance.now();
    const tick = (now) => { this.frame(now); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }

  resize() {
    this.canvas.width = innerWidth * devicePixelRatio;
    this.canvas.height = innerHeight * devicePixelRatio;
  }

  newMote(anywhere = false) {
    return {
      x: Math.random() * innerWidth,
      y: anywhere ? Math.random() * innerHeight : innerHeight + 10,
      r: 0.8 + Math.random() * 2.4,
      vy: -(8 + Math.random() * 26),
      sway: Math.random() * TAU,
      hue: 18 + Math.random() * 36,
      alpha: 0.25 + Math.random() * 0.65,
    };
  }

  burst(x, y, color, count = 26, speed = 260) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const v = speed * (0.25 + Math.random() * 0.9);
      this.bursts.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        r: 1.5 + Math.random() * 3.2, life: 1, decay: 1.1 + Math.random() * 1.3, color,
      });
    }
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const { ctx } = this;
    ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const m of this.motes) {
      m.y += m.vy * dt;
      m.sway += dt * 1.4;
      m.x += Math.sin(m.sway) * 14 * dt;
      if (m.y < -12) Object.assign(m, this.newMote());
      const flicker = 0.75 + 0.25 * Math.sin(now / 300 + m.sway * 3);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, TAU);
      ctx.fillStyle = `hsla(${m.hue}, 95%, 62%, ${m.alpha * flicker})`;
      ctx.shadowColor = `hsla(${m.hue}, 95%, 55%, .9)`;
      ctx.shadowBlur = 9;
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    this.bursts = this.bursts.filter((p) => p.life > 0);
    for (const p of this.bursts) {
      p.life -= p.decay * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += 320 * dt; p.vx *= 0.985;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.1, p.r * p.life), 0, TAU);
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

// A number that rises from an element and fades — damage, healing, shield.
export function floatText(anchorEl, text, className = '') {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `float-text ${className}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2 + (Math.random() * 40 - 20)}px`;
  el.style.top = `${rect.top + rect.height * 0.3}px`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1250);
}

export function shake(el, strength = 1) {
  if (!el) return;
  el.animate([
    { transform: 'translate(0,0)' },
    { transform: `translate(${-7 * strength}px, ${3 * strength}px)` },
    { transform: `translate(${6 * strength}px, ${-3 * strength}px)` },
    { transform: `translate(${-4 * strength}px, 1px)` },
    { transform: 'translate(0,0)' },
  ], { duration: 320, easing: 'ease-out' });
}

// Synthesized sound: soft plucks for cards, a low thud for hits, a rising
// arpeggio for victory. Created lazily on first user gesture.
export class SoundBank {
  constructor() { this.ctx = null; this.muted = false; }

  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, { type = 'sine', dur = 0.18, gain = 0.12, slide = 0, delay = 0 } = {}) {
    if (this.muted || !this.ensure()) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(gain, t + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  playCard() { this.tone(520, { type: 'triangle', dur: 0.12, gain: 0.07, slide: 240 }); }
  hit(big = false) {
    this.tone(big ? 90 : 130, { type: 'sine', dur: 0.28, gain: big ? 0.28 : 0.18, slide: -50 });
    this.tone(880, { type: 'square', dur: 0.05, gain: 0.03 });
  }
  wardBreak() { [660, 880, 1320].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.16, gain: 0.1, delay: i * 0.05 })); }
  heal() { [523, 659, 784].forEach((f, i) => this.tone(f, { type: 'sine', dur: 0.3, gain: 0.08, delay: i * 0.07 })); }
  guard() { this.tone(240, { type: 'triangle', dur: 0.2, gain: 0.1, slide: 120 }); }
  draw() { this.tone(740, { type: 'sine', dur: 0.09, gain: 0.05, slide: 160 }); }
  victory() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.5, gain: 0.12, delay: i * 0.11 })); }
  defeat() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, { type: 'sine', dur: 0.55, gain: 0.12, delay: i * 0.16 })); }
}
