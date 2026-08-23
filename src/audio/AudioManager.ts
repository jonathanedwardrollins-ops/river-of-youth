/**
 * License-safe placeholder audio: every sound is synthesized with WebAudio
 * (no copyrighted samples, no binary assets). Master volume + mute.
 */

type SfxName =
  | 'swing'
  | 'throw'
  | 'shoot'
  | 'empty'
  | 'player-hit'
  | 'enemy-hit'
  | 'piranha-bite'
  | 'croc-strike'
  | 'croc-latch'
  | 'mosquito-buzz'
  | 'wood-crack'
  | 'tile-destroyed'
  | 'pickup'
  | 'place'
  | 'invalid'
  | 'trader'
  | 'coin'
  | 'eat'
  | 'day'
  | 'night'
  | 'game-over'
  | 'splash'
  | 'click';

export class AudioManager {
  private static instance_: AudioManager | null = null;
  static get instance(): AudioManager {
    if (!this.instance_) this.instance_ = new AudioManager();
    return this.instance_;
  }

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private rainNoise: AudioBufferSourceNode | null = null;
  /** Low-health alarm: a slow two-note pulse that keeps going until you heal. */
  private alarmTimer: number | null = null;
  private alarmOn = false;
  private rainGain: GainNode | null = null;
  /** Sound-effect volume (master gain for all synthesized SFX + rain). */
  sfxVolume = 0.6;
  /** Music bed volume (consumed by the MusicManager). */
  musicVolume = 0.6;
  muted = false;
  /** Notified when mute/volume change (the music bed listens). */
  onSettingsChanged?: () => void;

  /** Back-compat alias for the SFX volume. */
  get volume(): number {
    return this.sfxVolume;
  }

  /** Must be called from a user gesture (menu click) to unlock audio. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(this.ctx.destination);
  }

  setSfxVolume(v: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.muted ? 0 : this.sfxVolume;
    this.onSettingsChanged?.();
  }

  setMusicVolume(v: number): void {
    this.musicVolume = Math.max(0, Math.min(1, v));
    this.onSettingsChanged?.();
  }

  /** Back-compat: adjusts the SFX volume. */
  setVolume(v: number): void {
    this.setSfxVolume(v);
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : this.sfxVolume;
    this.onSettingsChanged?.();
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** Soft rain hiss, played only while it's raining. */
  startRain(): void {
    if (!this.ctx || !this.master || this.rainNoise) return;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.rainNoise = this.ctx.createBufferSource();
    this.rainNoise.buffer = buf;
    this.rainNoise.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3200;
    filter.Q.value = 0.6;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;
    this.rainGain.gain.linearRampToValueAtTime(0.1, this.ctx.currentTime + 1.2);
    this.rainNoise.connect(filter).connect(this.rainGain).connect(this.master);
    this.rainNoise.start();
  }

  stopRain(): void {
    if (!this.ctx || !this.rainNoise) return;
    const noise = this.rainNoise;
    this.rainGain?.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 1);
    this.rainNoise = null;
    setTimeout(() => {
      noise.stop();
      noise.disconnect();
    }, 1200);
  }

  /**
   * A soft, insistent heartbeat while the explorer is badly hurt. Deliberately
   * low and rounded — it should nag, not stab at the ears — and it stops the
   * instant they are patched up.
   */
  startLowHealthAlarm(): void {
    if (this.alarmOn) return;
    this.alarmOn = true;
    const beat = () => {
      if (!this.alarmOn) return;
      if (this.ctx && this.master && !this.muted) {
        const t = this.ctx.currentTime;
        // Two muted thumps, like a pulse in the ears.
        this.tone(196, 0.16, 'sine', 0.18, t);
        this.tone(147, 0.2, 'sine', 0.14, t + 0.22);
      }
      this.alarmTimer = window.setTimeout(beat, 1150);
    };
    beat();
  }

  stopLowHealthAlarm(): void {
    this.alarmOn = false;
    if (this.alarmTimer !== null) {
      clearTimeout(this.alarmTimer);
      this.alarmTimer = null;
    }
  }

  play(name: SfxName): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t = this.ctx.currentTime;
    switch (name) {
      case 'swing':
        this.sweep(300, 120, 0.09, 'triangle', 0.25, t);
        break;
      case 'throw':
        this.sweep(500, 200, 0.12, 'triangle', 0.2, t);
        break;
      case 'shoot':
        this.sweep(700, 250, 0.08, 'square', 0.12, t);
        break;
      case 'empty':
        this.tone(160, 0.08, 'square', 0.15, t);
        break;
      case 'player-hit':
        this.tone(110, 0.18, 'sawtooth', 0.3, t);
        this.noiseBurst(0.12, 0.2, t);
        break;
      case 'enemy-hit':
        this.tone(220, 0.07, 'square', 0.18, t);
        break;
      case 'piranha-bite':
        this.sweep(900, 300, 0.05, 'square', 0.15, t);
        this.noiseBurst(0.05, 0.12, t);
        break;
      case 'croc-strike':
        this.tone(70, 0.3, 'sawtooth', 0.4, t);
        this.noiseBurst(0.25, 0.35, t);
        break;
      case 'croc-latch':
        this.sweep(200, 90, 0.3, 'sawtooth', 0.2, t);
        break;
      case 'mosquito-buzz':
        this.tone(480, 0.25, 'sawtooth', 0.06, t);
        this.tone(500, 0.25, 'sawtooth', 0.06, t + 0.02);
        break;
      case 'wood-crack':
        this.noiseBurst(0.08, 0.25, t);
        this.tone(180, 0.06, 'square', 0.2, t);
        break;
      case 'tile-destroyed':
        this.noiseBurst(0.3, 0.35, t);
        this.sweep(220, 60, 0.35, 'sawtooth', 0.25, t);
        break;
      case 'pickup':
        this.tone(660, 0.06, 'sine', 0.2, t);
        this.tone(880, 0.08, 'sine', 0.2, t + 0.06);
        break;
      case 'place':
        this.tone(300, 0.05, 'square', 0.2, t);
        this.tone(420, 0.08, 'square', 0.16, t + 0.05);
        break;
      case 'invalid':
        this.tone(140, 0.12, 'square', 0.15, t);
        break;
      case 'trader':
        this.tone(520, 0.09, 'triangle', 0.2, t);
        this.tone(650, 0.09, 'triangle', 0.2, t + 0.09);
        this.tone(780, 0.12, 'triangle', 0.2, t + 0.18);
        break;
      case 'coin':
        this.tone(990, 0.05, 'square', 0.15, t);
        this.tone(1320, 0.1, 'square', 0.12, t + 0.05);
        break;
      case 'eat':
        this.sweep(400, 250, 0.1, 'triangle', 0.2, t);
        this.sweep(380, 220, 0.1, 'triangle', 0.12, t + 0.1);
        break;
      case 'day':
        this.tone(523, 0.15, 'sine', 0.18, t);
        this.tone(659, 0.15, 'sine', 0.18, t + 0.14);
        this.tone(784, 0.25, 'sine', 0.18, t + 0.28);
        break;
      case 'night':
        this.tone(392, 0.2, 'sine', 0.18, t);
        this.tone(311, 0.2, 'sine', 0.18, t + 0.18);
        this.tone(262, 0.3, 'sine', 0.18, t + 0.36);
        break;
      case 'game-over':
        this.tone(330, 0.25, 'sawtooth', 0.2, t);
        this.tone(262, 0.25, 'sawtooth', 0.2, t + 0.25);
        this.tone(196, 0.5, 'sawtooth', 0.2, t + 0.5);
        break;
      case 'splash':
        this.noiseBurst(0.18, 0.2, t);
        break;
      case 'click':
        this.tone(700, 0.03, 'square', 0.12, t);
        break;
    }
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, at: number): void {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(gain).connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  private sweep(
    from: number,
    to: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    at: number
  ): void {
    if (!this.ctx || !this.master) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), at + dur);
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
    osc.connect(gain).connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.02);
  }

  private noiseBurst(dur: number, vol: number, at: number): void {
    if (!this.ctx || !this.master) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(gain).connect(this.master);
    src.start(at);
  }
}
