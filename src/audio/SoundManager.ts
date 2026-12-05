/**
 * Pure Web Audio API Chiptune BGM & SFX Manager.
 * Auto-unlocks on first user interaction, zero external audio assets required.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private bgmEnabled = true;
  private sfxEnabled = true;
  private bgmTimer: number | null = null;
  private noteIndex = 0;

  // Cheerful pastoral Stardew-inspired pentatonic/major melody (MIDI notes -> Hz)
  private readonly melodyNotes: number[] = [
    60, 64, 67, 72, 71, 67, 64, 67,
    62, 65, 69, 74, 72, 69, 65, 67,
    60, 64, 67, 72, 76, 74, 72, 69,
    67, 69, 71, 72, 67, 64, 60, 0,
  ];

  private readonly bassNotes: number[] = [
    48, 0, 55, 0, 48, 0, 55, 0,
    50, 0, 57, 0, 55, 0, 50, 0,
    48, 0, 55, 0, 53, 0, 57, 0,
    55, 0, 52, 0, 48, 0, 48, 0,
  ];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (ctx && this.bgmEnabled && this.bgmTimer === null) {
      this.startBgmLoop();
    }
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (enabled) {
      this.ensureContext();
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (enabled) {
      this.ensureContext();
    }
  }

  public toggleBgm(): boolean {
    this.setBgmEnabled(!this.bgmEnabled);
    return this.bgmEnabled;
  }

  public toggleSfx(): boolean {
    this.setSfxEnabled(!this.sfxEnabled);
    return this.sfxEnabled;
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    slideToFreq?: number
  ): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private startBgmLoop(): void {
    if (this.bgmTimer !== null) return;
    const stepMs = 240; // ~125 BPM 8th notes
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const idx = this.noteIndex % this.melodyNotes.length;
      const m = this.melodyNotes[idx];
      const b = this.bassNotes[idx];
      if (m > 0) {
        this.playTone(this.midiToFreq(m), 0.18, 'triangle', 0.035);
      }
      if (b > 0) {
        this.playTone(this.midiToFreq(b), 0.22, 'sine', 0.03);
      }
      this.noteIndex = (this.noteIndex + 1) % this.melodyNotes.length;
    }, stepMs);
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public playClick(): void {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(660, 0.06, 'square', 0.05, 0, 880);
  }

  public playBuild(): void {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(330, 0.08, 'square', 0.07, 0);
    this.playTone(440, 0.1, 'square', 0.07, 0.06);
    this.playTone(587, 0.12, 'triangle', 0.08, 0.12);
  }

  public playUpgrade(): void {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(523.25, 0.08, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.08, 'triangle', 0.08, 0.07);
    this.playTone(783.99, 0.08, 'triangle', 0.08, 0.14);
    this.playTone(1046.5, 0.18, 'triangle', 0.09, 0.21);
  }

  public playLink(): void {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(440, 0.09, 'sine', 0.08, 0, 880);
    this.playTone(880, 0.09, 'triangle', 0.06, 0.07);
  }

  public playCoin(): void {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(987.77, 0.06, 'square', 0.04, 0);
    this.playTone(1318.51, 0.14, 'square', 0.04, 0.05);
  }

  public playComboCoin(comboIndex: number): void {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    // Rising pentatonic pitch with each tile resolved
    const semitones = Math.min(18, comboIndex);
    const baseFreq = 523.25 * Math.pow(2, semitones / 12);
    this.playTone(baseFreq, 0.07, 'triangle', 0.06, 0);
    this.playTone(baseFreq * 1.25, 0.09, 'square', 0.035, 0.03);
  }

  public playRentPaid(): void {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(523.25, 0.09, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.09, 'triangle', 0.08, 0.08);
    this.playTone(783.99, 0.09, 'triangle', 0.08, 0.16);
    this.playTone(1046.5, 0.24, 'triangle', 0.09, 0.24);
  }

  public playShovel(): void {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(260, 0.07, 'sawtooth', 0.05, 0, 140);
    this.playTone(180, 0.08, 'triangle', 0.06, 0.05, 110);
  }

  public playGameOver(): void {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(392.0, 0.16, 'sawtooth', 0.06, 0);
    this.playTone(349.23, 0.16, 'sawtooth', 0.06, 0.16);
    this.playTone(311.13, 0.18, 'sawtooth', 0.06, 0.32);
    this.playTone(261.63, 0.35, 'sawtooth', 0.07, 0.48);
  }

  public playError(): void {
    if (!this.sfxEnabled) return;
    this.ensureContext();
    this.playTone(220, 0.12, 'sawtooth', 0.06, 0, 150);
  }

  public destroy(): void {
    this.stopBgmLoop();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
