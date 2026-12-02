export type SoundVehicleMode = 'walk' | 'bike' | 'boat' | 'jetplane';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private noiseGain: GainNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private muted = false;
  private initialized = false;

  init(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.32;
      this.masterGain.connect(this.ctx.destination);

      // Engine oscillator
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 60;

      const engFilter = this.ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 260;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      this.engineOsc.connect(engFilter);
      engFilter.connect(this.engineGain);
      this.engineGain.connect(this.masterGain);
      this.engineOsc.start();

      // Continuous filtered white noise (water wake / jet thrust)
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = noiseBuffer;
      noiseSource.loop = true;

      this.noiseFilter = this.ctx.createBiquadFilter();
      this.noiseFilter.type = 'bandpass';
      this.noiseFilter.frequency.value = 500;
      this.noiseFilter.Q.value = 0.8;

      this.noiseGain = this.ctx.createGain();
      this.noiseGain.gain.value = 0;

      noiseSource.connect(this.noiseFilter);
      this.noiseFilter.connect(this.noiseGain);
      this.noiseGain.connect(this.masterGain);
      noiseSource.start();

      this.initialized = true;
    } catch {
      // Web Audio blocked or unavailable
    }
  }

  setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.32, this.ctx.currentTime, 0.05);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  updateContinuous(mode: SoundVehicleMode, speedRatio: number, isBoosting = false): void {
    if (!this.initialized || !this.ctx || !this.engineOsc || !this.engineGain || !this.noiseGain || !this.noiseFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    const clamped = Math.min(1.5, Math.max(0, speedRatio));

    if (mode === 'walk') {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.noiseGain.gain.setTargetAtTime(0, now, 0.08);
    } else if (mode === 'bike') {
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.setTargetAtTime(55 + clamped * 115, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.08 + clamped * 0.12, now, 0.06);
      this.noiseGain.gain.setTargetAtTime(0, now, 0.08);
    } else if (mode === 'boat') {
      this.engineOsc.type = 'triangle';
      this.engineOsc.frequency.setTargetAtTime(48 + clamped * 65, now, 0.08);
      this.engineGain.gain.setTargetAtTime(0.06 + clamped * 0.09, now, 0.08);
      this.noiseFilter.frequency.setTargetAtTime(350 + clamped * 550, now, 0.1);
      this.noiseGain.gain.setTargetAtTime(clamped * 0.16, now, 0.08);
    } else if (mode === 'jetplane') {
      this.engineOsc.type = 'sawtooth';
      const boostMul = isBoosting ? 1.35 : 1.0;
      this.engineOsc.frequency.setTargetAtTime((85 + clamped * 130) * boostMul, now, 0.08);
      this.engineGain.gain.setTargetAtTime(0.07 + clamped * 0.08, now, 0.08);
      this.noiseFilter.frequency.setTargetAtTime((650 + clamped * 1200) * boostMul, now, 0.08);
      this.noiseGain.gain.setTargetAtTime(0.08 + clamped * (isBoosting ? 0.25 : 0.14), now, 0.08);
    }
  }

  playJump(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playMount(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [330, 440, 660];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      gain.gain.setValueAtTime(0.14, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.1);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.11);
    });
  }

  playArcadeChime(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);
      gain.gain.setValueAtTime(0.09, now + idx * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.2);
    });
  }
}
