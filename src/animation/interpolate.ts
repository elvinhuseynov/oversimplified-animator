import type { Keyframe } from '@/types/project';
import { ease, lerp } from './easing';

/**
 * Sample a keyframe track at `frame`.
 *
 * - Before the first key → first value; after the last → last value.
 * - Between keys A and B the *outgoing* easing of A shapes the curve
 *   (`hold` keeps A's value until B).
 * - Fractional frames are supported (used by sub-frame previews and tests).
 *
 * Keys are assumed sorted by frame (enforced by the store); if not sorted the
 * function still works because it sorts a copy only when needed.
 */
export function sampleTrack(keys: readonly Keyframe[] | undefined, frame: number, fallback: number): number {
  if (!keys || keys.length === 0) return fallback;
  const sorted = isSorted(keys) ? keys : [...keys].sort((a, b) => a.frame - b.frame);
  const first = sorted[0]!;
  if (frame <= first.frame) return first.value;
  const last = sorted[sorted.length - 1]!;
  if (frame >= last.frame) return last.value;
  // Binary search for the segment containing `frame`.
  let lo = 0;
  let hi = sorted.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid]!.frame <= frame) lo = mid;
    else hi = mid;
  }
  const a = sorted[lo]!;
  const b = sorted[hi]!;
  const t = (frame - a.frame) / (b.frame - a.frame);
  return lerp(a.value, b.value, ease(a.easing, t));
}

function isSorted(keys: readonly Keyframe[]): boolean {
  for (let i = 1; i < keys.length; i++) if (keys[i]!.frame < keys[i - 1]!.frame) return false;
  return true;
}

/**
 * Find the last item with `frame <= f` in a list of frame-stamped items.
 * Returns the index or -1.
 */
export function lastAtOrBefore<T extends { frame: number }>(items: readonly T[], f: number): number {
  let idx = -1;
  for (let i = 0; i < items.length; i++) {
    if (items[i]!.frame <= f) {
      if (idx === -1 || items[i]!.frame >= items[idx]!.frame) idx = i;
    }
  }
  return idx;
}
