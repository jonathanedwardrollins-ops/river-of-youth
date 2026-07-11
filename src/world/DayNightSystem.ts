/**
 * Pure day/night state machine. The scene reads lighting/track values from it
 * and forwards events. No Phaser imports — unit-testable.
 */
import { DayNightConfig } from '../config/BalanceConfig';

export type Phase = 'day' | 'night';

export class DayNightSystem {
  day = 1;
  phase: Phase = 'day';
  /** Seconds elapsed in the current phase. */
  elapsed = 0;
  onPhaseChanged?: (phase: Phase, day: number) => void;

  get phaseLength(): number {
    return this.phase === 'day' ? DayNightConfig.daySeconds : DayNightConfig.nightSeconds;
  }

  get remaining(): number {
    return Math.max(0, this.phaseLength - this.elapsed);
  }

  /** 0..1 progress through the current phase. */
  get progress(): number {
    return Math.min(1, this.elapsed / this.phaseLength);
  }

  update(dtSeconds: number): void {
    this.elapsed += dtSeconds;
    while (this.elapsed >= this.phaseLength) {
      this.elapsed -= this.phaseLength;
      if (this.phase === 'day') {
        this.phase = 'night';
      } else {
        this.phase = 'day';
        this.day += 1;
      }
      this.onPhaseChanged?.(this.phase, this.day);
    }
  }

  /**
   * Darkness factor 0 (full day) .. 1 (deep night), blended smoothly across
   * dusk and dawn windows so lighting never snaps.
   */
  get darkness(): number {
    const t = DayNightConfig.transitionSeconds;
    if (this.phase === 'day') {
      // Dusk ramp at the end of the day.
      const untilNight = this.phaseLength - this.elapsed;
      if (untilNight < t) return 1 - untilNight / t;
      // Dawn ramp at the start of the day.
      if (this.elapsed < t) return 1 - this.elapsed / t;
      return 0;
    }
    return 1;
  }
}
