/**
 * Prop ↔ character attachment (pure, deterministic).
 *
 * Phases of one attachment:
 *   grab    [start-grabFrames, start)  prop flies from its own transform into the hand on a small arc
 *   held    [start, end)               prop rides the character's hand anchor (drawn in the hand slot)
 *   release [end, …)                   per `release`:
 *       toss  – continues with the hand's velocity at release, then falls like paper
 *       drop  – falls from the release point (no inherited velocity)
 *       stay  – freezes where it was released
 *       none  – returns to its own keyframed transform
 *
 * Every phase is a function of (scene data, frame) only, so scrubbing in any
 * direction gives identical results, and the release transform equals the
 * held transform at the release frame (no jumps).
 */
import { characterDef } from '@/characters/definitions';
import type { Attachment, SceneElement, Transform } from '@/types/project';
import { compose, multiply, rotate, scale, translate, type Mat } from '@/utils/matrix';
import { easings } from './easing';
import { hashString } from './random';

export interface Pose2D {
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
}

export interface AttachmentResult {
  /** Prop local → world. */
  matrix: Mat;
  /** Present while held: prop local → character local (render inside the hand slot). */
  held?: { targetId: string; local: Mat };
  phase: 'grab' | 'held' | 'released';
}

export const decompose = (m: Mat): Pose2D => {
  const sx = Math.hypot(m.a, m.b);
  const det = m.a * m.d - m.b * m.c;
  return { x: m.e, y: m.f, rotation: (Math.atan2(m.b, m.a) * 180) / Math.PI, scaleX: sx, scaleY: sx === 0 ? 0 : det / sx };
};

export const composePose = (p: Pose2D): Mat => compose(translate(p.x, p.y), rotate(p.rotation), scale(p.scaleX, p.scaleY));

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpAngle = (a: number, b: number, t: number) => {
  let d = ((b - a + 540) % 360) - 180;
  if (d < -180) d += 360;
  return a + d * t;
};

/** Active attachment: the latest one whose grab phase has begun. */
export function activeAttachment(el: SceneElement, frame: number): Attachment | null {
  let best: Attachment | null = null;
  for (const a of el.attachments) {
    if (frame >= a.startFrame - a.grabFrames && (!best || a.startFrame >= best.startFrame)) best = a;
  }
  return best;
}

export interface AttachmentContext {
  findElement: (id: string) => SceneElement | undefined;
  /** Evaluate a character element at an arbitrary frame (matrix + rig). */
  evalCharacter: (el: SceneElement, frame: number) => { matrix: Mat; rig: import('@/characters/rig').RigState | null; transform: Transform };
}

/** Prop local → character local while held at `frame`. */
function heldLocal(att: Attachment, target: SceneElement, frame: number, own: Transform, ctx: AttachmentContext, baseRotation = 0) {
  const ev = ctx.evalCharacter(target, frame);
  if (!ev.rig) return null;
  const a = characterDef(target.assetId).anchors(ev.rig)[att.anchor];
  // The prop's own keyed rotation (relative to its base) swings it around the grip point.
  const swing = own.rotation - baseRotation;
  const local = compose(
    translate(a.x, a.y),
    rotate(att.orient === 'hand' ? a.rotation : 0),
    rotate(swing),
    translate(att.offset.x, att.offset.y),
    rotate(att.offset.rotation),
    scale(own.scaleX, own.scaleY),
  );
  return { local, world: multiply(ev.matrix, local), charY: ev.transform.y };
}

const TERMINAL = 7.5; // px / frame — paper falls slowly
const MAX_TOSS = 9; // px / frame
const SWING_W = 0.2; // rad / frame → ~31-frame pendulum period
const SWING_A = 30; // px glide amplitude
const DRAG = 6; // frames for inherited momentum to bleed off
const TAU = 5; // frames to reach terminal speed

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Falling-leaf model (closed form, deterministic) for a released sheet.
 *
 * - Inherited hand momentum decays under drag (a short pop/arc).
 * - Then a pendulum glide: x = A·env·sin(ωt+φ); the sheet tilts toward its
 *   direction of travel (rotation ∝ cos(ωt+φ) ∝ dx/dt).
 * - Descent speed y' = vt·(1 + 0.45·cos 2(ωt+φ)): slow at the ends of each
 *   swing, fast through the middle.
 * - Slight foreshortening (scaleY) at swing extremes as it turns.
 * - Landing: short slide in the glide direction, a 2–3 px settle, rotation
 *   eases to a small resting angle (no flips), and it flattens (scaleY → 0.38).
 */
export function fallPose(start: Pose2D, v0: { x: number; y: number; r: number }, dt: number, floorY: number, seed: number): Pose2D {
  const phase = (seed % 628) / 100;
  const env = (t: number) => smooth(3, 14, t) * Math.exp(-t / 120);
  const xAt = (t: number) => start.x + v0.x * DRAG * (1 - Math.exp(-t / DRAG)) + SWING_A * env(t) * (Math.sin(SWING_W * t + phase) - Math.sin(phase));
  const yAt = (t: number) => {
    const mom = v0.y * DRAG * (1 - Math.exp(-t / DRAG));
    const fall = TERMINAL * (t - TAU * (1 - Math.exp(-t / TAU)));
    const mod = (TERMINAL * 0.45 * (Math.sin(2 * (SWING_W * t + phase)) - Math.sin(2 * phase))) / (2 * SWING_W);
    return start.y + mom + fall + mod * env(t);
  };
  const rAt = (t: number) => start.rotation * Math.exp(-t / 8) + v0.r * 4 * (1 - Math.exp(-t / 4)) + 26 * env(t) * Math.cos(SWING_W * t + phase);
  const sAt = (t: number) => start.scaleY * (1 - 0.14 * env(t) * Math.abs(Math.sin(SWING_W * t + phase)));

  let land = Infinity;
  if (yAt(0) >= floorY) land = 0;
  else for (let t = 1; t < 600; t++) if (yAt(t) >= floorY) { land = t; break; }
  if (dt < land) return { x: xAt(dt), y: yAt(dt), rotation: rAt(dt), scaleX: start.scaleX, scaleY: sAt(dt) };

  const u = dt - land;
  const vx = land > 0 ? xAt(land) - xAt(land - 1) : 0;
  // Slide decays and comes to a complete stop (no endless creep).
  const slide = Math.max(-25, Math.min(25, vx * 3)) * easings.easeOut(Math.min(1, u / 8));
  const k = easings.easeOut(Math.min(1, u / 6));
  const rl = ((rAt(land) + 540) % 360) - 180;
  const rest = Math.max(-8, Math.min(8, rl));
  return {
    x: xAt(land) + slide,
    y: floorY - 2.5 * Math.sin(Math.PI * Math.min(1, u / 5)),
    rotation: lerp(rl, rest, k),
    scaleX: start.scaleX,
    scaleY: lerp(sAt(land), start.scaleY * 0.38, k),
  };
}

export function evaluateAttachment(el: SceneElement, frame: number, own: Transform, ownMatrix: Mat, ctx: AttachmentContext): AttachmentResult | null {
  const att = activeAttachment(el, frame);
  if (!att) return null;
  const target = ctx.findElement(att.targetId);
  if (!target || target.kind !== 'character') return null;

  if (frame < att.startFrame) {
    // Grab: fly from own transform into the hand, with a small arc.
    const h = heldLocal(att, target, frame, own, ctx, el.base.rotation);
    if (!h) return null;
    // Hand-off: start from wherever an earlier attachment has the prop right now
    // (e.g. right hand → both hands), otherwise from the prop's own transform.
    const earlier = el.attachments.filter((a) => a.startFrame < att.startFrame);
    const prev = earlier.length ? evaluateAttachment({ ...el, attachments: earlier }, frame, own, ownMatrix, ctx) : null;
    const from = decompose(prev?.matrix ?? ownMatrix);
    const to = decompose(h.world);
    const t = easings.easeInOut((frame - (att.startFrame - att.grabFrames)) / Math.max(1, att.grabFrames));
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const p: Pose2D = {
      x: lerp(from.x, to.x, t),
      y: lerp(from.y, to.y, t) - Math.sin(Math.PI * t) * Math.min(90, dist * 0.28),
      rotation: lerpAngle(from.rotation, to.rotation, t),
      scaleX: lerp(from.scaleX, to.scaleX, t),
      scaleY: lerp(from.scaleY, to.scaleY, t),
    };
    return { matrix: composePose(p), phase: 'grab' };
  }

  if (frame < att.endFrame) {
    const h = heldLocal(att, target, frame, own, ctx, el.base.rotation);
    if (!h) return null;
    return { matrix: h.world, held: { targetId: target.id, local: h.local }, phase: 'held' };
  }

  if (att.release === 'none') return null;
  const atRelease = heldLocal(att, target, att.endFrame, own, ctx, el.base.rotation);
  if (!atRelease) return null;
  const start = decompose(atRelease.world);
  if (att.release === 'stay') return { matrix: atRelease.world, phase: 'released' };
  let v0 = { x: 0, y: 0, r: 0 };
  if (att.release === 'toss') {
    const prev = heldLocal(att, target, Math.max(0, att.endFrame - 1), own, ctx, el.base.rotation);
    if (prev) {
      const p = decompose(prev.world);
      // Inherit the hand's motion, damped and clamped so fast takes don't fling props off screen.
      const vx = (start.x - p.x) * 0.5;
      const vy = (start.y - p.y) * 0.5;
      const m = Math.hypot(vx, vy);
      const k = m > MAX_TOSS ? MAX_TOSS / m : 1;
      v0 = { x: vx * k, y: vy * k, r: Math.max(-6, Math.min(6, start.rotation - p.rotation)) };
    }
  }
  const floorY = atRelease.charY + 14;
  const pose = fallPose(start, v0, frame - att.endFrame, floorY, hashString(att.id));
  return { matrix: composePose(pose), phase: 'released' };
}
