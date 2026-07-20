import Phaser from 'phaser';
import { AudioManager } from './AudioManager';

type Track = 'day' | 'night' | 'shop';

interface Fade {
  to: number;
  perSec: number;
  then?: 'stop' | 'pause';
}

/**
 * Looping music beds: a day song, a night song, and a shop song that cuts
 * in over whichever was playing (which resumes afterwards). Every
 * transition fades over ~a second — nothing starts or stops abruptly.
 * Fades are driven from the game loop (MusicManager.update), so they work
 * even while the world is frozen for trading.
 */
class MusicManagerImpl {
  private sounds: Partial<Record<Track, Phaser.Sound.BaseSound>> = {};
  private fades = new Map<Phaser.Sound.BaseSound, Fade>();
  private current: Track | null = null;
  /** The phase track paused while the shop song plays. */
  private shelved: Track | null = null;
  /** Music sits under the synthesized SFX. */
  private readonly musicVolume = 0.45;
  private readonly fadeInSec = 1.0;
  private readonly fadeOutSec = 0.6;

  /** Call once sounds are loaded (Preload). Safe to call again on restarts. */
  init(scene: Phaser.Scene): void {
    for (const track of ['day', 'night', 'shop'] as Track[]) {
      if (!this.sounds[track] && scene.cache.audio.exists(`music-${track}`)) {
        this.sounds[track] = scene.sound.add(`music-${track}`, { loop: true });
      }
    }
    AudioManager.instance.onSettingsChanged = () => this.sync();
    this.fades.clear();
  }

  /** Advances fades. Called every frame from the game scene (real dt). */
  update(dtSec: number): void {
    for (const [snd, fade] of [...this.fades]) {
      const cur = (snd as Phaser.Sound.WebAudioSound).volume;
      const step = fade.perSec * dtSec;
      const next = cur < fade.to ? Math.min(fade.to, cur + step) : Math.max(fade.to, cur - step);
      this.setVol(snd, next);
      if (Math.abs(next - fade.to) < 0.001) {
        this.fades.delete(snd);
        if (fade.then === 'stop') snd.stop();
        else if (fade.then === 'pause' && snd.isPlaying) snd.pause();
      }
    }
  }

  private targetVolume(): number {
    const am = AudioManager.instance;
    return am.muted ? 0 : am.musicVolume * this.musicVolume;
  }

  private setVol(snd: Phaser.Sound.BaseSound, v: number): void {
    (snd as Phaser.Sound.WebAudioSound).setVolume(v);
  }

  private fadeTo(snd: Phaser.Sound.BaseSound, to: number, seconds: number, then?: 'stop' | 'pause'): void {
    const cur = (snd as Phaser.Sound.WebAudioSound).volume;
    const perSec = Math.max(0.05, Math.abs(to - cur) / Math.max(0.05, seconds));
    this.fades.set(snd, { to, perSec, then });
  }

  private fadeIn(snd: Phaser.Sound.BaseSound, resume = false): void {
    if (resume && snd.isPaused) snd.resume();
    else if (!snd.isPlaying) snd.play();
    this.setVol(snd, 0); // after play(): play() re-applies config volume
    this.fadeTo(snd, this.targetVolume(), this.fadeInSec);
  }

  /** Applies the master mute/volume to whatever is currently sounding. */
  sync(): void {
    const active = this.shelved ? this.sounds.shop : this.current ? this.sounds[this.current] : undefined;
    if (active?.isPlaying && !this.fades.has(active)) this.setVol(active, this.targetVolume());
  }

  /** Crossfades the phase bed (day/night). */
  play(track: 'day' | 'night'): void {
    if (this.shelved) {
      // The shop is up: just swap which song resumes afterwards.
      this.shelved = track;
      this.current = track;
      return;
    }
    if (this.current === track && this.sounds[track]?.isPlaying) return;
    for (const [name, s] of Object.entries(this.sounds)) {
      if (name !== track && name !== 'shop' && s.isPlaying) this.fadeTo(s, 0, this.fadeOutSec, 'stop');
    }
    const snd = this.sounds[track];
    if (snd) this.fadeIn(snd);
    this.current = track;
  }

  /** The shop song fades in; the phase song fades down and holds its place. */
  enterShop(): void {
    if (this.shelved) return; // already in the shop
    this.shelved = this.current ?? 'day';
    const cur = this.current ? this.sounds[this.current] : undefined;
    if (cur?.isPlaying) this.fadeTo(cur, 0, this.fadeOutSec, 'pause');
    if (this.sounds.shop) this.fadeIn(this.sounds.shop);
  }

  /** Back to the river: shop fades out, the phase song fades back in. */
  leaveShop(): void {
    if (!this.shelved) return;
    if (this.sounds.shop?.isPlaying) this.fadeTo(this.sounds.shop, 0, this.fadeOutSec, 'stop');
    const resume = this.shelved;
    this.shelved = null;
    const snd = this.sounds[resume];
    if (snd) this.fadeIn(snd, true);
    this.current = resume;
  }

  stopAll(): void {
    this.fades.clear();
    for (const s of Object.values(this.sounds)) s.stop();
    this.current = null;
    this.shelved = null;
  }
}

export const MusicManager = new MusicManagerImpl();

// Handy for debugging from the console.
(window as unknown as { royMusic: MusicManagerImpl }).royMusic = MusicManager;
