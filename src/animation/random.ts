/**
 * Deterministic pseudo-random helpers. Never use Math.random() in animation
 * code: every value must be reproducible from (seed, frame) so scrubbing and
 * rendering give identical output.
 */

/** 32-bit string hash (FNV-1a). */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic value in [0,1) for an integer/string seed. */
export function rand(seed: number | string): number {
  let x = typeof seed === 'string' ? hashString(seed) : Math.floor(seed * 2654435761) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** Smooth 1-D value noise in [-1,1], continuous in `t`. */
export function noise1(seed: number, t: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const a = rand(seed * 1013 + i) * 2 - 1;
  const b = rand(seed * 1013 + i + 1) * 2 - 1;
  const u = f * f * (3 - 2 * f);
  return a + (b - a) * u;
}
