/**
 * Character definitions: per-character pose libraries and hand anchors.
 * Pure data/geometry (no React) so the evaluator can use it directly.
 */
import type { AnchorId, ExpressionId, PoseId } from '@/types/project';
import { EXPRESSION_FACES } from './expressions';
import { FIELD_OFFICER_EXPRESSIONS } from './fieldOfficer/expressions';
import { apply, compose, invert, rotate, scale, translate } from '@/utils/matrix';
import {
  FIELD_OFFICER_HEAD_VIEW,
  FIELD_OFFICER_POSES,
  fieldOfficerAnchors,
  fieldOfficerArmExtension,
  fieldOfficerBendSide,
  fieldOfficerHandAngle,
  fieldOfficerShoulder,
  fieldOfficerGeometry,
  fieldOfficerHand,
  MESSENGER_HEAD_VIEW,
  MESSENGER_POSES,
  solveFieldOfficerArm,
  placeFieldOfficerArm,
  twoHandAngle,
  type AnchorPose,
} from './fieldOfficer/geometry';
import { MESSENGER_EXPRESSIONS } from './fieldOfficer/messengerExpressions';
import { GENERAL_SPEC, MESSENGER_SPEC } from './fieldOfficer/spec';
import type { BalanceConfig } from './balance';
import { armGeom, OFFICER_JOINTS } from './officer/OfficerRig';
import { POSE_BODIES } from './poses';
import type { BodyState, FaceParams, RigState } from './rig';

export interface CharacterDefinition {
  poses: Record<PoseId, BodyState>;
  /** Character-specific expression overrides, merged over the shared library. */
  expressions?: Partial<Record<ExpressionId, FaceParams>>;
  anchors: (rig: RigState) => Record<AnchorId, AnchorPose>;
  /** Optional 2-bone IK (chest-group coords) used by presets that animate hand positions. */
  arm?: {
    hand: (side: 'L' | 'R', b: BodyState) => { x: number; y: number };
    /** Bones never stretch: unreachable targets are clamped onto the workspace (`reachable: false`). */
    solve: (side: 'L' | 'R', b: BodyState, target: { x: number; y: number }) => { abduct: number; elbow: number; extension?: number; reachable?: boolean };
    /** Character-local point → arm (chest-group) space. */
    toArmSpace: (b: BodyState, p: { x: number; y: number }) => { x: number; y: number };
    /** Shoulder→wrist distance / rest arm length (validation). */
    extension?: (side: 'L' | 'R', b: BodyState) => number;
    /** Side of the shoulder→hand line the elbow is on (bend direction). */
    bendSide?: (side: 'L' | 'R', b: BodyState) => 1 | -1;
    /** Arm from (hand position, bend coordinate q ∈ [−1, 1]); |q| < 1 swivels the elbow across (forearm only foreshortens). */
    place?: (side: 'L' | 'R', b: BodyState, target: { x: number; y: number }, q: number, handAngle?: number) => { abduct: number; elbow: number; reach: number; wrist?: number };
    /** Hand orientation (deg, chest space). */
    handAngle?: (side: 'L' | 'R', b: BodyState) => number;
    /** Shoulder joint (chest space). */
    shoulder?: (side: 'L' | 'R', b: BodyState) => { x: number; y: number };
  };
  /** Balance pass (spine-lean limits + counter-movements). Absent = legacy rig, untouched. */
  balance?: BalanceConfig;
  /** viewBox used for expression thumbnails. */
  headView: string;
  /** viewBox used for pose thumbnails. */
  bodyView: string;
}

/** Legacy v1 rig anchors (arms live inside the root squash group). */
function officerV1Anchors(rig: RigState): Record<AnchorId, AnchorPose> {
  const b = rig.body;
  const J = OFFICER_JOINTS;
  const scaleAbout = (p: { x: number; y: number }) => ({ x: J.hip.x + (p.x - J.hip.x) * b.torsoScaleX, y: J.hip.y + (p.y - J.hip.y) * b.torsoScaleY });
  const m = compose(
    translate(b.rootX, b.rootY),
    rotate(b.rootRotation),
    scale(b.rootScaleX, b.rootScaleY),
    translate(J.hip.x, J.hip.y),
    rotate(b.torsoLean),
    translate(-J.hip.x, -J.hip.y),
  );
  const grip = (side: 'L' | 'R'): AnchorPose => {
    const g = armGeom(side, b, scaleAbout(side === 'L' ? J.shoulderL : J.shoulderR));
    const r = (g.handAngle * Math.PI) / 180;
    const p = apply(m, { x: g.W.x - Math.sin(r) * 16, y: g.W.y + Math.cos(r) * 16 });
    return { x: p.x, y: p.y, rotation: g.handAngle + b.torsoLean + b.rootRotation };
  };
  const L = grip('L');
  const R = grip('R');
  return { handL: L, handR: R, hands: { x: (L.x + R.x) / 2, y: (L.y + R.y) / 2, rotation: twoHandAngle(L, R) } };
}

export const CHARACTER_DEFS: Record<string, CharacterDefinition> = {
  'char.colonel': {
    poses: FIELD_OFFICER_POSES,
    expressions: FIELD_OFFICER_EXPRESSIONS,
    anchors: fieldOfficerAnchors,
    arm: {
      hand: fieldOfficerHand,
      solve: solveFieldOfficerArm,
      toArmSpace: (b, p) => apply(invert(fieldOfficerGeometry(b).chest), p),
      extension: (side, b) => fieldOfficerArmExtension(side, b),
      bendSide: (side, b) => fieldOfficerBendSide(side, b),
      place: (side, b, t, q, ha) => placeFieldOfficerArm(side, b, t, q, GENERAL_SPEC, ha),
      handAngle: (side, b) => fieldOfficerHandAngle(side, b),
      shoulder: (side, b) => fieldOfficerShoulder(side, b),
    },
    balance: { torso: GENERAL_SPEC.hip.y - GENERAL_SPEC.neck.y },
    headView: FIELD_OFFICER_HEAD_VIEW,
    bodyView: '-150 -730 300 740',
  },
  'char.messenger': {
    poses: MESSENGER_POSES,
    expressions: MESSENGER_EXPRESSIONS,
    anchors: (rig) => fieldOfficerAnchors(rig, MESSENGER_SPEC),
    arm: {
      hand: (side, b) => fieldOfficerHand(side, b, MESSENGER_SPEC),
      solve: (side, b, t) => solveFieldOfficerArm(side, b, t, MESSENGER_SPEC),
      toArmSpace: (b, p) => apply(invert(fieldOfficerGeometry(b, MESSENGER_SPEC).chest), p),
      extension: (side, b) => fieldOfficerArmExtension(side, b, MESSENGER_SPEC),
      bendSide: (side, b) => fieldOfficerBendSide(side, b, MESSENGER_SPEC),
      place: (side, b, t, q, ha) => placeFieldOfficerArm(side, b, t, q, MESSENGER_SPEC, ha),
      handAngle: (side, b) => fieldOfficerHandAngle(side, b, MESSENGER_SPEC),
      shoulder: (side, b) => fieldOfficerShoulder(side, b, MESSENGER_SPEC),
    },
    balance: { torso: MESSENGER_SPEC.hip.y - MESSENGER_SPEC.neck.y },
    headView: MESSENGER_HEAD_VIEW,
    bodyView: '-150 -740 300 750',
  },
  'char.officer': {
    poses: POSE_BODIES,
    anchors: officerV1Anchors,
    headView: '-112 -600 224 270',
    bodyView: '-200 -680 400 700',
  },
};

export const characterDef = (assetId: string): CharacterDefinition => CHARACTER_DEFS[assetId] ?? CHARACTER_DEFS['char.officer']!;

const faceLibs = new Map<string, Record<ExpressionId, FaceParams>>();
/** The full expression library for a character (shared set + its overrides). */
export function characterFaces(assetId: string): Record<ExpressionId, FaceParams> {
  let lib = faceLibs.get(assetId);
  if (!lib) {
    lib = { ...EXPRESSION_FACES, ...(characterDef(assetId).expressions ?? {}) } as Record<ExpressionId, FaceParams>;
    faceLibs.set(assetId, lib);
  }
  return lib;
}
