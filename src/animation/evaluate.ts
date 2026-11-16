/**
 * Deterministic scene evaluation: (scene data, frame) → fully resolved state.
 *
 * This is the single animation engine. The editor canvas, the selection
 * overlay, the Remotion Player preview and the MP4 render all call these
 * functions; nothing keeps mutable animation state between frames, so
 * evaluating frame N always yields the same result regardless of history.
 */
import { characterDef, characterFaces } from '@/characters/definitions';
import { EXPRESSION_FACES } from '@/characters/expressions';
import { applyBalance } from '@/characters/balance';
import { POSE_BODIES } from '@/characters/poses';
import {
  addBodyDelta,
  addFaceDelta,
  blendBody,
  blendFace,
  blendFaceStaggered,
  DEFAULT_BODY,
  mirrorBody,
  type BodyState,
  type FaceParams,
  type RigState,
} from '@/characters/rig';
import type {
  ActionClip,
  Attachment,
  Camera,
  CameraState,
  ExpressionKey,
  PoseKey,
  Scene,
  SceneElement,
  Transform,
} from '@/types/project';
import { apply, compose, invert, rotate, scale, translate, type Mat } from '@/utils/matrix';
import { clamp, ease, easings, progress } from './easing';
import { sampleTrack } from './interpolate';
import { evaluateAttachment, type AttachmentContext } from './attachments';
import { PRESETS_BY_ID } from './presets/library';
import type { PresetResult } from './presets/types';
import { hashString, noise1 } from './random';

export interface EvaluatedElement {
  element: SceneElement;
  transform: Transform;
  rig: RigState | null;
  /** Element local → scene (world) matrix. */
  matrix: Mat;
  /** Current drawing variant for props (e.g. 'sealed' / 'open'). */
  variant: string | null;
  /** Set while the prop is held: render it inside the character's hand slot. */
  heldBy?: { targetId: string; local: Mat };
  attachmentPhase?: 'grab' | 'held' | 'released';
}

/**
 * A hand touching a prop it does not own (hand-off reach end / contact
 * window). The renderer draws it split around the prop, like the owner's
 * hand: palm and fingers behind the paper, thumb in front.
 */
export interface SharedHand {
  propId: string;
  /** Character whose hand slot holds the prop. */
  ownerId: string;
  /** Character whose hand also touches it. */
  characterId: string;
  side: 'L' | 'R';
}

/** Frames before the transfer at which the receiving hand is drawn in the grip (0: on the transfer frame, as its fingers close). */
export const SHARED_GRIP_LEAD = 0;

/** Non-owner hands that grip a prop at `frame` (pure, from attachment data). */
export function sharedHands(scene: Scene, frame: number): SharedHand[] {
  const out: SharedHand[] = [];
  for (const prop of scene.elements) {
    for (const att of prop.attachments) {
      if ((att.reach ?? 0) <= 0 || att.anchor === 'hands') continue;
      const giver = previousHolder(prop, att);
      if (!giver || giver.targetId === att.targetId) continue;
      const { contact, release } = handoffWindows(att);
      const s = att.startFrame;
      if (frame >= s - SHARED_GRIP_LEAD && frame < s) out.push({ propId: prop.id, ownerId: giver.targetId, characterId: att.targetId, side: att.anchor === 'handL' ? 'L' : 'R' });
      if (giver.anchor !== 'hands' && contact > 0 && frame >= s && frame < s + contact + release)
        out.push({ propId: prop.id, ownerId: att.targetId, characterId: giver.targetId, side: giver.anchor === 'handL' ? 'L' : 'R' });
    }
  }
  return out;
}

export interface EvaluatedCamera extends CameraState {
  rotation: number;
}

export interface EvaluatedScene {
  frame: number;
  camera: EvaluatedCamera;
  /** World → screen matrix. */
  cameraMatrix: Mat;
  /** Sorted back-to-front. */
  elements: EvaluatedElement[];
  /** Hands sharing a prop with its owner this frame (draw split around the prop). */
  sharedHands: SharedHand[];
}

const sortByFrame = <T extends { frame: number }>(items: readonly T[]): T[] =>
  [...items].sort((a, b) => a.frame - b.frame);

/** Base transform with keyframe tracks applied. */
export function evaluateTransform(el: SceneElement, frame: number): Transform {
  const b = el.base;
  const t = el.tracks;
  return {
    x: sampleTrack(t.x, frame, b.x),
    y: sampleTrack(t.y, frame, b.y),
    scaleX: sampleTrack(t.scaleX, frame, b.scaleX),
    scaleY: sampleTrack(t.scaleY, frame, b.scaleY),
    rotation: sampleTrack(t.rotation, frame, b.rotation),
    opacity: sampleTrack(t.opacity, frame, b.opacity),
  };
}

/**
 * Resolve a chain of state keys with transitions. The state when key i begins
 * transitioning is whatever the chain produced at that moment, so overlapping
 * transitions blend smoothly instead of popping.
 */
function resolveChain<K extends { frame: number; transitionFrames: number }, S>(
  keys: readonly K[],
  frame: number,
  initial: S,
  target: (k: K) => S,
  blend: (a: S, b: S, t: number, swapT: number, key: K) => S,
  easingOf: (k: K) => Parameters<typeof ease>[0],
): S {
  if (keys.length === 0) return initial;
  const sorted = sortByFrame(keys);
  // Before the first key the first key's state applies (no transition from nothing).
  const stateAt = (i: number, f: number): S => {
    if (i < 0) return target(sorted[0]!);
    const k = sorted[i]!;
    const from = i === 0 ? target(k) : stateAt(i - 1, k.frame);
    if (k.transitionFrames <= 0 || i === 0) return f >= k.frame ? target(k) : from;
    const raw = progress(f, k.frame, k.transitionFrames);
    return blend(from, target(k), ease(easingOf(k), raw), raw, k);
  };
  let idx = -1;
  for (let i = 0; i < sorted.length; i++) if (sorted[i]!.frame <= frame) idx = i;
  return stateAt(idx, frame);
}

export function evaluatePose(keys: readonly PoseKey[], frame: number, poses: Record<PoseKey['pose'], BodyState> = POSE_BODIES): BodyState {
  return resolveChain(
    keys,
    frame,
    DEFAULT_BODY,
    (k) => poseKeyBody(k, poses),
    blendBody,
    (k) => k.easing,
  );
}

/** Target body of one pose key (pose library + mirror + hand overrides). */
function poseKeyBody(k: PoseKey, poses: Record<PoseKey['pose'], BodyState>): BodyState {
  const base = k.mirror ? mirrorBody(poses[k.pose]) : poses[k.pose];
  return k.handL || k.handR ? { ...base, ...(k.handL ? { handL: k.handL } : {}), ...(k.handR ? { handR: k.handR } : {}) } : base;
}

/**
 * The pose transition in progress at `frame` (from-state, target, eased t),
 * or null when the pose is settled.
 */
export function poseTransition(keys: readonly PoseKey[], frame: number, poses: Record<PoseKey['pose'], BodyState> = POSE_BODIES): { from: BodyState; to: BodyState; t: number } | null {
  const sorted = sortByFrame(keys);
  let idx = -1;
  for (let i = 0; i < sorted.length; i++) if (sorted[i]!.frame <= frame) idx = i;
  if (idx <= 0) return null;
  const k = sorted[idx]!;
  if (k.transitionFrames <= 0) return null;
  const raw = progress(frame, k.frame, k.transitionFrames);
  if (raw >= 1) return null;
  return { from: evaluatePose(keys, k.frame, poses), to: poseKeyBody(k, poses), t: ease(k.easing, raw) };
}

type ArmIK = NonNullable<ReturnType<typeof characterDef>['arm']>;
const setArmAngles = (body: BodyState, side: 'L' | 'R', v: { abduct: number; elbow: number; reach?: number; wrist?: number }) => {
  if (side === 'L') {
    body.armLAbduct = v.abduct;
    body.armLElbow = v.elbow;
    if (v.reach !== undefined) body.armLReach = v.reach;
    if (v.wrist !== undefined) body.armLWrist = v.wrist;
  } else {
    body.armRAbduct = v.abduct;
    body.armRElbow = v.elbow;
    if (v.reach !== undefined) body.armRReach = v.reach;
    if (v.wrist !== undefined) body.armRWrist = v.wrist;
  }
};
const lerpAngleDeg = (a: number, b: number, t: number) => a + ((((b - a + 540) % 360) + 360) % 360 - 180) * t;

/** An arm mid-swivel: hand position, bend coordinate, and its un-foreshortened reach. */
interface ArmBlendState {
  W: { x: number; y: number };
  q: number;
  reach: number;
  /** Hand orientation (interpolated between the poses) and the un-swivelled wrist. */
  handAngle?: number;
  wrist: number;
}

/**
 * Arm transitions that reverse the elbow's bend (forearm out to the side →
 * across the chest) would pass through a straight, swinging arm if joint
 * angles were interpolated. Instead the hand travels straight between the
 * two poses' hand positions while the bend coordinate q goes ±1 → ∓1 and the
 * elbow swivels across (placeFieldOfficerArm): bones never lengthen.
 */
function smoothArmTransitions(el: SceneElement, frame: number, body: BodyState, arm: ArmIK, out: Partial<Record<'L' | 'R', ArmBlendState>>): void {
  if (!arm.place || !arm.bendSide) return;
  const tr = poseTransition(el.poseKeys, frame, characterDef(el.assetId).poses);
  if (!tr) return;
  for (const side of ['L', 'R'] as const) {
    const q0 = arm.bendSide(side, tr.from);
    const q1 = arm.bendSide(side, tr.to);
    if (q0 === q1) continue;
    const a = arm.hand(side, tr.from);
    const b = arm.hand(side, tr.to);
    const ha = arm.handAngle ? lerpAngleDeg(arm.handAngle(side, tr.from), arm.handAngle(side, tr.to), tr.t) : undefined;
    const st: ArmBlendState = {
      W: { x: a.x + (b.x - a.x) * tr.t, y: a.y + (b.y - a.y) * tr.t },
      q: q0 + (q1 - q0) * tr.t,
      reach: side === 'L' ? body.armLReach : body.armRReach,
      wrist: side === 'L' ? body.armLWrist : body.armRWrist,
      handAngle: ha,
    };
    setArmAngles(body, side, arm.place(side, body, st.W, st.q, ha));
    out[side] = st;
  }
}

export function evaluateExpression(
  keys: readonly ExpressionKey[],
  frame: number,
  lib: Record<ExpressionKey['expression'], FaceParams> = EXPRESSION_FACES,
): FaceParams {
  return resolveChain(
    keys,
    frame,
    lib.neutral,
    (k) => lib[k.expression],
    (a, b, _t, raw, k) =>
      blendFaceStaggered(a, b, raw, easings.easeInOut, k.transitionFrames >= 6 && eyeChange(a, b) > 0.25 ? 0.85 : 0),
    () => 'easeInOut',
  );
}

const eyeChange = (a: FaceParams, b: FaceParams) =>
  Math.abs(a.eyeOpenL - b.eyeOpenL) + Math.abs(a.lookX - b.lookX) + Math.abs(a.lookY - b.lookY);

export interface ClipSample {
  result: PresetResult;
  weight: number;
}

/** Evaluate one preset clip at a scene frame, honouring repeat, fill and envelope. */
export function sampleClip(clip: ActionClip, frame: number, elementId: string): ClipSample | null {
  const preset = PRESETS_BY_ID[clip.preset];
  if (!preset) return null;
  const total = clip.durationFrames * clip.repeat;
  const rel = frame - clip.startFrame;
  const seed = hashString(`${elementId}:${clip.id}`);
  const params = { ...preset.defaultParams, ...clip.params };
  let local: number;
  let weight = 1;
  if (rel < 0) {
    if (preset.fill !== 'backwards' && preset.fill !== 'both') return null;
    local = 0;
  } else if (rel >= total) {
    if (preset.fill !== 'forwards' && preset.fill !== 'both') return null;
    local = clip.durationFrames;
  } else {
    local = rel % clip.durationFrames;
    if (preset.blendIn > 0 && clip.startFrame > 0) weight = Math.min(weight, rel / preset.blendIn);
    if (preset.blendOut > 0) weight = Math.min(weight, (total - rel) / preset.blendOut);
    weight = clamp(weight, 0, 1);
  }
  const result = preset.evaluate({ localFrame: local, duration: clip.durationFrames, params, seed });
  return { result, weight };
}

export interface EvaluateOptions {
  /** Compute secondary motion (hem sway, cap lag). Off for the lag samples themselves. */
  secondary?: boolean;
  /** Hand goals in character-local space (from hand-off reaches), solved with arm IK. */
  handGoals?: Partial<Record<'L' | 'R', { x: number; y: number; w: number }>>;
}

const clampN = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Secondary motion without simulation state: compare the body at f, f-2 and
 * f-4 (evaluated without secondary motion) and derive follow-through from
 * those velocities. Pure in (element, frame), so scrubbing stays exact.
 */
function applySecondary(el: SceneElement, frame: number, body: BodyState): void {
  if (frame < 1) return;
  const b2 = evaluateElement(el, Math.max(0, frame - 2), { secondary: false }).rig?.body;
  const b4 = evaluateElement(el, Math.max(0, frame - 4), { secondary: false }).rig?.body;
  if (!b2 || !b4) return;
  const spine = (b: BodyState) => b.torsoLean + b.chestLean + b.rootRotation + b.rootX * 0.05;
  const v1 = spine(body) - spine(b2);
  const v2 = spine(b2) - spine(b4);
  // The hem trails the spine: it swings opposite the motion, then catches up.
  body.hemSway += clampN(-(v1 * 1.2 + v2 * 0.6), -9, 9);
  const head = (b: BodyState) => b.headTilt + b.chestLean + b.torsoLean;
  body.capLag += clampN((head(b2) - head(body)) * 0.5, -6, 6);
  // On a fast head jerk the cap lags vertically too (sinks/lifts a few px).
  body.hatLift += clampN((body.headY - b2.headY) * 0.3, -4, 4);
}

export function evaluateElement(el: SceneElement, frame: number, opts: EvaluateOptions = {}): EvaluatedElement {
  const transform = evaluateTransform(el, frame);
  const isCharacter = el.kind === 'character';
  let body: BodyState | null = isCharacter ? { ...evaluatePose(el.poseKeys, frame, characterDef(el.assetId).poses) } : null;
  const armIK = isCharacter ? characterDef(el.assetId).arm : undefined;
  const swivels: Partial<Record<'L' | 'R', ArmBlendState>> = {};
  if (body && armIK) smoothArmTransitions(el, frame, body, armIK, swivels);
  const faces = isCharacter ? characterFaces(el.assetId) : EXPRESSION_FACES;
  let face: FaceParams | null = isCharacter ? { ...evaluateExpression(el.expressionKeys, frame, faces) } : null;

  let sx = 0;
  let sy = 0;
  let op = 0;
  for (const clip of el.clips) {
    const s = sampleClip(clip, frame, el.id);
    if (!s || s.weight <= 0) continue;
    const { result: r, weight: w } = s;
    if (r.transform) {
      transform.x += (r.transform.dx ?? 0) * w;
      transform.y += (r.transform.dy ?? 0) * w;
      transform.rotation += (r.transform.drot ?? 0) * w;
      sx += (r.transform.sx ?? 0) * w;
      sy += (r.transform.sy ?? 0) * w;
      op += (r.transform.opacity ?? 0) * w;
    }
    if (body && face) {
      if (r.expression) {
        const ew = (r.expressionWeight ?? 1) * w;
        if (ew > 0) face = blendFace(face, { ...faces[r.expression], blink: face.blink }, ew);
      }
      if (r.bodyTarget) {
        for (const k in r.bodyTarget) {
          const key = k as keyof typeof r.bodyTarget;
          // Per-key weights let parts of a reaction start at different times (succession).
          const tw = (r.bodyTargetWeightBy?.[key] ?? r.bodyTargetWeight ?? 1) * w;
          if (tw > 0) body[key] += ((r.bodyTarget[key] ?? body[key]) - body[key]) * tw;
        }
      }
      if (r.body) addBodyDelta(body, r.body, w);
      if (r.handTarget) {
        const arm = characterDef(el.assetId).arm;
        if (arm) {
          for (const side of ['L', 'R'] as const) {
            const t = r.handTarget[side];
            const tw = (t?.w ?? 0) * w;
            if (!t || tw <= 0) continue;
            const cur = arm.hand(side, body);
            const goal = { x: cur.x + (t.x - cur.x) * tw, y: cur.y + (t.y - cur.y) * tw };
            const sol = arm.solve(side, body, goal);
            if (side === 'L') {
              body.armLAbduct = sol.abduct;
              body.armLElbow = sol.elbow;
            } else {
              body.armRAbduct = sol.abduct;
              body.armRElbow = sol.elbow;
            }
          }
        }
      }
      if (r.face) addFaceDelta(face, r.face, w);
      if (r.bodyDiscrete && w >= 0.5) body = { ...body, ...r.bodyDiscrete };
    }
  }
  transform.scaleX *= 1 + sx;
  transform.scaleY *= 1 + sy;
  transform.opacity = clamp(transform.opacity * (1 + op), 0, 1);
  if (face) face.blink = clamp(face.blink, 0, 1);
  // Balance: limit spine lean, counter-shift pelvis/head, brace while reaching.
  const balance = isCharacter ? characterDef(el.assetId).balance : undefined;
  if (body && balance) {
    applyBalance(body, balance, { L: opts.handGoals?.L?.w ?? 0, R: opts.handGoals?.R?.w ?? 0 });
  }
  if (body && opts.handGoals) {
    const arm = characterDef(el.assetId).arm;
    if (arm) {
      for (const side of ['L', 'R'] as const) {
        const g = opts.handGoals[side];
        if (!g || g.w <= 0) continue;
        // Goal is a grip point (where props attach); the IK places the wrist. Solve,
        // measure the grip error, correct once — the grip lands on the goal.
        const def = characterDef(el.assetId);
        const setArm = (sol: { abduct: number; elbow: number }) => {
          if (side === 'L') {
            body.armLAbduct = sol.abduct;
            body.armLElbow = sol.elbow;
          } else {
            body.armRAbduct = sol.abduct;
            body.armRElbow = sol.elbow;
          }
        };
        // Solve the full goal (grip lands on it: solve, measure the grip error,
        // correct once), then blend from the posed arm. Same bend side: joint
        // space (no IK branch flips mid-blend). Opposite side: the hand travels
        // straight while the elbow swivels across (forearm only foreshortens).
        const L = side === 'L';
        const sw = swivels[side];
        // Solve with the un-foreshortened forearm (a mid-swivel arm is shortened only for drawing).
        if (sw) setArmAngles(body, side, { abduct: L ? body.armLAbduct : body.armRAbduct, elbow: L ? body.armLElbow : body.armRElbow, reach: sw.reach, wrist: sw.wrist });
        const haFrom = sw?.handAngle ?? arm.handAngle?.(side, body);
        const before = { ...body };
        const from = { abduct: L ? body.armLAbduct : body.armRAbduct, elbow: L ? body.armLElbow : body.armRElbow };
        const qFrom = sw ? sw.q : arm.bendSide?.(side, before);
        const wFrom = sw ? sw.W : arm.hand(side, before);
        let target = { x: g.x, y: g.y };
        for (let pass = 0; pass < 2; pass++) {
          setArm(arm.solve(side, body, arm.toArmSpace(body, target)));
          const grip = def.anchors({ body, face: face! })[L ? 'handL' : 'handR'];
          target = { x: target.x + (g.x - grip.x), y: target.y + (g.y - grip.y) };
        }
        if (g.w < 1) {
          const w = g.w;
          const qTo = arm.bendSide?.(side, body);
          if (arm.place && qFrom !== undefined && qTo !== undefined) {
            // Blend hand position + bend coordinate: the hand travels a straight path to the
            // goal (no overshoot past a grip, no detour under the prop). Same bend: the IK
            // branch is fixed (q = ±1, no flips). Opposite bends: the elbow swivels across.
            const b = arm.hand(side, body);
            // Approach from the body side: a hand that starts beyond its grip point
            // (farther from the shoulder) is drawn in first, so it never crosses
            // over the prop to reach its edge. Eased in from w = 0 (no jump).
            let start = wFrom;
            const S = arm.shoulder?.(side, before);
            if (S) {
              const dg = Math.hypot(b.x - S.x, b.y - S.y);
              const df = Math.hypot(wFrom.x - S.x, wFrom.y - S.y);
              const lim = Math.max(0, dg - APPROACH_MARGIN);
              if (df > lim && df > 1e-6) {
                const k = Math.min(1, w / 0.35);
                const pull = 1 - (1 - lim / df) * k * k * (3 - 2 * k);
                start = { x: S.x + (wFrom.x - S.x) * pull, y: S.y + (wFrom.y - S.y) * pull };
              }
            }
            const haTo = arm.handAngle?.(side, body);
            const ha = haFrom !== undefined && haTo !== undefined ? lerpAngleDeg(haFrom, haTo, w) : undefined;
            setArmAngles(body, side, arm.place(side, before, { x: start.x + (b.x - start.x) * w, y: start.y + (b.y - start.y) * w }, qFrom + (qTo - qFrom) * w, ha));
          } else {
            // Rigs without hand-space placement: joint space.
            const to = { abduct: L ? body.armLAbduct : body.armRAbduct, elbow: L ? body.armLElbow : body.armRElbow };
            to.abduct = from.abduct + ((((to.abduct - from.abduct + 540) % 360) + 360) % 360 - 180);
            setArm({ abduct: from.abduct + (to.abduct - from.abduct) * w, elbow: from.elbow + (to.elbow - from.elbow) * w });
          }
        }
      }
    }
  }
  if (body && opts.secondary !== false) applySecondary(el, frame, body);

  const matrix = compose(
    translate(transform.x, transform.y),
    rotate(transform.rotation),
    scale(transform.scaleX, transform.scaleY),
  );
  let vk: SceneElement['variantKeys'][number] | null = null;
  for (const k of el.variantKeys) if (k.frame <= frame && (!vk || k.frame >= vk.frame)) vk = k;
  const variant = vk?.variant ?? null;
  return {
    element: el,
    transform,
    rig: body && face ? { body, face } : null,
    matrix,
    variant,
  };
}

export function evaluateCamera(camera: Camera, frame: number): EvaluatedCamera {
  const b = camera.base;
  const out: EvaluatedCamera = {
    x: sampleTrack(camera.tracks.x, frame, b.x),
    y: sampleTrack(camera.tracks.y, frame, b.y),
    zoom: sampleTrack(camera.tracks.zoom, frame, b.zoom),
    rotation: 0,
  };
  for (const s of camera.shakeClips) {
    const rel = frame - s.startFrame;
    if (rel < 0 || rel > s.durationFrames) continue;
    const env = Math.pow(1 - rel / s.durationFrames, 2) * s.intensity;
    const seed = hashString(s.id);
    out.x += noise1(seed, frame * 0.9) * 14 * env;
    out.y += noise1(seed + 5, frame * 0.9) * 10 * env;
    out.rotation += noise1(seed + 9, frame * 0.6) * 0.6 * env;
  }
  return out;
}

export function cameraMatrix(cam: EvaluatedCamera, width: number, height: number): Mat {
  return compose(
    translate(width / 2, height / 2),
    rotate(cam.rotation),
    scale(cam.zoom),
    translate(-cam.x, -cam.y),
  );
}

/** Gentle ease (max slope 1.5) for releases: a bend reversal during the draw-in is spread over the whole move. */
/** A reaching hand comes at its grip from at least this far inside it (px, toward the shoulder). */
const APPROACH_MARGIN = 18;
const smooth01 = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const easeIO = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Hand-off timing for a receiving attachment (with `reach`):
 *   [start-reach, start)            receiver's hand travels to its grip point on the prop
 *   start                           ownership (and drawing slot) transfers — once
 *   [start, start+contact]          both hands on the prop; the receiver holds still
 *   (start+contact, …+release]      the previous holder's hand lets go and withdraws
 *   (start+contact, …+back]         the receiver draws the prop in (IK weight → pose)
 */
export function handoffWindows(att: Attachment) {
  const reach = att.reach ?? 0;
  const contact = att.contact ?? 0;
  return {
    reach,
    contact,
    back: Math.max(4, Math.round(reach * 0.6)),
    release: Math.max(4, Math.round(contact * 0.8)),
  };
}

/** The attachment holding the prop just before `att` takes it (the giver), if any. */
export function previousHolder(prop: SceneElement, att: Attachment): Attachment | null {
  let best: Attachment | null = null;
  for (const a of prop.attachments) if (a.startFrame < att.startFrame && (!best || a.startFrame >= best.startFrame)) best = a;
  return best;
}

/**
 * Scene-aware evaluation: characters can be influenced by props that are
 * about to be handed to them (attachment `reach`) or that they have just
 * handed over (`contact`). Hands are IK-driven toward their grip points on
 * the prop; bones never stretch (unreachable goals clamp to the arm's
 * workspace — handoff validation reports those). Pure in (scene, frame).
 */
function sceneContext(scene: Scene) {
  const byId = new Map(scene.elements.map((e) => [e.id, e]));
  const props = scene.elements.filter((e) => e.attachments.some((a) => (a.reach ?? 0) > 0));
  const ctxAt = (depth: number): AttachmentContext => ({
    findElement: (id) => byId.get(id),
    evalCharacter: (el, f) => evalCharacter(el, f, depth),
  });
  const propWorld = (prop: SceneElement, atts: Attachment[], f: number, depth: number): Mat => {
    const own = evaluateElement(prop, f);
    const r = atts.length ? evaluateAttachment({ ...prop, attachments: atts }, f, own.transform, own.matrix, ctxAt(depth + 1)) : null;
    return r?.matrix ?? own.matrix;
  };
  const reachGoals = (charEl: SceneElement, f: number, depth: number): EvaluateOptions['handGoals'] => {
    if (depth > 2) return undefined;
    let goals: EvaluateOptions['handGoals'];
    const put = (anchor: Attachment['anchor'], m: Mat, offset: Attachment['offset'], w: number) => {
      const charM = evaluateElement(charEl, f, { secondary: false }).matrix;
      const local = apply(invert(charM), { x: m.e, y: m.f });
      goals = { ...(goals ?? {}), [anchor === 'handL' ? 'L' : 'R']: { x: local.x - offset.x, y: local.y - offset.y, w } };
    };
    for (const prop of props) {
      for (const att of prop.attachments) {
        const { reach, contact, back, release } = handoffWindows(att);
        if (reach <= 0) continue;
        const s = att.startFrame;
        // Receiving hand: reach → contact hold → draw in.
        if (att.targetId === charEl.id && att.anchor !== 'hands' && f >= s - reach && f <= s + contact + back) {
          const pf = Math.min(f, s);
          const earlier = prop.attachments.filter((a) => a.startFrame < s);
          const m = propWorld(prop, earlier, pf, depth);
          const w = f < s ? easeIO((f - (s - reach)) / reach) : f <= s + contact ? 1 : 1 - smooth01((f - s - contact) / back);
          put(att.anchor, m, att.offset, w);
        }
        // Giving hand: stays on its own grip point while both hold, then lets go.
        const giver = contact > 0 ? previousHolder(prop, att) : null;
        if (giver && giver.targetId === charEl.id && giver.anchor !== 'hands' && f > s && f <= s + contact + release) {
          const m = propWorld(prop, prop.attachments.filter((a) => a.startFrame <= s), f, depth);
          const w = f <= s + contact ? 1 : 1 - smooth01((f - s - contact) / release);
          put(giver.anchor, m, giver.offset, w);
        }
      }
    }
    return goals;
  };
  const evalCharacter = (el: SceneElement, f: number, depth = 0): EvaluatedElement =>
    evaluateElement(el, f, props.length ? { handGoals: reachGoals(el, f, depth) } : {});
  return { ctx: ctxAt(0), evalCharacter: (el: SceneElement, f: number) => evalCharacter(el, f, 0) };
}

export function evaluateScene(
  scene: Scene,
  frame: number,
  width: number,
  height: number,
  cameraOverride?: EvaluatedCamera,
): EvaluatedScene {
  const camera = cameraOverride ?? evaluateCamera(scene.camera, frame);
  const sc = sceneContext(scene);
  const elements = [...scene.elements]
    .filter((e) => !e.hidden)
    .sort((a, b) => a.zIndex - b.zIndex)
    .map((e) => {
      const ev = e.kind === 'character' ? sc.evalCharacter(e, frame) : evaluateElement(e, frame);
      if (e.attachments.length === 0) return ev;
      const att = evaluateAttachment(e, frame, ev.transform, ev.matrix, sc.ctx);
      if (!att) return ev;
      return { ...ev, matrix: att.matrix, heldBy: att.held, attachmentPhase: att.phase };
    });
  return { frame, camera, cameraMatrix: cameraMatrix(camera, width, height), elements, sharedHands: sharedHands(scene, frame) };
}
