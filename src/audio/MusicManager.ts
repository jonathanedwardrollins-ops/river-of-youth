import Phaser from 'phaser';
import { AudioManager } from './AudioManager';

type Track = 'day' | 'night' | 'shop';

/**
 * Looping music beds: a day song, a night song, and a shop song that cuts
 * in over whichever was playing (which resumes, mid-phrase, afterwards).
 * Obeys the AudioManager's mute/volume settings.
 */
class MusicManagerImpl {
  private sounds: Partial<Record<Track, Phaser.Sound.BaseSound>> = {};
  private soundManager?: Phaser.Sound.BaseSoundManager;
  private current: Track | null = null;
  /** The phase track paused while the shop song plays. */
  private shelved: Track | null = null;
  /** Music sits under the synthesized SFX. */
  private readonly musicVolume = 0.45;

  /** Call once sounds are loaded (Preload). Safe to call again on restarts. */
  init(scene: Phaser.Scene): void {
    this.soundManager = scene.sound;
    for (const track of ['day', 'night', 'shop'] as Track[]) {
      if (!this.sounds[track] && scene.cache.audio.exists(`music-${track}`)) {
        this.sounds[track] = scene.sound.add(`music-${track}`, { loop: true });
      }
    }
    AudioManager.instance.onSettingsChanged = () => this.sync();
    this.sync();
  }

  /** Applies the master mute/volume to the music bed. */
  sync(): void {
    if (!this.soundManager) return;
    const am = AudioManager.instance;
    for (const s of Object.values(this.sounds)) {
      (s as Phaser.Sound.WebAudioSound).setVolume(am.muted ? 0 : am.volume * this.musicVolume);
    }
  }

  /** Switches the phase bed (day/night). Restarts the track from the top. */
  play(track: 'day' | 'night'): void {
    if (this.shelved) this.shelved = track; // shop is up; swap what resumes
    if (this.current === track && !this.shelved) return;
    for (const [name, s] of Object.entries(this.sounds)) {
      if (name !== track && name !== 'shop') s.stop();
    }
    if (!this.shelved) {
      this.sounds[track]?.play();
      this.current = track;
    } else {
      this.current = track; // will start when the shop closes
    }
    this.sync();
  }

  /** The shop takes the stage; the phase song holds its place. */
  enterShop(): void {
    if (this.shelved) return; // already in the shop
    if (this.current && this.sounds[this.current]?.isPlaying) {
      this.sounds[this.current]!.pause();
      this.shelved = this.current;
    } else {
      this.shelved = this.current ?? 'day';
    }
    this.sounds.shop?.play();
    this.sync();
  }

  /** Back to the river: shop song out, phase song resumes where it was. */
  leaveShop(): void {
    if (!this.shelved) return;
    this.sounds.shop?.stop();
    const resume = this.shelved;
    this.shelved = null;
    const snd = this.sounds[resume];
    if (snd) {
      if (snd.isPaused) snd.resume();
      else snd.play();
    }
    this.current = resume;
    this.sync();
  }

  stopAll(): void {
    for (const s of Object.values(this.sounds)) s.stop();
    this.current = null;
    this.shelved = null;
  }
}

export const MusicManager = new MusicManagerImpl();

// Handy for debugging from the console.
(window as unknown as { royMusic: MusicManagerImpl }).royMusic = MusicManager;
