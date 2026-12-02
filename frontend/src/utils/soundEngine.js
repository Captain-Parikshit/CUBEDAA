class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.45;
    this.ambienceEnabled = false;
    this.ambienceNodes = null;
  }

  ensureContext() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
    if (!this.enabled) {
      this.stopAmbience();
    } else if (this.ambienceEnabled) {
      this.startAmbience();
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, Number(val)));
    if (this.ambienceNodes?.gain && this.ctx) {
      this.ambienceNodes.gain.gain.setTargetAtTime(
        this.volume * 0.035,
        this.ctx.currentTime,
        0.08
      );
    }
  }

  setAmbience(val) {
    this.ambienceEnabled = Boolean(val);
    if (this.ambienceEnabled && this.enabled) {
      this.startAmbience();
    } else {
      this.stopAmbience();
    }
  }

  playMove(notation) {
    if (!this.enabled || this.volume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const isPrime = notation.endsWith("'");
    const isDouble = notation.endsWith('2');
    const now = ctx.currentTime;

    const triggerClick = (offset, baseFreq) => {
      // Short filtered noise burst + subtle resonant body thud (like speedcube magnet click)
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + offset + 0.048);

      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(this.volume * 0.22, now + offset + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.055);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.06);
    };

    if (isDouble) {
      triggerClick(0, 420);
      triggerClick(0.065, 480);
    } else if (isPrime) {
      triggerClick(0, 340);
    } else {
      triggerClick(0, 460);
    }
  }

  playClick() {
    if (!this.enabled || this.volume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.025);
    gain.gain.setValueAtTime(this.volume * 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playSolved() {
    if (!this.enabled || this.volume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.075);
      gain.gain.setValueAtTime(0.0001, now + i * 0.075);
      gain.gain.linearRampToValueAtTime(this.volume * 0.16, now + i * 0.075 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.075 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.075);
      osc.stop(now + i * 0.075 + 0.45);
    });
  }

  startAmbience() {
    if (this.ambienceNodes) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.value = 110;
    osc2.type = 'triangle';
    osc2.frequency.value = 164.81;

    filter.type = 'lowpass';
    filter.frequency.value = 320;

    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(this.volume * 0.035, ctx.currentTime + 0.6);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start();
    osc2.start();
    this.ambienceNodes = { osc1, osc2, gain };
  }

  stopAmbience() {
    if (!this.ambienceNodes) return;
    try {
      this.ambienceNodes.osc1.stop();
      this.ambienceNodes.osc2.stop();
    } catch (_) {}
    this.ambienceNodes = null;
  }
}

export const soundEngine = new SoundEngine();
