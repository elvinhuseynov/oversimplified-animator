import type { Easing } from '@/types/project';
import { sampleTrack } from '../interpolate';

/** [frame, value, easing-to-next] */
export type CurvePoint = readonly [number, number, Easing?];

/**
 * Inline keyframe curve used to author presets compactly.
 * Reuses the exact same sampler as user keyframes.
 */
export function curve(frame: number, points: readonly CurvePoint[]): number {
  return sampleTrack(
    points.map(([f, v, e], i) => ({ id: String(i), frame: f, value: v, easing: e ?? 'easeInOut' })),
    frame,
    0,
  );
}

export const num = (v: number | boolean | undefined, fallback: number): number =>
  typeof v === 'number' ? v : fallback;
export const bool = (v: number | boolean | undefined, fallback: boolean): boolean =>
  typeof v === 'boolean' ? v : fallback;
