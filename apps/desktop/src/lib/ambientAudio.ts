export type AmbientMode =
  | 'off'
  | 'brown'
  | 'pink'
  | 'white'
  | 'rain'
  | 'binaural-gamma'
  | 'binaural-beta'
  | 'binaural-alpha'
  | 'binaural-theta';

export interface AmbientPreset {
  id: AmbientMode;
  label: string;
  subtitle: string;
}

export const AMBIENT_PRESETS: AmbientPreset[] = [
  { id: 'off', label: 'Off', subtitle: 'Silent' },
  { id: 'brown', label: 'Brown Noise', subtitle: 'Deep cabin rumble' },
  { id: 'pink', label: 'Pink Noise', subtitle: 'Balanced acoustic mask' },
  { id: 'white', label: 'White Noise', subtitle: 'Crisp static focus' },
  { id: 'rain', label: 'Rain on Glass', subtitle: 'Filtered soft rainfall' },
  { id: 'binaural-gamma', label: '40 Hz Gamma', subtitle: 'Peak STEM focus' },
  { id: 'binaural-beta', label: '14 Hz Beta', subtitle: 'Active problem solving' },
  { id: 'binaural-alpha', label: '10 Hz Alpha', subtitle: 'Calm reading & recall' },
  { id: 'binaural-theta', label: '6 Hz Theta', subtitle: 'Deep creative synthesis' },
];

export interface PomodoroPreset {
  id: string;
  label: string;
  focusMinutes: number;
  breakMinutes: number;
}

export const POMODORO_PRESETS: PomodoroPreset[] = [
  { id: 'sprint', label: '15/3 Sprint', focusMinutes: 15, breakMinutes: 3 },
  { id: 'classic', label: '25/5 Classic', focusMinutes: 25, breakMinutes: 5 },
  { id: 'deep', label: '50/10 Deep Work', focusMinutes: 50, breakMinutes: 10 },
  { id: 'ultradian', label: '90/20 Ultradian', focusMinutes: 90, breakMinutes: 20 },
];

class AmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: AudioNode[] = [];
  private mode: AmbientMode = 'off';
  private volume = 0.25;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getMode(): AmbientMode {
    return this.mode;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.ctx && this.masterGain && this.mode !== 'off') {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.35, this.ctx.currentTime, 0.08);
    }
  }

  public stop(): void {
    this.mode = 'off';
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    }
    const nodes = this.activeNodes;
    this.activeNodes = [];
    setTimeout(() => {
      for (const node of nodes) {
        try {
          if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
            (node as AudioScheduledSourceNode).stop();
          }
          node.disconnect();
        } catch {
          // ignore already stopped
        }
      }
    }, 150);
  }

  public setMode(next: AmbientMode): void {
    if (next === this.mode) return;
    this.stop();
    if (next === 'off') return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.mode = next;

    if (next.startsWith('binaural-')) {
      const beatHz =
        next === 'binaural-gamma' ? 40 : next === 'binaural-beta' ? 14 : next === 'binaural-alpha' ? 10 : 6;
      const baseHz = 200;
      const leftOsc = ctx.createOscillator();
      const rightOsc = ctx.createOscillator();
      const leftPan = ctx.createStereoPanner();
      const rightPan = ctx.createStereoPanner();
      leftOsc.type = 'sine';
      rightOsc.type = 'sine';
      leftOsc.frequency.value = baseHz;
      rightOsc.frequency.value = baseHz + beatHz;
      leftPan.pan.value = -1;
      rightPan.pan.value = 1;
      leftOsc.connect(leftPan).connect(this.masterGain);
      rightOsc.connect(rightPan).connect(this.masterGain);
      leftOsc.start();
      rightOsc.start();
      this.activeNodes = [leftOsc, rightOsc, leftPan, rightPan];
    } else {
      // Synthesize 4 seconds of looping noise buffer
      const length = ctx.sampleRate * 4;
      const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = buffer.getChannelData(ch);
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        let lastOut = 0;
        for (let i = 0; i < length; i++) {
          const white = Math.random() * 2 - 1;
          if (next === 'white') {
            data[i] = white * 0.35;
          } else if (next === 'pink' || next === 'rain') {
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
            b6 = white * 0.115926;
          } else {
            // Brown noise
            lastOut = (lastOut + 0.02 * white) / 1.02;
            data[i] = lastOut * 2.2;
          }
        }
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      if (next === 'rain') {
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1100;
        filter.Q.value = 0.7;
        src.connect(filter).connect(this.masterGain);
        this.activeNodes = [src, filter];
      } else {
        src.connect(this.masterGain);
        this.activeNodes = [src];
      }
      src.start();
    }

    this.masterGain.gain.setTargetAtTime(this.volume * 0.35, ctx.currentTime, 0.25);
  }

  public playCompletionChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [528, 792, 1056];
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.9);
    }
  }

  public playKeyClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.018);
    gain.gain.setValueAtTime(0.025, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.022);
  }
}

export const ambientAudio = new AmbientAudioEngine();
