/**
 * Body balance — a pure post-pass applied to a character's final BodyState
 * (after poses, presets and arm IK; before secondary motion).
 *
 * 1. Spine lean is limited: the total (hip + chest) saturates smoothly above
 *    a knee, and the hip share is capped so big leans bend through the chest
 *    (a curved spine) instead of hinging the whole upper body at the hip.
 * 2. Counter-movements that keep the weight over the feet:
 *    - the pelvis shifts back against the lean (legs angle, feet stay planted);
 *    - the head counter-tilts a little toward upright (eyes stay level-ish),
 *      still attached at the neck;
 *    - while a hand reaches (IK goal weight w) the reaching shoulder protracts
 *      slightly and the free arm opens a few degrees for balance.
 *
 * Dead zones keep small, authored leans (breathing, reading, walking) untouched.
 * Deterministic and stateless.
 */
import type { BodyState } from './rig';

export interface BalanceConfig {
  /** Hip → neck length (px) of this character's skeleton. */
  torso: number;
}

export const BALANCE = {
  /** Total spine lean (deg): linear up to the knee, saturating toward max. */
  spineKnee: 9,
  spineMax: 13,
  /** Hip share of the lean (deg). */
  hipKnee: 5,
  hipMax: 7.5,
  /** Leans below this (deg) get no counter-movement. */
  counterDeadZone: 3,
  /** Fraction of the upper body's centre-of-mass offset the pelvis takes back. */
  hipCounter: 0.45,
  /** Head counter-tilt per degree of lean beyond the dead zone. */
  headCounter: 0.3,
  /** Reaching shoulder protraction (px) and free-arm opening (deg) at full reach. */
  reachShoulder: 3,
  freeArmOpen: 5,
} as const;

/** Smooth saturation: identity up to `knee`, then approaches `max` asymptotically. */
export function softLimit(v: number, knee: number, max: number): number {
  const a = Math.abs(v);
  if (a <= knee) return v;
  return Math.sign(v) * (knee + (max - knee) * Math.tanh((a - knee) / (max - knee)));
}

const beyond = (v: number, dz: number) => Math.sign(v) * Math.max(0, Math.abs(v) - dz);
const RAD = Math.PI / 180;

export function applyBalance(b: BodyState, cfg: BalanceConfig, reach: Partial<Record<'L' | 'R', number>> = {}): void {
  const total = b.torsoLean + b.chestLean;
  const limited = softLimit(total, BALANCE.spineKnee, BALANCE.spineMax);
  const scaledHip = total === 0 ? b.torsoLean : b.torsoLean * (limited / total);
  const hip = softLimit(scaledHip, BALANCE.hipKnee, BALANCE.hipMax);
  b.torsoLean = hip;
  b.chestLean = limited - hip;

  // Upper-body centre of mass: ~55% up the torso for the hip lean, the top ~30% for the chest bend.
  const comOffset = cfg.torso * (0.55 * Math.sin(beyond(hip, BALANCE.counterDeadZone) * RAD) + 0.3 * Math.sin(beyond(b.chestLean, BALANCE.counterDeadZone) * RAD));
  b.hipShift -= BALANCE.hipCounter * comOffset;
  b.headTilt -= BALANCE.headCounter * beyond(limited, BALANCE.counterDeadZone);

  const wl = Math.min(1, Math.max(0, reach.L ?? 0));
  const wr = Math.min(1, Math.max(0, reach.R ?? 0));
  if (wl > 0 || wr > 0) {
    b.shoulderL += BALANCE.reachShoulder * wl;
    b.shoulderR += BALANCE.reachShoulder * wr;
    // Only a free arm counterbalances (not one that is reaching too).
    b.armRAbduct += BALANCE.freeArmOpen * wl * (1 - wr);
    b.armLAbduct += BALANCE.freeArmOpen * wr * (1 - wl);
  }
}
