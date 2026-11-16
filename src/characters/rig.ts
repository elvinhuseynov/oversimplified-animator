/**
 * Generic humanoid cut-out rig state.
 *
 * A character drawing is a pure function of `RigState`. The animation system
 * produces a RigState per frame by blending poses, expressions and preset
 * deltas. Numeric fields interpolate; discrete fields ("drawing swaps" such as
 * hand shapes or whether an arm is in front of the torso) switch at the
 * midpoint of a transition — the standard cut-out animation technique.
 *
 * Angle conventions (degrees):
 * - arm*Abduct: 0 = hanging straight down, positive = swung outward from the body.
 * - arm*Elbow:  positive = forearm bends inward (toward the body centre / up).
 * - headTilt / torsoLean / rootRotation: SVG rotation (positive = clockwise).
 */

/** Interchangeable hand drawings. `hold` is the legacy name of `holdPaper` (v1 rig). */
export type HandShape = 'relaxed' | 'open' | 'fist' | 'point' | 'grip' | 'holdPaper' | 'hold';
export type HeldItem = 'none' | 'report';
export type MouthShape =
  | 'flat'
  | 'smile'
  | 'grin'
  | 'smirk'
  | 'frown'
  | 'open'
  | 'o'
  | 'grimace'
  | 'wavy'
  | 'pout';

export interface BodyState {
  rootScaleX: number;
  rootScaleY: number;
  rootX: number;
  rootY: number;
  rootRotation: number;
  torsoLean: number;
  torsoScaleX: number;
  torsoScaleY: number;
  headTilt: number;
  headX: number;
  headY: number;
  hatLift: number;
  hatTilt: number;
  hatX: number;
  armLAbduct: number;
  armLElbow: number;
  armLWrist: number;
  armRAbduct: number;
  armRElbow: number;
  armRWrist: number;
  /**
   * Forearm foreshortening (arm pointing toward/away from camera), 1 = rest
   * length. Field Sketch rigs never lengthen a bone: values > 1 render at rest
   * length (see kit.forearmLength). The legacy v1 rig keeps its cartoon stretch.
   */
  armLReach: number;
  armRReach: number;
  legSpread: number;
  /** Shoulder raise in px (tension / shrug); positive = up. */
  shoulderL: number;
  shoulderR: number;
  /** Second spine bend at the chest (deg), on top of torsoLean at the hip. */
  chestLean: number;
  /** Chin down (+) / up (−), −1..1. */
  headPitch: number;
  /** Cut-out 3/4 cheat: face turns toward screen-right (+) / left (−), −1..1. */
  headTurn: number;
  bodyTurn: number;
  /** Secondary motion (computed by the evaluator from lagged samples). */
  hemSway: number;
  capLag: number;
  /** Per-leg swing about the hip (deg) — used by walking. */
  legLSwing: number;
  legRSwing: number;
  /**
   * Pelvis shift (px) over planted feet — computed by the balance pass as a
   * counter-movement to spine lean (the legs angle, the feet stay put).
   */
  hipShift: number;
  handL: HandShape;
  handR: HandShape;
  armLFront: boolean;
  armRFront: boolean;
  held: HeldItem;
}

export const BODY_NUMERIC_KEYS = [
  'rootScaleX',
  'rootScaleY',
  'rootX',
  'rootY',
  'rootRotation',
  'torsoLean',
  'torsoScaleX',
  'torsoScaleY',
  'headTilt',
  'headX',
  'headY',
  'hatLift',
  'hatTilt',
  'hatX',
  'armLAbduct',
  'armLElbow',
  'armLWrist',
  'armRAbduct',
  'armRElbow',
  'armRWrist',
  'armLReach',
  'armRReach',
  'legSpread',
  'shoulderL',
  'shoulderR',
  'chestLean',
  'headPitch',
  'headTurn',
  'bodyTurn',
  'hemSway',
  'capLag',
  'hipShift',
  'legLSwing',
  'legRSwing',
] as const satisfies readonly (keyof BodyState)[];
export type BodyNumericKey = (typeof BODY_NUMERIC_KEYS)[number];

export const BODY_DISCRETE_KEYS = ['handL', 'handR', 'armLFront', 'armRFront', 'held'] as const satisfies readonly (keyof BodyState)[];
export type BodyDiscreteKey = (typeof BODY_DISCRETE_KEYS)[number];

export interface FaceParams {
  browLY: number;
  browLAngle: number;
  browRY: number;
  browRAngle: number;
  /** 1 = relaxed open, 0 = closed, >1 = wide (eye white grows). */
  eyeOpenL: number;
  eyeOpenR: number;
  /** Upper-lid slant; positive lowers the inner corner (angry), negative raises it (sad). */
  lidTilt: number;
  /** Lower lid / cheek push, 0..0.6. */
  lowerLid: number;
  pupilScale: number;
  /** Gaze direction, -1..1 each. */
  lookX: number;
  lookY: number;
  mouth: MouthShape;
  mouthWidth: number;
  /** Additive jaw-open amount used by talking (0..1). */
  mouthOpen: number;
  /** -1 droop … +1 lift/bristle. */
  mustache: number;
  blush: number;
  sweat: number;
  /** 0 = eyes as per expression, 1 = fully closed (blink). */
  blink: number;
}

export const FACE_NUMERIC_KEYS = [
  'browLY',
  'browLAngle',
  'browRY',
  'browRAngle',
  'eyeOpenL',
  'eyeOpenR',
  'lidTilt',
  'lowerLid',
  'pupilScale',
  'lookX',
  'lookY',
  'mouthWidth',
  'mouthOpen',
  'mustache',
  'blush',
  'sweat',
  'blink',
] as const satisfies readonly (keyof FaceParams)[];
export type FaceNumericKey = (typeof FACE_NUMERIC_KEYS)[number];

export interface RigState {
  body: BodyState;
  face: FaceParams;
}

export type BodyDelta = Partial<Record<BodyNumericKey, number>>;
export type FaceDelta = Partial<Record<FaceNumericKey, number>>;

export const DEFAULT_BODY: BodyState = {
  rootScaleX: 1,
  rootScaleY: 1,
  rootX: 0,
  rootY: 0,
  rootRotation: 0,
  torsoLean: 0,
  torsoScaleX: 1,
  torsoScaleY: 1,
  headTilt: 0,
  headX: 0,
  headY: 0,
  hatLift: 0,
  hatTilt: 0,
  hatX: 0,
  armLAbduct: 8,
  armLElbow: 10,
  armLWrist: 0,
  armRAbduct: 8,
  armRElbow: 10,
  armRWrist: 0,
  armLReach: 1,
  armRReach: 1,
  legSpread: 0,
  shoulderL: 0,
  shoulderR: 0,
  chestLean: 0,
  headPitch: 0,
  headTurn: 0,
  bodyTurn: 0,
  hemSway: 0,
  capLag: 0,
  legLSwing: 0,
  legRSwing: 0,
  hipShift: 0,
  handL: 'open',
  handR: 'open',
  armLFront: true,
  armRFront: true,
  held: 'none',
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Blend two body states. `t` is the eased blend amount; `swapT` (defaults to
 * `t`) is the linear transition progress used to time discrete drawing swaps,
 * so overshoot easings don't make swaps happen early.
 */
/** Forearm foreshortening: visible length = rest × forearmScale(reach) — never above 1. */
export const FOREARM_SLOPE = 0.55;
export const MIN_FOREARM_SCALE = 0.1;
export function forearmScale(reach: number): number {
  return Math.max(MIN_FOREARM_SCALE, Math.min(1, 1 + (reach - 1) * FOREARM_SLOPE));
}
/** Inverse of forearmScale (for scales within [MIN_FOREARM_SCALE, 1]). */
export const reachForScale = (scale: number): number => 1 + (scale - 1) / FOREARM_SLOPE;

export function blendBody(a: BodyState, b: BodyState, t: number, swapT: number = t): BodyState {
  const out = { ...a };
  for (const k of BODY_NUMERIC_KEYS) out[k] = lerp(a[k], b[k], t);
  // An arm changing sides of the torso swings outward around it instead of
  // popping through: peak extra abduction at the swap moment.
  const arc = Math.sin(Math.PI * Math.min(1, Math.max(0, swapT)));
  if (a.armLFront !== b.armLFront) out.armLAbduct += 18 * arc;
  if (a.armRFront !== b.armRFront) out.armRAbduct += 18 * arc;
  if (swapT >= 0.5) {
    out.handL = b.handL;
    out.handR = b.handR;
    out.armLFront = b.armLFront;
    out.armRFront = b.armRFront;
    out.held = b.held;
  }
  return out;
}

export function blendFace(a: FaceParams, b: FaceParams, t: number, swapT: number = t): FaceParams {
  const out = { ...a };
  for (const k of FACE_NUMERIC_KEYS) out[k] = lerp(a[k], b[k], t);
  if (swapT >= 0.5) out.mouth = b.mouth;
  return out;
}

const BROW_KEYS = ['browLY', 'browLAngle', 'browRY', 'browRAngle'] as const;
const EYE_KEYS = ['eyeOpenL', 'eyeOpenR', 'lidTilt', 'lowerLid', 'pupilScale', 'lookX', 'lookY'] as const;
const MOUTH_KEYS = ['mouthWidth', 'mouthOpen', 'mustache'] as const;
const OTHER_KEYS = ['blush', 'sweat', 'blink'] as const;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * Expression transition with overlapping action: brows lead, eyes follow,
 * the mouth lands last. `raw` is linear progress 0..1; `ease` shapes each
 * feature's own sub-range. Longer transitions get a soft blink that hides the
 * eye change (`blinkPulse` > 0).
 */
export function blendFaceStaggered(a: FaceParams, b: FaceParams, raw: number, ease: (t: number) => number, blinkPulse = 0): FaceParams {
  const out = { ...a };
  const tb = ease(clamp01(raw / 0.6));
  const te = ease(clamp01((raw - 0.15) / 0.6));
  const tm = ease(clamp01((raw - 0.35) / 0.65));
  const to = ease(clamp01(raw));
  for (const k of BROW_KEYS) out[k] = lerp(a[k], b[k], tb);
  for (const k of EYE_KEYS) out[k] = lerp(a[k], b[k], te);
  for (const k of MOUTH_KEYS) out[k] = lerp(a[k], b[k], tm);
  for (const k of OTHER_KEYS) out[k] = lerp(a[k], b[k], to);
  if (clamp01((raw - 0.35) / 0.65) >= 0.5) out.mouth = b.mouth;
  if (blinkPulse > 0) {
    const d = Math.abs(raw - 0.3) / 0.16;
    if (d < 1) out.blink = Math.max(out.blink, blinkPulse * (1 - d * d));
  }
  return out;
}

export function addBodyDelta(body: BodyState, delta: BodyDelta, weight: number): void {
  for (const k in delta) {
    const key = k as BodyNumericKey;
    body[key] += (delta[key] ?? 0) * weight;
  }
}

export function addFaceDelta(face: FaceParams, delta: FaceDelta, weight: number): void {
  for (const k in delta) {
    const key = k as FaceNumericKey;
    face[key] += (delta[key] ?? 0) * weight;
  }
}

/**
 * Mirror a body pose left↔right (swap arm/hand/leg sides, negate leans,
 * tilts and turns). Lets one authored pose serve both directions.
 */
export function mirrorBody(b: BodyState): BodyState {
  return {
    ...b,
    rootX: -b.rootX,
    rootRotation: -b.rootRotation,
    torsoLean: -b.torsoLean,
    chestLean: -b.chestLean,
    headTilt: -b.headTilt,
    headX: -b.headX,
    headTurn: -b.headTurn,
    bodyTurn: -b.bodyTurn,
    hatTilt: -b.hatTilt,
    hatX: -b.hatX,
    hemSway: -b.hemSway,
    capLag: -b.capLag,
    hipShift: -b.hipShift,
    armLAbduct: b.armRAbduct,
    armRAbduct: b.armLAbduct,
    armLElbow: b.armRElbow,
    armRElbow: b.armLElbow,
    armLWrist: b.armRWrist,
    armRWrist: b.armLWrist,
    armLReach: b.armRReach,
    armRReach: b.armLReach,
    shoulderL: b.shoulderR,
    shoulderR: b.shoulderL,
    legLSwing: -b.legRSwing,
    legRSwing: -b.legLSwing,
    handL: b.handR,
    handR: b.handL,
    armLFront: b.armRFront,
    armRFront: b.armLFront,
  };
}
