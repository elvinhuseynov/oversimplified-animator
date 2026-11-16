/**
 * Hand-off validation (read-only). For every attachment that takes a prop
 * from another character with `reach`, measure what the audience will see
 * around the transfer and flag what breaks believability:
 *
 *  - arm extension of giver and receiver (strained / unreachable reaches);
 *  - spine lean of both (over-leaning to reach instead of stepping closer);
 *  - receiver's grip vs its contact point at the transfer (a gap = a pop);
 *  - giver's grip staying on the prop while both hold (`contact`);
 *  - the two contact points being distinct (hands on opposite ends);
 *  - prop continuity (no jump at the transfer frame).
 *
 * It never moves anything: saved projects are only measured. Fixes belong in
 * the scene data (step closer, re-time) — see the messenger demo.
 */
import { characterDef } from '@/characters/definitions';
import { ARM_COMFORT_EXTENSION } from '@/characters/fieldOfficer/geometry';
import { PROP_GRIPS } from '@/scenes/props/grips';
import type { Attachment, Scene, SceneElement } from '@/types/project';
import { apply } from '@/utils/matrix';
import { evaluateScene, handoffWindows, previousHolder } from './evaluate';

export const HANDOFF_LIMITS = {
  /** Comfortable arm extension (fraction of rest length). */
  extension: ARM_COMFORT_EXTENSION,
  /** Max |hip + chest lean| (deg) during a hand-off. */
  spineLean: 10,
  /** Grip-to-contact error (px) at transfer / while both hold. */
  contactError: 3,
  /** Hands must hold points at least this fraction of the prop's width apart. */
  gripSpacing: 0.45,
  /** Prop speed spike at the transfer (px/frame above its surrounding motion). */
  jump: 4,
} as const;

export interface HandoffReport {
  propId: string;
  attachmentId: string;
  frame: number;
  giverId: string;
  receiverId: string;
  giverExtension: number;
  receiverExtension: number;
  giverLean: number;
  receiverLean: number;
  /** Receiver grip ↔ its contact point on the prop, the frame before transfer (px). */
  receiverError: number;
  /** Max giver grip ↔ its contact point while both hold (px). */
  giverError: number;
  /** Distance between the two grips at the transfer (px). */
  gripGap: number;
  /** Prop movement at the transfer minus its surrounding motion (px). */
  jump: number;
  issues: string[];
}

type Ev = ReturnType<typeof evaluateScene>['elements'][number];

const gripWorld = (ev: Ev, anchor: Attachment['anchor']) => {
  const a = characterDef(ev.element.assetId).anchors(ev.rig!)[anchor];
  return apply(ev.matrix, { x: a.x, y: a.y });
};
/** Where `att`'s grip should be on the prop right now (world): prop origin minus its offset. */
const contactWorld = (holder: Ev, prop: Ev, att: Attachment) => {
  const o = apply(holder.matrix, { x: 0, y: 0 });
  const off = apply(holder.matrix, { x: att.offset.x, y: att.offset.y });
  return { x: prop.matrix.e - (off.x - o.x), y: prop.matrix.f - (off.y - o.y) };
};
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

function analyze(scene: Scene, prop: SceneElement, att: Attachment, giver: Attachment): HandoffReport {
  const { reach, contact } = handoffWindows(att);
  const s = att.startFrame;
  const at = (f: number) => {
    const ev = evaluateScene(scene, f, 1920, 1080).elements;
    const by = (id: string) => ev.find((e) => e.element.id === id)!;
    return { g: by(giver.targetId), r: by(att.targetId), p: by(prop.id) };
  };
  const ext = (e: Ev, anchor: Attachment['anchor']) => {
    const x = characterDef(e.element.assetId).arm?.extension;
    return x && anchor !== 'hands' ? x(anchor === 'handL' ? 'L' : 'R', e.rig!.body) : 0;
  };
  const lean = (e: Ev) => Math.abs(e.rig!.body.torsoLean + e.rig!.body.chestLean);

  let giverExtension = 0;
  let receiverExtension = 0;
  let giverLean = 0;
  let receiverLean = 0;
  let giverError = 0;
  // Arms are judged while they work the prop (end of the reach through the
  // contact hold) — an arm hanging straight at the side earlier is not strain.
  const working = s - Math.ceil(reach / 4);
  for (let f = s - reach; f <= s + contact; f++) {
    const { g, r, p } = at(f);
    if (f >= working) {
      giverExtension = Math.max(giverExtension, ext(g, giver.anchor));
      receiverExtension = Math.max(receiverExtension, ext(r, att.anchor));
    }
    giverLean = Math.max(giverLean, lean(g));
    receiverLean = Math.max(receiverLean, lean(r));
    if (f >= s && contact > 0 && giver.anchor !== 'hands') giverError = Math.max(giverError, dist(gripWorld(g, giver.anchor), contactWorld(g, p, giver)));
  }
  const before = at(s - 1);
  const now = at(s);
  const receiverError = dist(gripWorld(before.r, att.anchor), contactWorld(before.r, before.p, att));
  const gripGap = giver.anchor === 'hands' || att.anchor === 'hands' ? Infinity : dist(gripWorld(now.g, giver.anchor), gripWorld(now.r, att.anchor));
  const pos = (f: number) => {
    const p = at(f).p.matrix;
    return { x: p.e, y: p.f };
  };
  const step = (f: number) => dist(pos(f), pos(f - 1));
  const jump = step(s) - Math.max(step(s - 1), step(s + 1));

  const issues: string[] = [];
  const L = HANDOFF_LIMITS;
  if (giverExtension > L.extension) issues.push(`giver arm strained (${(giverExtension * 100).toFixed(0)}% extension) — move the characters closer`);
  if (receiverExtension > L.extension) issues.push(`receiver arm strained (${(receiverExtension * 100).toFixed(0)}% extension) — move the characters closer`);
  if (giverLean > L.spineLean) issues.push(`giver leans ${giverLean.toFixed(1)}°`);
  if (receiverLean > L.spineLean) issues.push(`receiver leans ${receiverLean.toFixed(1)}°`);
  if (receiverError > L.contactError) issues.push(`receiver's hand misses its grip by ${receiverError.toFixed(1)} px at the transfer (unreachable?)`);
  if (giverError > L.contactError) issues.push(`giver's hand leaves the prop while both hold (${giverError.toFixed(1)} px)`);
  const w = PROP_GRIPS[prop.assetId]?.width;
  if (w && gripGap < w * prop.base.scaleX * L.gripSpacing) issues.push(`hands overlap on the prop (grips ${gripGap.toFixed(0)} px apart)`);
  if (jump > L.jump) issues.push(`prop jumps ${jump.toFixed(1)} px at the transfer`);

  return {
    propId: prop.id,
    attachmentId: att.id,
    frame: s,
    giverId: giver.targetId,
    receiverId: att.targetId,
    giverExtension,
    receiverExtension,
    giverLean,
    receiverLean,
    receiverError,
    giverError,
    gripGap,
    jump,
    issues,
  };
}

/** Validate every character → character hand-off in a scene. */
export function validateHandoffs(scene: Scene): HandoffReport[] {
  const out: HandoffReport[] = [];
  for (const prop of scene.elements) {
    for (const att of prop.attachments) {
      if ((att.reach ?? 0) <= 0) continue;
      const giver = previousHolder(prop, att);
      if (!giver || giver.targetId === att.targetId) continue;
      out.push(analyze(scene, prop, att, giver));
    }
  }
  return out;
}
