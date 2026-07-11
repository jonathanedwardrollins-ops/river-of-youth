import { describe, expect, it } from 'vitest';
import { DayNightSystem } from '../src/world/DayNightSystem';
import { DayNightConfig } from '../src/config/BalanceConfig';

describe('DayNightSystem', () => {
  it('starts on day 1, daytime', () => {
    const dn = new DayNightSystem();
    expect(dn.day).toBe(1);
    expect(dn.phase).toBe('day');
  });

  it('flips to night after the day duration', () => {
    const dn = new DayNightSystem();
    const events: string[] = [];
    dn.onPhaseChanged = (phase, day) => events.push(`${phase}-${day}`);
    dn.update(DayNightConfig.daySeconds + 0.01);
    expect(dn.phase).toBe('night');
    expect(dn.day).toBe(1);
    expect(events).toEqual(['night-1']);
  });

  it('increments the day when night ends', () => {
    const dn = new DayNightSystem();
    dn.update(DayNightConfig.daySeconds);
    dn.update(DayNightConfig.nightSeconds);
    expect(dn.phase).toBe('day');
    expect(dn.day).toBe(2);
  });

  it('handles multiple rollovers in one large step', () => {
    const dn = new DayNightSystem();
    dn.update((DayNightConfig.daySeconds + DayNightConfig.nightSeconds) * 3);
    expect(dn.day).toBe(4);
    expect(dn.phase).toBe('day');
  });

  it('reports progress and remaining time', () => {
    const dn = new DayNightSystem();
    dn.update(DayNightConfig.daySeconds / 2);
    expect(dn.progress).toBeCloseTo(0.5);
    expect(dn.remaining).toBeCloseTo(DayNightConfig.daySeconds / 2);
  });

  it('darkness ramps through dusk and dawn and is full at night', () => {
    const dn = new DayNightSystem();
    const t = DayNightConfig.transitionSeconds;
    dn.elapsed = t; // just past dawn ramp
    expect(dn.darkness).toBe(0);
    dn.elapsed = DayNightConfig.daySeconds - t / 2; // mid-dusk
    expect(dn.darkness).toBeCloseTo(0.5);
    dn.phase = 'night';
    dn.elapsed = 10;
    expect(dn.darkness).toBe(1);
    // dawn: fresh day just after night
    dn.phase = 'day';
    dn.elapsed = t / 4;
    expect(dn.darkness).toBeCloseTo(0.75);
  });
});
