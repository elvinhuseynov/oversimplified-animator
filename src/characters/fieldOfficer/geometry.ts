/**
 * Field Sketch characters — joints, poses and pure geometry, driven by a
 * FieldSketchSpec (see spec.ts). Shared by the drawing (FieldOfficerRig.tsx)
 * and the evaluator (hand anchors, arm IK), so props always land exactly in
 * the hands of whichever character holds them.
 *
 * Origin: centre between the feet.
 */
import type { AnchorId, PoseId } from '@/types/project';
import { apply, compose, multiply, rotate, translate, type Mat } from '@/utils/matrix';
import { bodyPoint, clampFold, fkArm, forearmLength, MAX_ELBOW_FOLD, type ArmGeom, type Vec } from '../concepts/kit';
import { DEFAULT_BODY, reachForScale, type BodyState, type RigState } from '../rig';
import { GENERAL_SPEC, MESSENGER_SPEC, type FieldSketchSpec } from './spec';

/** The General's skeleton (kept for existing imports). */
export const FO = {
  hip: GENERAL_SPEC.hip,
  neck: GENERAL_SPEC.neck,
  shoulderL: { x: -GENERAL_SPEC.shoulderX, y: GENERAL_SPEC.shoulderY },
  shoulderR: { x: GENERAL_SPEC.shoulderX, y: GENERAL_SPEC.shoulderY },
  upperArm: GENERAL_SPEC.upperArm,
  foreArm: GENERAL_SPEC.foreArm,
  faceOffset: GENERAL_SPEC.faceOffset,
} as const;

export const FIELD_OFFICER_BOUNDS = { x: -130, y: -720, width: 260, height: 730 };
export const MESSENGER_BOUNDS = { x: -110, y: -730, width: 220, height: 740 };
export const MESSENGER_HEAD_VIEW = '-70 -730 140 168';
/** Framing for expression thumbnails (viewBox). */
export const FIELD_OFFICER_HEAD_VIEW = '-76 -712 152 182';

const pose = (p: Partial<BodyState>): BodyState => ({
  ...DEFAULT_BODY,
  armLAbduct: 6,
  armRAbduct: 6,
  armLElbow: 10,
  armRElbow: 10,
  handL: 'relaxed',
  handR: 'relaxed',
  ...p,
});

export const FIELD_OFFICER_POSES: Record<PoseId, BodyState> = {
  neutral: pose({}),
  confident: pose({
    // Chest out, chin up, shoulders back and down, hands clasped behind.
    torsoScaleX: 1.03,
    headY: -4,
    headPitch: -0.15,
    shoulderL: -2,
    shoulderR: -2,
    armLAbduct: 22, armLElbow: 60, armRAbduct: 22, armRElbow: 60,
    handL: 'fist', handR: 'fist', armLFront: false, armRFront: false,
  }),
  crossedArms: pose({
    torsoScaleX: 1.02,
    headY: -3,
    headPitch: -0.12,
    shoulderL: 3,
    shoulderR: 3,
    armLAbduct: 10, armLElbow: 100, armLReach: 1.1,
    armRAbduct: 14, armRElbow: 110, armRReach: 1.1,
    handL: 'fist', handR: 'fist',
  }),
  holdReport: pose({
    // Paper at chest height, held at its lower corners; head bowed to it.
    headY: 6,
    headPitch: 0.45,
    shoulderL: 3,
    shoulderR: 3,
    // Elbows out, forearms level: hands land on the sheet's edges (≈ ±36 px).
    armLAbduct: 34, armLElbow: 120, armLReach: 0.55,
    armRAbduct: 34, armRElbow: 120, armRReach: 0.55,
    handL: 'holdPaper', handR: 'holdPaper',
  }),
  handsOnHips: pose({
    torsoScaleX: 1.03,
    armLAbduct: 38, armLElbow: 70, armRAbduct: 38, armRElbow: 70,
    handL: 'fist', handR: 'fist',
  }),
  point: pose({ armRAbduct: 84, armRElbow: 4, handR: 'point', torsoLean: 2, bodyTurn: 0.2, headTurn: 0.25 }),
  offer: pose({
    // Holding something out toward someone at a comfortable distance: elbow
    // kept bent (≈88% extension, never a locked arm), body upright.
    torsoLean: -1,
    chestLean: 1,
    headTurn: 0.25,
    bodyTurn: 0.15,
    shoulderR: 3,
    // Upper arm down and out, forearm forward: the elbow hangs low (no raised wing).
    armRAbduct: 26, armRElbow: -76, armRWrist: 8, handR: 'grip',
    armLAbduct: 10, armLElbow: 20,
  }),
  attention: pose({
    headPitch: -0.12,
    headY: -3,
    shoulderL: 4,
    shoulderR: 4,
    armLAbduct: 3, armLElbow: 4, armRAbduct: 3, armRElbow: 4,
    handL: 'fist', handR: 'fist',
  }),
  clutch: pose({
    shoulderL: 5,
    shoulderR: 5,
    headPitch: 0.08,
    armLAbduct: 26, armLElbow: 135, armLReach: 0.6,
    armRAbduct: 26, armRElbow: 135, armRReach: 0.6,
    handL: 'holdPaper', handR: 'holdPaper',
  }),
  capDown: pose({
    // "I saw nothing": cap tugged down over the eyes, chin dropped, hands clasped behind.
    hatLift: -44,
    headPitch: 0.3,
    headY: 5,
    shoulderL: 4,
    shoulderR: 2,
    armLAbduct: 22, armLElbow: 60, armRAbduct: 22, armRElbow: 60,
    handL: 'fist', handR: 'fist', armLFront: false, armRFront: false,
  }),
  receive: pose({
    // One-handed take: the arm comes forward (IK puts the hand on the prop),
    // weight stays over the feet — a small chest incline, no hip hinge; the
    // free arm hangs slightly open as a counterweight.
    torsoLean: 1,
    chestLean: 4,
    bodyTurn: 0.2,
    headTurn: 0.2,
    headPitch: 0.18,
    headTilt: 1,
    shoulderR: 2,
    // Hand raised ready, close in (≈55 % extension): the IK reach then extends
    // it out to the prop's near edge — it never overshoots past the grip.
    armRAbduct: 14, armRElbow: -110, handR: 'open',
    armLAbduct: 12, armLElbow: 20,
  }),
  holdLow: pose({
    // One hand holds a sheet low in front of the belt (visible above a table),
    // forearm across the body; the other arm relaxed at the side.
    headPitch: 0.1,
    armRAbduct: 18, armRElbow: 76, handR: 'grip',
    armLAbduct: 7, armLElbow: 12,
  }),
  reach: pose({
    // Lean into the table: hip lean + extra chest bend, reaching shoulder drops.
    torsoLean: 11,
    chestLean: 5,
    bodyTurn: 0.25,
    headTilt: 4,
    headY: 4,
    headPitch: 0.3,
    shoulderR: -4,
    armRAbduct: 22, armRElbow: 18, handR: 'open',
    armLAbduct: 14, armLElbow: 16,
  }),
};

/** Chest pivot for the second spine bend. */
export const CHEST_PIVOT = { x: 0, y: GENERAL_SPEC.chestPivotY };

export interface FieldOfficerGeometry {
  hip: Vec;
  neck: Vec;
  chestPivot: Vec;
  armL: ArmGeom;
  armR: ArmGeom;
  /** Hip-lean group → character local. */
  upper: Mat;
  /** Chest group (arms, head) → character local. */
  chest: Mat;
  /** Chest group → hip-lean group. */
  chestLocal: Mat;
}

export function fieldOfficerGeometry(b: BodyState, spec: FieldSketchSpec = GENERAL_SPEC): FieldOfficerGeometry {
  const H = spec.hip;
  const hip = bodyPoint(b, H, H);
  const turn = b.bodyTurn;
  const shL = bodyPoint(b, H, { x: -spec.shoulderX + turn * 8, y: spec.shoulderY });
  const shR = bodyPoint(b, H, { x: spec.shoulderX + turn * 8, y: spec.shoulderY });
  shL.y -= b.shoulderL;
  shR.y -= b.shoulderR;
  const armL = fkArm('L', b, shL, spec.upperArm, spec.foreArm);
  const armR = fkArm('R', b, shR, spec.upperArm, spec.foreArm);
  const neck = bodyPoint(b, H, { x: spec.neck.x + turn * 6, y: spec.neck.y });
  // A shrug lifts the collar a little but mostly sinks the head into the shoulders.
  neck.y -= (b.shoulderL + b.shoulderR) * 0.15;
  const chestPivot = bodyPoint(b, H, { x: 0, y: spec.chestPivotY });
  const upper = compose(
    translate(b.rootX, b.rootY),
    rotate(b.rootRotation),
    // Balance counter-shift: the pelvis moves over planted feet (legs angle in the drawing).
    translate(b.hipShift, 0),
    translate(hip.x, hip.y),
    rotate(b.torsoLean),
    translate(-hip.x, -hip.y),
  );
  const chestLocal = compose(translate(chestPivot.x, chestPivot.y), rotate(b.chestLean), translate(-chestPivot.x, -chestPivot.y));
  return { hip, neck, chestPivot, armL, armR, upper, chest: multiply(upper, chestLocal), chestLocal };
}

/**
 * Angle of the line between two hands, kept within ±90°: a sheet held in both
 * hands never flips upside down when the hands pass each other mid-move.
 */
export function twoHandAngle(L: { x: number; y: number }, R: { x: number; y: number }): number {
  let a = (Math.atan2(R.y - L.y, R.x - L.x) * 180) / Math.PI;
  if (a > 90) a -= 180;
  if (a < -90) a += 180;
  // Hands close together define no reliable line: fade the tilt out (no jitter).
  const d = Math.hypot(R.x - L.x, R.y - L.y);
  const t = Math.min(1, Math.max(0, (d - 20) / 40));
  return a * t * t * (3 - 2 * t);
}

export interface AnchorPose {
  x: number;
  y: number;
  /** Degrees, character-local. */
  rotation: number;
}

/** Hand anchors in character-local space (grip point slightly inside the hand). */
export function fieldOfficerAnchors(rig: RigState, spec: FieldSketchSpec = GENERAL_SPEC): Record<AnchorId, AnchorPose> {
  const g = fieldOfficerGeometry(rig.body, spec);
  const lean = rig.body.rootRotation + rig.body.torsoLean + rig.body.chestLean;
  const grip = (a: ArmGeom): AnchorPose => {
    const r = (a.handAngle * Math.PI) / 180;
    const p = apply(g.chest, { x: a.W.x - Math.sin(r) * 12, y: a.W.y + Math.cos(r) * 12 });
    return { x: p.x, y: p.y, rotation: a.handAngle + lean };
  };
  const L = grip(g.armL);
  const R = grip(g.armR);
  return {
    handL: L,
    handR: R,
    hands: { x: (L.x + R.x) / 2, y: (L.y + R.y) / 2, rotation: twoHandAngle(L, R) },
  };
}

const DEG = 180 / Math.PI;
/** Angle in the rig's direction convention: dir(θ) = (−sin θ, cos θ). */
const dirAngle = (dx: number, dy: number) => Math.atan2(-dx, dy) * DEG;

/** Shoulder joint (chest-group coordinates). */
export function fieldOfficerShoulder(side: 'L' | 'R', b: BodyState, spec: FieldSketchSpec = GENERAL_SPEC): Vec {
  const g = fieldOfficerGeometry(b, spec);
  return side === 'L' ? g.armL.S : g.armR.S;
}

/** Current wrist position (chest-group coordinates). */
export function fieldOfficerHand(side: 'L' | 'R', b: BodyState, spec: FieldSketchSpec = GENERAL_SPEC): Vec {
  const g = fieldOfficerGeometry(b, spec);
  return side === 'L' ? g.armL.W : g.armR.W;
}

/**
 * Arm workspace (fractions of the full upper + fore length).
 * - Above SOFT the reach saturates smoothly (no snap into a locked arm).
 * - MAX is never exceeded: the elbow always keeps a slight natural bend.
 * - COMFORT is the handoff-validation threshold for an unstrained reach.
 */
export const ARM_SOFT_EXTENSION = 0.88;
export const ARM_MAX_EXTENSION = 0.97;
export const ARM_COMFORT_EXTENSION = 0.9;
/** IK cost per px of elbow raised above the shoulder→hand line (see solveFieldOfficerArm). */
const ELBOW_DOWN_WEIGHT = 3;

export interface ArmSolution {
  abduct: number;
  elbow: number;
  /** Requested shoulder→target distance / full arm length. */
  requested: number;
  /** Achieved shoulder→wrist distance / full arm length. */
  extension: number;
  /** False when the target lay outside the workspace and was clamped onto it. */
  reachable: boolean;
}

/** Bone lengths of one arm for the current pose (forearm foreshortening only, never stretch). */
export function armLengths(side: 'L' | 'R', b: BodyState, spec: FieldSketchSpec = GENERAL_SPEC): { upper: number; fore: number } {
  return { upper: spec.upperArm, fore: forearmLength(spec.foreArm, side === 'L' ? b.armLReach : b.armRReach) };
}

/**
 * Clamp a shoulder→target distance to the reachable workspace of a 2-bone arm.
 * Smooth above the soft limit, hard at ARM_MAX_EXTENSION; never below the
 * distance the elbow's fold limit allows.
 */
export function clampReachDistance(d: number, upper: number, fore: number): number {
  const full = upper + fore;
  const max = full * ARM_MAX_EXTENSION;
  const knee = full * ARM_SOFT_EXTENSION;
  const fold = ((180 - MAX_ELBOW_FOLD) * Math.PI) / 180;
  const min = Math.sqrt(upper * upper + fore * fore - 2 * upper * fore * Math.cos(fold)) + 0.5;
  if (d < min) return min;
  if (d <= knee) return d;
  return knee + (max - knee) * Math.tanh((d - knee) / (max - knee));
}

/** Shoulder→wrist distance as a fraction of the rest arm length (1 = fully straight). */
export function fieldOfficerArmExtension(side: 'L' | 'R', b: BodyState, spec: FieldSketchSpec = GENERAL_SPEC): number {
  const a = side === 'L' ? fieldOfficerGeometry(b, spec).armL : fieldOfficerGeometry(b, spec).armR;
  return Math.hypot(a.W.x - a.S.x, a.W.y - a.S.y) / (spec.upperArm + spec.foreArm);
}

/**
 * Two-bone IK for one arm: abduct/elbow that put the wrist at `target`
 * (chest-group coordinates). Bones keep their length: an unreachable target
 * is clamped onto the arm's workspace along the shoulder→target line (the
 * hand points at it and stops short) — the arm is never elongated.
 * Branch choice: the elbow closest to the arm's underlying pose angle
 * (continuous frame to frame, no flips), ties going to the lower, outward elbow.
 */
export function solveFieldOfficerArm(side: 'L' | 'R', b: BodyState, target: Vec, spec: FieldSketchSpec = GENERAL_SPEC): ArmSolution {
  const g = fieldOfficerGeometry(b, spec);
  const S = side === 'L' ? g.armL.S : g.armR.S;
  const { upper: a, fore: c } = armLengths(side, b, spec);
  const dx = target.x - S.x;
  const dy = target.y - S.y;
  const raw = Math.hypot(dx, dy);
  const d = clampReachDistance(raw, a, c);
  const phi = dirAngle(dx, dy);
  const alpha = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - c * c) / (2 * a * d)))) * DEG;
  const s = side === 'L' ? 1 : -1;
  const poseAngle = s * (side === 'L' ? b.armLAbduct : b.armRAbduct);
  const angDiff = (x: number, y: number) => Math.abs(((x - y + 540) % 360) - 180);
  // Anatomical bending direction: a hand held out to the side, level with or
  // below the shoulder, hangs its elbow on the low side of the shoulder→hand
  // line (gravity) — never a raised "chicken wing". `n` is that line's upper
  // normal (a fixed rotation of the direction, so it is continuous). The rule
  // fades out for overhead targets and for hands under / in front of the body,
  // where the authored pose's bend decides (e.g. elbows out holding a letter).
  const out = side === 'L' ? -1 : 1;
  const len = Math.max(1e-6, raw);
  const nx = (out * dy) / len;
  const ny = (-out * dx) / len;
  const ramp = (v: number, lo: number, hi: number) => {
    const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
    return t * t * (3 - 2 * t);
  };
  const below = ramp(dy / len, -0.5, 0) * ramp((out * dx) / len, 0.15, 0.5);
  const cand = [phi + alpha, phi - alpha].map((tu) => {
    const r = tu / DEG;
    const E = { x: S.x - Math.sin(r) * a, y: S.y + Math.cos(r) * a };
    const raised = Math.max(0, (E.x - S.x) * nx + (E.y - S.y) * ny);
    return { tu, E, cost: angDiff(tu, poseAngle) - 0.05 * (out * E.x + E.y) + ELBOW_DOWN_WEIGHT * below * raised };
  });
  const best = cand.sort((p, q) => p.cost - q.cost)[0]!;
  // Wrist on the (possibly clamped) target, along the original direction.
  const k = raw > 1e-6 ? d / raw : 0;
  const W = { x: S.x + dx * k, y: S.y + dy * k };
  const tf = dirAngle(W.x - best.E.x, W.y - best.E.y);
  const abduct = s * best.tu;
  let elbow = abduct - s * tf;
  elbow = ((elbow + 180) % 360 + 360) % 360 - 180;
  const full = a + c;
  return { abduct, elbow, requested: raw / full, extension: d / full, reachable: raw <= full * ARM_MAX_EXTENSION };
}

/**
 * Which side of the shoulder→hand line the elbow is on (+1 / −1, chest space).
 * Two arm poses on opposite sides have opposite bend directions.
 */
export function fieldOfficerBendSide(side: 'L' | 'R', b: BodyState, spec: FieldSketchSpec = GENERAL_SPEC): 1 | -1 {
  const g = fieldOfficerGeometry(b, spec);
  const { S, E, W } = side === 'L' ? g.armL : g.armR;
  return (W.x - S.x) * (E.y - S.y) - (W.y - S.y) * (E.x - S.x) >= 0 ? 1 : -1;
}

/**
 * Place an arm from (hand position, bend coordinate q) — the representation
 * used to blend arms whose elbows bend in opposite directions.
 *
 * q = ±1 is the full-length IK solution with the elbow on that side of the
 * shoulder→hand line (see fieldOfficerBendSide); in between, the elbow
 * swivels across: the upper arm keeps its length and rotates through the
 * shoulder→hand direction while the forearm's visible length closes the gap
 * — always ≤ rest length, read as the forearm turning toward the camera. When
 * the hand is nearer the shoulder than the upper arm is long, it arcs out just
 * enough mid-swivel for the elbow to pass without the forearm folding back.
 */
export function placeFieldOfficerArm(
  side: 'L' | 'R',
  b: BodyState,
  target: Vec,
  q: number,
  spec: FieldSketchSpec = GENERAL_SPEC,
  handAngle?: number,
): { abduct: number; elbow: number; reach: number; wrist?: number } {
  const g = fieldOfficerGeometry(b, spec);
  const S = side === 'L' ? g.armL.S : g.armR.S;
  const { upper: a, fore: c } = armLengths(side, b, spec);
  const qq = Math.min(1, Math.max(-1, q));
  const dx = target.x - S.x;
  const dy = target.y - S.y;
  const raw = Math.max(1e-6, Math.hypot(dx, dy));
  const clearance = (a + 6) * Math.cos((Math.PI * qq) / 2);
  const d = clampReachDistance(Math.max(raw, clearance), a, c);
  const phi = dirAngle(dx, dy);
  const alpha = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - c * c) / (2 * a * d)))) * DEG;
  const W = { x: S.x + (dx * d) / raw, y: S.y + (dy * d) / raw };
  const elbowAt = (tu: number) => ({ x: S.x - Math.sin(tu / DEG) * a, y: S.y + Math.cos(tu / DEG) * a });
  const Ep = elbowAt(phi + alpha);
  const kPlus = (W.x - S.x) * (Ep.y - S.y) - (W.y - S.y) * (Ep.x - S.x) >= 0 ? 1 : -1;
  const tu = phi + kPlus * alpha * qq;
  const E = elbowAt(tu);
  const len = Math.hypot(W.x - E.x, W.y - E.y);
  const s = side === 'L' ? 1 : -1;
  const abduct = s * tu;
  let elbow = abduct - s * dirAngle(W.x - E.x, W.y - E.y);
  elbow = ((elbow + 180) % 360 + 360) % 360 - 180;
  const reach = reachForScale(Math.min(1, len / spec.foreArm));
  if (handAngle === undefined) return { abduct, elbow, reach };
  // A nearly end-on forearm swings its direction fast as the elbow passes;
  // the hand keeps its own (interpolated) orientation through the wrist.
  const foreAngle = s * (abduct - clampFold(elbow));
  const wrist = s * ((((handAngle - foreAngle + 540) % 360) + 360) % 360 - 180);
  return { abduct, elbow, reach, wrist };
}

/** Hand orientation (deg, chest space) of an arm pose. */
export function fieldOfficerHandAngle(side: 'L' | 'R', b: BodyState, spec: FieldSketchSpec = GENERAL_SPEC): number {
  const g = fieldOfficerGeometry(b, spec);
  return (side === 'L' ? g.armL : g.armR).handAngle;
}

/**
 * The Messenger's posture library: same rig, his own body language —
 * shoulders slightly hunched, head pushed forward, hands kept close.
 */
const mpose = (p: Partial<BodyState>): BodyState =>
  pose({ shoulderL: 4, shoulderR: 4, headY: 3, headPitch: 0.08, armLAbduct: 4, armRAbduct: 4, armLElbow: 16, armRElbow: 16, ...p });

export const MESSENGER_POSES: Record<PoseId, BodyState> = {
  ...FIELD_OFFICER_POSES,
  neutral: mpose({}),
  confident: mpose({ headPitch: -0.05, shoulderL: 1, shoulderR: 1, armLAbduct: 20, armLElbow: 60, armRAbduct: 20, armRElbow: 60, handL: 'fist', handR: 'fist', armLFront: false, armRFront: false }),
  clutch: mpose({
    // Dispatch held tight against the chest with both hands.
    shoulderL: 7,
    shoulderR: 7,
    armLAbduct: 24, armLElbow: 138, armLReach: 0.6,
    armRAbduct: 24, armRElbow: 138, armRReach: 0.6,
    handL: 'holdPaper', handR: 'holdPaper',
  }),
  offer: mpose({
    // Holding the dispatch out: a nervous half-step's distance, elbow bent
    // (≈80% extension, never locked straight), weight a touch back — the
    // reluctance is in the head and shoulders, not a big spine lean.
    torsoLean: -2,
    chestLean: -1,
    headTilt: -4,
    headTurn: 0.3,
    bodyTurn: 0.2,
    shoulderR: 7,
    armRAbduct: 28, armRElbow: -76, armRWrist: 8, handR: 'grip',
    armLAbduct: 10, armLElbow: 34,
  }),
  receive: mpose({
    torsoLean: 1,
    chestLean: 4,
    bodyTurn: 0.2,
    headTurn: 0.25,
    headPitch: 0.15,
    shoulderR: 5,
    armRAbduct: 14, armRElbow: -110, handR: 'open',
    armLAbduct: 12, armLElbow: 26,
  }),
  attention: mpose({
    headPitch: -0.18,
    headY: -4,
    shoulderL: 7,
    shoulderR: 7,
    armLAbduct: 2, armLElbow: 3, armRAbduct: 2, armRElbow: 3,
    handL: 'fist', handR: 'fist',
  }),
};

export { GENERAL_SPEC, MESSENGER_SPEC };
