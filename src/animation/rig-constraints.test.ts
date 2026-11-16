/**
 * Anatomical constraints, balance, hand-off validation and prop continuity —
 * the reusable systems behind the hand-off regression fix.
 */
import { describe, expect, it } from 'vitest';
import { applyBalance, BALANCE, softLimit } from '@/characters/balance';
import { forearmLength } from '@/characters/concepts/kit';
import { characterDef } from '@/characters/definitions';
import {
  ARM_COMFORT_EXTENSION,
  ARM_MAX_EXTENSION,
  FIELD_OFFICER_POSES,
  fieldOfficerBendSide,
  fieldOfficerGeometry,
  fieldOfficerHand,
  MESSENGER_POSES,
  placeFieldOfficerArm,
  solveFieldOfficerArm,
} from '@/characters/fieldOfficer/geometry';
import { GENERAL_SPEC, MESSENGER_SPEC, type FieldSketchSpec } from '@/characters/fieldOfficer/spec';
import { DEFAULT_BODY, mirrorBody, type BodyState } from '@/characters/rig';
import { createActingDemoScene } from '@/projects/demoActing';
import { BEATS, createMessengerScene, HANDOFF_STAGE } from '@/projects/demoMessenger';
import { createDemoScene } from '@/projects/demoProject';
import { apply } from '@/utils/matrix';
import { evaluateScene, sharedHands } from './evaluate';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { SceneRenderer } from '@/scenes/SceneRenderer';
import { PROP_GRIPS } from '@/scenes/props/grips';
import { validateHandoffs } from './handoff';

const len = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const SPECS: [string, FieldSketchSpec][] = [
  ['General', GENERAL_SPEC],
  ['Messenger', MESSENGER_SPEC],
];
const withArm = (b: BodyState, side: 'L' | 'R', v: { abduct: number; elbow: number; reach?: number; wrist?: number }): BodyState =>
  side === 'L'
    ? { ...b, armLAbduct: v.abduct, armLElbow: v.elbow, armLReach: v.reach ?? b.armLReach, armLWrist: v.wrist ?? b.armLWrist }
    : { ...b, armRAbduct: v.abduct, armRElbow: v.elbow, armRReach: v.reach ?? b.armRReach, armRWrist: v.wrist ?? b.armRWrist };
const arm = (b: BodyState, side: 'L' | 'R', spec: FieldSketchSpec) => (side === 'L' ? fieldOfficerGeometry(b, spec).armL : fieldOfficerGeometry(b, spec).armR);

describe('arm IK: bones never stretch', () => {
  it('keeps both bone lengths under extreme targets (max length = upper + fore)', () => {
    for (const [, spec] of SPECS) {
      for (const side of ['L', 'R'] as const) {
        for (let ang = 0; ang < 360; ang += 15) {
          for (const r of [0, 10, 60, 150, 300, 2000, 1e5]) {
            const S = arm(DEFAULT_BODY, side, spec).S;
            const t = { x: S.x + Math.cos((ang * Math.PI) / 180) * r, y: S.y + Math.sin((ang * Math.PI) / 180) * r };
            const sol = solveFieldOfficerArm(side, DEFAULT_BODY, t, spec);
            const a = arm(withArm(DEFAULT_BODY, side, sol), side, spec);
            expect(len(a.S, a.E)).toBeCloseTo(spec.upperArm, 6);
            expect(len(a.E, a.W)).toBeLessThanOrEqual(spec.foreArm + 1e-6);
            expect(len(a.S, a.W)).toBeLessThanOrEqual((spec.upperArm + spec.foreArm) * ARM_MAX_EXTENSION + 1e-6);
          }
        }
      }
    }
  });

  it('a stretch value (reach > 1) never lengthens the forearm', () => {
    for (const reach of [1, 1.1, 1.55, 3, 10]) expect(forearmLength(100, reach)).toBeLessThanOrEqual(100);
    const b = { ...FIELD_OFFICER_POSES.crossedArms };
    const a = arm(b, 'L', GENERAL_SPEC);
    expect(len(a.E, a.W)).toBeLessThanOrEqual(GENERAL_SPEC.foreArm + 1e-9);
  });

  it('clamps an unreachable target onto the workspace along the shoulder→target line', () => {
    for (const [, spec] of SPECS) {
      const S = arm(DEFAULT_BODY, 'R', spec).S;
      const far = { x: S.x + 900, y: S.y + 300 };
      const sol = solveFieldOfficerArm('R', DEFAULT_BODY, far, spec);
      expect(sol.reachable).toBe(false);
      expect(sol.requested).toBeGreaterThan(1);
      expect(sol.extension).toBeLessThanOrEqual(ARM_MAX_EXTENSION + 1e-9);
      const W = arm(withArm(DEFAULT_BODY, 'R', sol), 'R', spec).W;
      // The hand points at the target and stops short — direction preserved.
      const cross = (W.x - S.x) * (far.y - S.y) - (W.y - S.y) * (far.x - S.x);
      expect(Math.abs(cross) / (len(W, S) * len(far, S))).toBeLessThan(1e-6);
      // Reachable targets are hit exactly.
      const near = { x: S.x + 80, y: S.y + 90 };
      const ok = solveFieldOfficerArm('R', DEFAULT_BODY, near, spec);
      expect(ok.reachable).toBe(true);
      expect(len(arm(withArm(DEFAULT_BODY, 'R', ok), 'R', spec).W, near)).toBeLessThan(1e-6);
    }
  });

  it('elbow stays bent, hangs low and moves continuously as a target sweeps out from the body', () => {
    for (const [, spec] of SPECS) {
      const b = mirrorBody(FIELD_OFFICER_POSES.receive); // left arm reaching
      const S = arm(b, 'L', spec).S;
      let prevE: { x: number; y: number } | null = null;
      for (let i = 0; i <= 120; i++) {
        // Out to the side, from a tucked hand to (and beyond) full reach, below shoulder height.
        const t = { x: S.x - 50 - i * 2.4, y: S.y + 90 - i * 0.3 };
        const a = arm(withArm(b, 'L', solveFieldOfficerArm('L', b, t, spec)), 'L', spec);
        // Elbow on the low/outer side of the shoulder→hand line (no raised "chicken wing").
        const dl = len(a.S, a.W);
        const nx = -(a.W.y - a.S.y) / dl; // upper normal of the line (left arm: out = −x)
        const ny = (a.W.x - a.S.x) / dl;
        expect((a.E.x - a.S.x) * nx + (a.E.y - a.S.y) * ny).toBeLessThan(1);
        if (prevE) expect(len(a.E, prevE)).toBeLessThan(12); // small target step → small elbow step: no flips
        prevE = a.E;
        expect(len(a.S, a.W) / (spec.upperArm + spec.foreArm)).toBeLessThanOrEqual(ARM_MAX_EXTENSION + 1e-9);
      }
    }
  });

  it('elbow swivel (bend reversal) keeps the upper arm, shortens the forearm only, and hits both poses', () => {
    for (const [, spec] of SPECS) {
      const b = { ...DEFAULT_BODY };
      const S = arm(b, 'L', spec).S;
      const target = { x: S.x - 60, y: S.y + 150 };
      const ends = [1, -1].map((q) => arm(withArm(b, 'L', placeFieldOfficerArm('L', b, target, q, spec)), 'L', spec));
      expect(fieldOfficerBendSide('L', withArm(b, 'L', placeFieldOfficerArm('L', b, target, 1, spec)), spec)).not.toBe(
        fieldOfficerBendSide('L', withArm(b, 'L', placeFieldOfficerArm('L', b, target, -1, spec)), spec),
      );
      for (const e of ends) expect(len(e.E, e.W)).toBeCloseTo(spec.foreArm, 4);
      for (let q = -1; q <= 1.0001; q += 0.05) {
        const a = arm(withArm(b, 'L', placeFieldOfficerArm('L', b, target, q, spec)), 'L', spec);
        expect(len(a.S, a.E)).toBeCloseTo(spec.upperArm, 6);
        expect(len(a.E, a.W)).toBeLessThanOrEqual(spec.foreArm + 1e-6);
        expect(len(a.W, target)).toBeLessThan(1.5); // the hand stays on its path
      }
    }
  });
});

describe('arm pose transitions', () => {
  it('a bend reversal (forearm forward → across the chest) never drops the hand or lengthens the forearm', () => {
    // The General's draw-in after the hand-off: 'receive' (mirrored) → 'holdReport'.
    const s = createMessengerScene();
    const g = s.elements.find((e) => e.id === 'el_general')!;
    const solo = { ...s, elements: [{ ...g, clips: [] }] };
    const from = BEATS.handoff + HANDOFF_STAGE.contact;
    const hy = (f: number) => {
      const e = evaluateScene(solo, f, 1920, 1080).elements[0]!;
      const a = fieldOfficerGeometry(e.rig!.body, GENERAL_SPEC).armL;
      expect(len(a.E, a.W)).toBeLessThanOrEqual(GENERAL_SPEC.foreArm + 1e-6);
      return apply(e.matrix, characterDef('char.colonel').anchors(e.rig!).handL);
    };
    const start = hy(from);
    const end = hy(from + 20);
    let prev = start;
    for (let f = from; f <= from + 20; f++) {
      const p = hy(f);
      expect(p.y).toBeLessThan(Math.max(start.y, end.y) + 40); // no dip toward the belt
      expect(len(p, prev)).toBeLessThan(30); // continuous
      prev = p;
    }
  });
});

describe('body balance', () => {
  it('limits total spine lean and caps the hip hinge (big leans bend through the chest)', () => {
    expect(softLimit(4, 9, 13)).toBe(4);
    expect(Math.abs(softLimit(80, 9, 13))).toBeLessThan(13);
    const b = { ...DEFAULT_BODY, torsoLean: 25, chestLean: 15 };
    applyBalance(b, { torso: 232 });
    expect(b.torsoLean + b.chestLean).toBeLessThan(BALANCE.spineMax);
    expect(b.torsoLean).toBeLessThan(BALANCE.hipMax);
    expect(b.chestLean).toBeGreaterThan(0);
  });
  it('counter-moves: pelvis shifts against the lean, head counter-tilts; small leans untouched', () => {
    for (const sgn of [1, -1]) {
      const b = { ...DEFAULT_BODY, torsoLean: 8 * sgn, chestLean: 6 * sgn };
      applyBalance(b, { torso: 232 });
      expect(Math.sign(b.hipShift)).toBe(-sgn);
      expect(Math.sign(b.headTilt)).toBe(-sgn);
    }
    const small = { ...DEFAULT_BODY, torsoLean: 1.5, chestLean: 1 };
    applyBalance(small, { torso: 232 });
    expect(small).toEqual({ ...DEFAULT_BODY, torsoLean: 1.5, chestLean: 1 });
  });
  it('the reaching shoulder protracts and the free arm opens (only while an IK reach is active)', () => {
    const b = { ...DEFAULT_BODY };
    applyBalance(b, { torso: 232 }, { L: 1 });
    expect(b.shoulderL).toBeGreaterThan(0);
    expect(b.armRAbduct).toBeGreaterThan(DEFAULT_BODY.armRAbduct);
  });
  it('the legacy v1 rig has no balance pass (old projects render as before)', () => {
    expect(characterDef('char.officer').balance).toBeUndefined();
  });
});

describe('hand-off validation', () => {
  it('passes both hand-offs of the corrected demo', () => {
    const reports = validateHandoffs(createMessengerScene());
    expect(reports.map((r) => r.attachmentId)).toEqual(['da_take', 'da_back']);
    for (const r of reports) {
      expect(r.issues).toEqual([]);
      expect(r.giverExtension).toBeLessThanOrEqual(ARM_COMFORT_EXTENSION);
      expect(r.receiverExtension).toBeLessThanOrEqual(ARM_COMFORT_EXTENSION);
      expect(r.giverLean).toBeLessThan(8);
      expect(r.receiverLean).toBeLessThan(8);
      expect(r.receiverError).toBeLessThan(3);
      expect(r.giverError).toBeLessThan(3);
    }
  });

  it('flags characters staged too far apart — and never moves them', () => {
    const s = createMessengerScene();
    s.elements.find((e) => e.id === 'el_messenger')!.tracks.x!.find((k) => k.id === 'mx6')!.value = 640;
    const before = JSON.stringify(s);
    const [take] = validateHandoffs(s);
    expect(JSON.stringify(s)).toBe(before); // read-only
    expect(take!.issues.some((i) => /strained|misses/.test(i))).toBe(true);
    expect(take!.receiverError).toBeGreaterThan(3); // the unreachable hand stops short — no stretching
  });

  it('flags hands piled onto the same spot of the prop', () => {
    const s = createMessengerScene();
    const d = s.elements.find((e) => e.id === 'el_dispatch')!;
    const offer = d.attachments.find((a) => a.id === 'da_offer')!;
    d.attachments.find((a) => a.id === 'da_take')!.offset = { ...offer.offset };
    expect(validateHandoffs(s)[0]!.issues.some((i) => /overlap/.test(i))).toBe(true);
  });
});

describe('prop hand-off continuity', () => {
  const scene = createMessengerScene();
  const ev = (f: number) => evaluateScene(scene, f, 1920, 1080).elements;
  const holder = (f: number) => ev(f).find((e) => e.element.id === 'el_dispatch')!.heldBy?.targetId ?? null;

  it('ownership switches exactly once per hand-off (no gap, no double owner)', () => {
    for (const [s, from, to] of [
      [BEATS.handoff, 'el_messenger', 'el_general'],
      [BEATS.handBack, 'el_general', 'el_messenger'],
    ] as const) {
      // Through the reach, contact and release windows (later re-grips into both hands are not hand-offs).
      const seq = Array.from({ length: 34 }, (_, i) => holder(s - 20 + i));
      expect(seq.every((h) => h !== null)).toBe(true);
      const switches = seq.filter((h, i) => i > 0 && h !== seq[i - 1]).length;
      expect(switches).toBe(1);
      expect(seq[19]).toBe(from);
      expect(seq[20]).toBe(to);
    }
  });

  it('the receiver holds before the giver lets go: both hands on their contact points through the contact window', () => {
    for (const [s, contact, giver, gAnchor, gAtt] of [
      [BEATS.handoff, HANDOFF_STAGE.contact, 'el_messenger', 'handR', 'da_offer'],
      [BEATS.handBack, HANDOFF_STAGE.backContact, 'el_general', 'handL', 'da_present'],
    ] as const) {
      for (let f = s; f <= s + contact; f++) {
        const e = ev(f);
        const g = e.find((x) => x.element.id === giver)!;
        const d = e.find((x) => x.element.id === 'el_dispatch')!;
        const off = d.element.attachments.find((a) => a.id === gAtt)!.offset;
        const h = apply(g.matrix, characterDef(g.element.assetId).anchors(g.rig!)[gAnchor]);
        const o = apply(g.matrix, off);
        expect(len(h, { x: d.matrix.e - (o.x - g.matrix.e), y: d.matrix.f - (o.y - g.matrix.f) })).toBeLessThan(3);
      }
      // …and after the release window the giver's hand has left the prop.
      const later = ev(s + contact + 12);
      const g = later.find((x) => x.element.id === giver)!;
      const d = later.find((x) => x.element.id === 'el_dispatch')!;
      expect(len(apply(g.matrix, characterDef(g.element.assetId).anchors(g.rig!)[gAnchor]), { x: d.matrix.e, y: d.matrix.f })).toBeGreaterThan(40);
    }
  });

  it('the prop never teleports around a hand-off and is drawn in after release', () => {
    for (const s of [BEATS.handoff, BEATS.handBack]) {
      let prev: { x: number; y: number } | null = null;
      for (let f = s - 30; f <= s + 30; f++) {
        const d = ev(f).find((x) => x.element.id === 'el_dispatch')!;
        const p = { x: d.matrix.e, y: d.matrix.f };
        if (prev) expect(len(p, prev)).toBeLessThan(36);
        prev = p;
      }
    }
  });

  it('scrubbing backward through both hand-offs reproduces forward playback exactly', () => {
    for (const s of [BEATS.handoff, BEATS.handBack]) {
      const frames = Array.from({ length: 50 }, (_, i) => s - 25 + i);
      const fwd = frames.map((f) => JSON.stringify(evaluateScene(scene, f, 1920, 1080)));
      const back = [...frames].reverse().map((f) => JSON.stringify(evaluateScene(scene, f, 1920, 1080))).reverse();
      frames.forEach((_, i) => expect(back[i]).toBe(fwd[i]));
    }
  });
});

describe('existing animation regression', () => {
  it('poses of the 12-second demos never reverse a bend (no swivels introduced into old scenes)', () => {
    for (const scene of [createDemoScene(), createActingDemoScene()]) {
      const officer = scene.elements.find((e) => e.kind === 'character')!;
      const lib = characterDef(officer.assetId).poses;
      const keys = [...officer.poseKeys].sort((a, b) => a.frame - b.frame);
      for (let i = 1; i < keys.length; i++) {
        for (const side of ['L', 'R'] as const) {
          const e0 = lib[keys[i - 1]!.pose][side === 'L' ? 'armLElbow' : 'armRElbow'];
          const e1 = lib[keys[i]!.pose][side === 'L' ? 'armLElbow' : 'armRElbow'];
          expect(e0 * e1).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('old demos keep props in hands, arms at fixed length and leans within balance limits', () => {
    for (const scene of [createDemoScene(), createActingDemoScene()]) {
      for (let f = 0; f < scene.durationInFrames; f += 4) {
        const e = evaluateScene(scene, f, 1920, 1080).elements.find((x) => x.element.kind === 'character')!;
        const b = e.rig!.body;
        expect(Math.abs(b.torsoLean + b.chestLean)).toBeLessThan(BALANCE.spineMax);
        for (const side of ['L', 'R'] as const) {
          const a = arm(b, side, GENERAL_SPEC);
          expect(len(a.S, a.E)).toBeCloseTo(GENERAL_SPEC.upperArm, 6);
          expect(len(a.E, a.W)).toBeLessThanOrEqual(GENERAL_SPEC.foreArm + 1e-6);
        }
      }
    }
  });

  it('every Field Sketch pose is reproduced exactly by the IK (no hidden branch flips)', () => {
    for (const [lib, spec] of [
      [FIELD_OFFICER_POSES, GENERAL_SPEC],
      [MESSENGER_POSES, MESSENGER_SPEC],
    ] as const) {
      for (const b of Object.values(lib)) {
        for (const side of ['L', 'R'] as const) {
          const W = fieldOfficerHand(side, b, spec);
          const S = arm(b, side, spec).S;
          if (len(S, W) / (spec.upperArm + spec.foreArm) > 0.95) continue; // near-straight arms are clamped by design
          const a = arm(withArm(b, side, solveFieldOfficerArm(side, b, W, spec)), side, spec);
          expect(len(a.W, W)).toBeLessThan(0.5);
        }
      }
    }
  });
});

describe('two hands on one prop: contact points and draw order', () => {
  const scene = createMessengerScene();
  it('grip points sit on the paper edge (heel of the hand outside, fingers behind, thumb in front)', () => {
    const g = PROP_GRIPS['prop.report']!.points;
    // Sealed envelope edges at mid-height: x ≈ −48 / +50; open sheet sides at y −46: x ≈ ±40.5.
    expect(Math.abs(g.left!.x + 48)).toBeLessThan(1.5);
    expect(Math.abs(g.right!.x - 50)).toBeLessThan(1.5);
    expect(Math.abs(Math.abs(g.sheetLeft!.x) - 40.5)).toBeLessThan(1.5);
  });

  it('the non-owner hand is drawn split around the prop exactly while it grips it', () => {
    const s = BEATS.handoff;
    expect(sharedHands(scene, s - 1)).toEqual([]);
    expect(sharedHands(scene, s)).toEqual([{ propId: 'el_dispatch', ownerId: 'el_general', characterId: 'el_messenger', side: 'R' }]);
    expect(sharedHands(scene, s + HANDOFF_STAGE.contact)).toHaveLength(1);
    expect(sharedHands(scene, s + 40)).toEqual([]);
    const b = BEATS.handBack;
    expect(sharedHands(scene, b + 1)).toEqual([{ propId: 'el_dispatch', ownerId: 'el_messenger', characterId: 'el_general', side: 'L' }]);
  });

  it('in the contact window the prop is drawn once, between the shared hand\'s palm and thumb', () => {
    const html = renderToStaticMarkup(createElement(SceneRenderer, { scene, frame: BEATS.handoff + 3, width: 1920, height: 1080 }));
    expect(html.match(/data-element-id="el_dispatch"/g)?.length).toBe(1);
    // The General's group (owner) contains: Messenger palm → dispatch → Messenger thumb.
    const general = html.slice(html.indexOf('data-element-id="el_general"'), html.indexOf('data-element-id="el_desk"'));
    const prop = general.indexOf('data-element-id="el_dispatch"');
    const skin = MESSENGER_SPEC.colors.glove;
    expect(general.lastIndexOf(skin, prop)).toBeGreaterThan(0); // palm before (behind) the paper
    expect(general.indexOf(skin, prop)).toBeGreaterThan(prop); // thumb after (in front of) it
  });
});

describe('reaching hands approach their grip from the body side', () => {
  const scene = createMessengerScene();
  it('the receiving hand never travels past its grip point (no crossing over the prop)', () => {
    for (const [s, who, spec, side, attId] of [
      [BEATS.handoff, 'el_general', GENERAL_SPEC, 'L', 'da_take'],
      [BEATS.handBack, 'el_messenger', MESSENGER_SPEC, 'R', 'da_back'],
    ] as const) {
      const contactAt = evaluateScene(scene, s, 1920, 1080).elements;
      const c = contactAt.find((e) => e.element.id === who)!;
      const g0 = characterDef(c.element.assetId).anchors(c.rig!)[side === 'L' ? 'handL' : 'handR'];
      for (let f = s - 14; f < s; f++) {
        const e = evaluateScene(scene, f, 1920, 1080).elements.find((x) => x.element.id === who)!;
        const geo = fieldOfficerGeometry(e.rig!.body, spec);
        const S = apply(geo.chest, (side === 'L' ? geo.armL : geo.armR).S);
        const h = characterDef(e.element.assetId).anchors(e.rig!)[side === 'L' ? 'handL' : 'handR'];
        expect(len(h, S)).toBeLessThanOrEqual(len(g0, S) + 6);
      }
      expect(attId).toBeTruthy();
    }
  });
});

