// The show's sound, synthesised with Web Audio: no files to download. It can
// only start after a tap (browser rule), and nothing here may ever break the
// show, so every call is safe when audio is missing or blocked.
import { mulberry32 } from "./shared";
import type { Sound } from "./timeline";

const VOLUME = 0.5;

class ShowAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private at = 0;
  muted = false;

  /** Call from a tap or a key press. */
  ensure(): void {
    try {
      if (!this.ctx) {
        const AC: typeof AudioContext | undefined = window.AudioContext ?? (window as any).webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : VOLUME;
        // A compressor keeps ten explosions at once from clipping.
        const limiter = this.ctx.createDynamicsCompressor();
        this.master.connect(limiter);
        limiter.connect(this.ctx.destination);
        const n = this.ctx.sampleRate, r = mulberry32(0xc0ffee);
        this.noise = this.ctx.createBuffer(1, n, n);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = r() * 2 - 1;
      }
      if (this.ctx.state === "suspended") void this.ctx.resume().catch(() => {});
    } catch { /* no audio here: stay silent */ }
  }
  setMuted(m: boolean): void {
    this.muted = m;
    try { if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : VOLUME, this.ctx.currentTime, 0.02); } catch { /* ignore */ }
  }
  /** True once the browser lets us make noise. */
  get running(): boolean { return this.ctx?.state === "running"; }

  private tone(from: number, to: number, dur: number, type: OscillatorType, gain: number, when = 0): void {
    if (!this.running || this.muted) return;
    const t = this.at + when, o = this.ctx!.createOscillator(), g = this.ctx!.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master!);
    o.start(t); o.stop(t + dur + 0.02);
  }
  private hiss(dur: number, gain: number, freq: number, type: BiquadFilterType = "lowpass", when = 0, sweepTo?: number): void {
    if (!this.running || this.muted || !this.noise) return;
    const t = this.at + when, src = this.ctx!.createBufferSource(), f = this.ctx!.createBiquadFilter(), g = this.ctx!.createGain();
    src.buffer = this.noise; src.loop = true;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master!);
    src.start(t); src.stop(t + dur + 0.02);
  }

  /** Play a sound `delay` seconds from now. */
  play(s: Sound, delay = 0): void {
    try {
      if (!this.running) return;
      this.at = this.ctx!.currentTime + Math.max(0, delay);
      this.sounds[s]();
    } catch { /* never in the way of the show */ }
  }

  private sounds: Record<Sound, () => void> = {
    whoosh: () => this.hiss(0.35, 0.22, 300, "bandpass", 0, 2400),
    alarm: () => { this.tone(620, 620, 0.12, "square", 0.1); this.tone(470, 470, 0.12, "square", 0.1, 0.14); },
    lock: () => { this.tone(880, 880, 0.06, "square", 0.09); this.tone(880, 880, 0.06, "square", 0.09, 0.14); this.tone(180, 640, 0.75, "sawtooth", 0.06, 0.1); },
    fall: () => { this.tone(1500, 220, 0.42, "sine", 0.14); this.hiss(0.42, 0.1, 3200, "bandpass", 0, 500); },
    boom: () => { this.tone(100, 28, 0.35, "sine", 0.45); this.hiss(0.4, 0.25, 700, "lowpass", 0, 90); },
    bigboom: () => { this.tone(130, 28, 0.6, "sine", 0.7); this.hiss(0.7, 0.4, 900, "lowpass", 0, 90); },
    pop: () => { this.tone(190, 60, 0.14, "sine", 0.24); this.hiss(0.08, 0.1, 1400); },
    tick: () => this.tone(1250, 1100, 0.05, "square", 0.09),
    thud: () => { this.tone(160, 45, 0.22, "sine", 0.4); this.hiss(0.12, 0.12, 500); },
    hop: () => this.tone(420, 760, 0.09, "triangle", 0.13),
    clack: () => { this.hiss(0.05, 0.2, 2600, "bandpass"); this.tone(320, 170, 0.06, "square", 0.08); },
    load: () => { this.hiss(0.035, 0.16, 4200, "bandpass"); this.tone(900, 640, 0.04, "triangle", 0.09); },
    whirl: () => { for (let i = 0; i < 16; i++) this.hiss(0.025, 0.12 * (1 - i / 20), 3400, "bandpass", 0.055 * i + 0.0032 * i * i); },
    ratchet: () => { for (let i = 0; i < 22; i++) this.tone(1050, 900, 0.025, "square", 0.05, 0.045 * i + 0.0026 * i * i); },
    cock: () => { this.hiss(0.05, 0.18, 1900, "bandpass"); this.tone(95, 55, 0.13, "sine", 0.45, 0.12); this.tone(85, 50, 0.16, "sine", 0.38, 0.32); },
    click: () => { this.hiss(0.03, 0.22, 3000, "bandpass"); this.tone(520, 300, 0.05, "square", 0.08); },
    bang: () => { this.hiss(0.22, 0.6, 2600, "lowpass", 0, 220); this.tone(150, 32, 0.5, "sine", 0.75); this.hiss(0.7, 0.16, 800, "lowpass", 0.08, 90); },
    chime: () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { this.tone(f, f, 0.7, "sine", 0.16, i * 0.13); this.tone(f * 2, f * 2, 0.4, "sine", 0.05, i * 0.13); }); this.hiss(0.9, 0.06, 6000, "highpass", 0.1); },
    riser: () => { this.tone(120, 1000, 1.2, "sawtooth", 0.12); this.hiss(1.2, 0.1, 400, "bandpass", 0, 3200); },
    zap: () => { this.tone(1800, 120, 0.16, "sawtooth", 0.16); this.hiss(0.1, 0.1, 4000, "highpass"); },
    shatter: () => { this.hiss(0.09, 0.22, 1600, "bandpass"); this.hiss(0.5, 0.2, 4200, "highpass", 0.05, 900); this.tone(1800, 700, 0.3, "sine", 0.09, 0.06); this.tone(130, 45, 0.3, "sine", 0.3, 0.1); },
    gallop: () => { for (const w of [0, 0.3, 0.6]) { this.tone(220, 140, 0.05, "triangle", 0.12, w); this.tone(180, 120, 0.05, "triangle", 0.1, w + 0.09); } },
    stop: () => { this.tone(660, 60, 0.45, "sawtooth", 0.14); this.hiss(0.3, 0.08, 2000, "lowpass", 0, 120); },
    ding: () => { this.tone(1320, 1320, 0.35, "sine", 0.2); this.tone(1980, 1980, 0.3, "sine", 0.08, 0.01); },
  };
}

export const showAudio = (): ShowAudio => ((window as any).__qoriShowAudio ??= new ShowAudio());
