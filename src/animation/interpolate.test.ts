import { describe, expect, it } from 'vitest';
import type { Easing, Keyframe } from '@/types/project';
import { EASINGS } from '@/types/constants';
import { ease, easings } from './easing';
import { sampleTrack } from './interpolate';

const k = (frame: number, value: number, easing: Easing = 'linear'): Keyframe => ({ id: `k${frame}`, frame, value, easing });

describe('easing', () => {
  it.each(EASINGS.filter((e) => e !== 'hold'))('%s starts at 0 and ends at 1', (e) => {
    expect(easings[e](0)).toBeCloseTo(0, 6);
    expect(easings[e](1)).toBeCloseTo(1, 6);
  });
  it.each(['linear', 'easeIn', 'easeOut', 'easeInOut'] as const)('%s is monotonic', (e) => {
    let prev = -Infinity;
    for (let i = 0; i <= 100; i++) {
      const v = easings[e](i / 100);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-12);
      prev = v;
    }
  });
  it('backOut overshoots past 1', () => {
    const max = Math.max(...Array.from({ length: 101 }, (_, i) => easings.backOut(i / 100)));
    expect(max).toBeGreaterThan(1.02);
  });
  it('clamps t outside [0,1]', () => {
    expect(ease('easeInOut', -1)).toBe(0);
    expect(ease('easeInOut', 2)).toBe(1);
  });
});

describe('sampleTrack', () => {
  it('returns fallback for an empty track', () => {
    expect(sampleTrack([], 10, 42)).toBe(42);
    expect(sampleTrack(undefined, 10, 7)).toBe(7);
  });
  it('clamps before the first and after the last key', () => {
    const t = [k(10, 100), k(20, 200)];
    expect(sampleTrack(t, 0, 0)).toBe(100);
    expect(sampleTrack(t, 999, 0)).toBe(200);
  });
  it('interpolates linearly between keys', () => {
    const t = [k(0, 0), k(10, 100)];
    expect(sampleTrack(t, 5, 0)).toBe(50);
    expect(sampleTrack(t, 2.5, 0)).toBe(25);
  });
  it("uses the outgoing key's easing", () => {
    const t = [k(0, 0, 'easeIn'), k(10, 100, 'linear'), k(20, 0)];
    expect(sampleTrack(t, 5, 0)).toBeCloseTo(12.5, 6); // cubic ease-in at 0.5
    expect(sampleTrack(t, 15, 0)).toBe(50); // linear second segment
  });
  it('hold keeps the value until the next key', () => {
    const t = [k(0, 1, 'hold'), k(10, 0)];
    expect(sampleTrack(t, 9.99, 0)).toBe(1);
    expect(sampleTrack(t, 10, 0)).toBe(0);
  });
  it('works with unsorted keys and many segments', () => {
    const t = [k(30, 3), k(0, 0), k(20, 2), k(10, 1)];
    expect(sampleTrack(t, 25, 0)).toBe(2.5);
    expect(sampleTrack(t, 5, 0)).toBe(0.5);
  });
  it('hits key values exactly on key frames', () => {
    const t = [k(0, 10, 'easeInOut'), k(7, -3, 'backOut'), k(19, 55)];
    expect(sampleTrack(t, 7, 0)).toBe(-3);
    expect(sampleTrack(t, 19, 0)).toBe(55);
  });
});
