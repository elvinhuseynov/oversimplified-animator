import type { Easing } from '@/types/project';

/** Back-easing overshoot amount (Penner's default is 1.70158; we use a gentler value). */
const BACK = 1.4;

/**
 * Pure easing functions mapping t∈[0,1] → progress. `back*` variants overshoot,
 * which gives cartoon follow-through; `hold` stays at 0 until the next key.
 */
export const easings: Record<Easing, (t: number) => number> = {
  linear: (t) => t,
  easeIn: (t) => t * t * t,
  easeOut: (t) => 1 - Math.pow(1 - t, 3),
  easeInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  backOut: (t) => 1 + (BACK + 1) * Math.pow(t - 1, 3) + BACK * Math.pow(t - 1, 2),
  backInOut: (t) => {
    const c = BACK * 1.525;
    return t < 0.5
      ? (Math.pow(2 * t, 2) * ((c + 1) * 2 * t - c)) / 2
      : (Math.pow(2 * t - 2, 2) * ((c + 1) * (t * 2 - 2) + c) + 2) / 2;
  },
  hold: () => 0,
};

export const ease = (easing: Easing, t: number): number => easings[easing](clamp01(t));

export const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Normalised progress of `frame` within [start, start+duration], clamped to [0,1]. */
export const progress = (frame: number, start: number, duration: number): number =>
  duration <= 0 ? (frame >= start ? 1 : 0) : clamp01((frame - start) / duration);

/** Smooth 0→1 step between edges (Hermite). */
export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
