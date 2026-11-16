import { describe, expect, it } from 'vitest';
import { createDemoProject } from '@/projects/demoProject';
import { EXPRESSION_FACES } from '@/characters/expressions';
import { FIELD_OFFICER_POSES, fieldOfficerHand } from '@/characters/fieldOfficer/geometry';
import type { SceneElement } from '@/types/project';
import { evaluateCamera, evaluateElement, evaluateExpression, evaluatePose, evaluateScene, sampleClip } from './evaluate';
import { PRESET_LIST } from './presets/library';
import { blinkValue } from './presets/library';

const demo = createDemoProject();
const scene = demo.scenes[0]!;
const officer = scene.elements.find((e) => e.id === 'el_officer')!;

describe('evaluateScene determinism', () => {
  it('gives identical results regardless of evaluation order (scrubbing)', () => {
    const frames = Array.from({ length: scene.durationInFrames }, (_, i) => i);
    const forward = frames.map((f) => JSON.stringify(evaluateScene(scene, f, 1920, 1080)));
    const shuffled = [...frames].sort((a, b) => ((a * 7919) % 361) - ((b * 7919) % 361));
    const random = new Map(shuffled.map((f) => [f, JSON.stringify(evaluateScene(scene, f, 1920, 1080))]));
    const backward = [...frames].reverse().map((f) => JSON.stringify(evaluateScene(scene, f, 1920, 1080))).reverse();
    for (const f of frames) {
      expect(random.get(f)).toBe(forward[f]);
      expect(backward[f]).toBe(forward[f]);
    }
  });

  it('produces only finite numbers for every frame', () => {
    for (let f = 0; f < scene.durationInFrames; f++) {
      const ev = evaluateScene(scene, f, 1920, 1080);
      const walk = (v: unknown) => {
        if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
        else if (v && typeof v === 'object') Object.values(v).forEach(walk);
      };
      walk(ev.camera);
      ev.elements.forEach((e) => (walk(e.transform), walk(e.rig), walk(e.matrix)));
    }
  });

  it('sorts elements back-to-front by zIndex and skips hidden ones', () => {
    const s = { ...scene, elements: scene.elements.map((e) => (e.id === 'el_desk' ? { ...e, hidden: true } : e)) };
    const ids = evaluateScene(s, 0, 1920, 1080).elements.map((e) => e.element.id);
    expect(ids).toEqual(['el_officer', 'el_report']);
  });
});

describe('pose & expression chains', () => {
  it('holds the first key before it and the last key after its transition', () => {
    expect(evaluatePose(officer.poseKeys, 0, FIELD_OFFICER_POSES).armLAbduct).toBe(FIELD_OFFICER_POSES.confident.armLAbduct);
    expect(evaluatePose(officer.poseKeys, 359, FIELD_OFFICER_POSES).armLElbow).toBeCloseTo(FIELD_OFFICER_POSES.neutral.armLElbow);
    expect(evaluateExpression(officer.expressionKeys, 359).mouth).toBe(EXPRESSION_FACES.shocked.mouth);
  });
  it('blends numerically during a transition and swaps drawings at the midpoint', () => {
    const poses = FIELD_OFFICER_POSES;
    const keys = officer.poseKeys; // crossedArms at 56 over 12 frames
    expect(evaluatePose(keys, 56, poses).armLReach).toBeCloseTo(poses.confident.armLReach);
    expect(evaluatePose(keys, 68, poses).armLReach).toBeCloseTo(poses.crossedArms.armLReach);
    expect(evaluatePose(keys, 62, poses).armLFront).toBe(true); // switched at 50 %
    expect(evaluatePose(keys, 60, poses).armLFront).toBe(false);
  });
  it('swings an arm around the torso when it changes sides (no pop-through)', () => {
    const poses = FIELD_OFFICER_POSES;
    const mid = evaluatePose(officer.poseKeys, 62, poses).armLAbduct;
    expect(mid).toBeGreaterThan(Math.max(poses.confident.armLAbduct, poses.crossedArms.armLAbduct) + 5);
  });
  it('times drawing swaps on linear progress even with overshoot easing', () => {
    const keys = [
      { id: 'a', frame: 0, pose: 'neutral' as const, transitionFrames: 0, easing: 'easeInOut' as const },
      { id: 'b', frame: 100, pose: 'holdReport' as const, transitionFrames: 10, easing: 'backOut' as const },
    ];
    expect(evaluatePose(keys, 104).held).toBe('none');
    expect(evaluatePose(keys, 105).held).toBe('report');
  });
  it('staggers expression changes: brows lead, mouth lands last', () => {
    const keys = [
      { id: 'a', frame: 0, expression: 'neutral' as const, transitionFrames: 0 },
      { id: 'b', frame: 10, expression: 'angry' as const, transitionFrames: 20 },
    ];
    const f = evaluateExpression(keys, 16); // 30 % through
    const browT = (f.browLAngle - EXPRESSION_FACES.neutral.browLAngle) / (EXPRESSION_FACES.angry.browLAngle - EXPRESSION_FACES.neutral.browLAngle);
    expect(browT).toBeGreaterThan(0.3);
    expect(f.mouth).toBe('flat'); // mouth not yet swapped
    expect(evaluateExpression(keys, 30).mouth).toBe('grimace');
  });
  it('expression transition interpolates eye openness', () => {
    const keys = [
      { id: 'a', frame: 0, expression: 'neutral' as const, transitionFrames: 0 },
      { id: 'b', frame: 10, expression: 'shocked' as const, transitionFrames: 10 },
    ];
    const mid = evaluateExpression(keys, 15).eyeOpenL;
    expect(mid).toBeGreaterThan(EXPRESSION_FACES.neutral.eyeOpenL);
    expect(mid).toBeLessThan(EXPRESSION_FACES.shocked.eyeOpenL);
  });
});

describe('presets', () => {
  it.each(PRESET_LIST.map((p) => [p.id, p] as const))('%s is pure and finite', (_id, p) => {
    for (let f = 0; f <= p.defaultDuration; f++) {
      const a = JSON.stringify(p.evaluate({ localFrame: f, duration: p.defaultDuration, params: p.defaultParams, seed: 123 }));
      const b = JSON.stringify(p.evaluate({ localFrame: f, duration: p.defaultDuration, params: p.defaultParams, seed: 123 }));
      expect(a).toBe(b);
      expect(a).not.toMatch(/null|NaN|Infinity/);
    }
  });
  it('blinks are seeded and occasional, never constant', () => {
    const values = Array.from({ length: 600 }, (_, f) => blinkValue(f, 42));
    const closedFrames = values.filter((v) => v >= 1).length;
    expect(closedFrames).toBeGreaterThan(2);
    expect(closedFrames).toBeLessThan(40);
    expect(values).toEqual(Array.from({ length: 600 }, (_, f) => blinkValue(f, 42)));
    expect(values).not.toEqual(Array.from({ length: 600 }, (_, f) => blinkValue(f, 43)));
  });
  it('popIn hides the element before its clip (fill backwards)', () => {
    const report = scene.elements.find((e) => e.id === 'el_report')!;
    expect(evaluateElement(report, 0).transform.opacity).toBe(0);
    expect(evaluateElement(report, 160).transform.opacity).toBe(1);
  });
  it('hatPop lifts the hat and lands it back on the head', () => {
    const at = (f: number) => evaluateElement(officer, f).rig!.body.hatLift;
    expect(at(299)).toBe(0);
    expect(at(310)).toBeGreaterThan(30);
    expect(at(340)).toBe(0);
  });
  it('repeat loops the local frame and envelopes respect the total span', () => {
    const el: SceneElement = {
      ...officer,
      clips: [{ id: 'n', preset: 'nod', startFrame: 10, durationFrames: 14, repeat: 3, params: {} }],
    };
    const s1 = sampleClip(el.clips[0]!, 15, el.id)!;
    const s2 = sampleClip(el.clips[0]!, 29, el.id)!;
    expect(JSON.stringify(s1.result)).toBe(JSON.stringify(s2.result));
    expect(sampleClip(el.clips[0]!, 10 + 42, el.id)).toBeNull();
  });
});

describe('shock take', () => {
  it('throws the hands up regardless of the underlying pose', () => {
    const clip = { id: 's', preset: 'shock' as const, startFrame: 0, durationFrames: 90, repeat: 1, params: {} };
    const mk = (pose: 'neutral' | 'holdReport'): SceneElement => ({
      ...officer,
      poseKeys: [{ id: 'p', frame: 0, pose, transitionFrames: 0, easing: 'easeInOut' }],
      clips: [clip],
    });
    const a = evaluateElement(mk('neutral'), 24).rig!.body;
    const b = evaluateElement(mk('holdReport'), 24).rig!.body;
    // Hands are driven by IK goals: they end up in the same place whatever the starting pose.
    const ha = fieldOfficerHand('R', a);
    const hb = fieldOfficerHand('R', b);
    expect(Math.hypot(ha.x - hb.x, ha.y - hb.y)).toBeLessThan(2);
    expect(a.handL).toBe('open');
    expect(a.handR).toBe('open');
    // Freeze (local 5–9): the head holds; take: the head snaps back (up).
    expect(evaluateElement(mk('neutral'), 6).rig!.body.headY).toBeCloseTo(evaluateElement(mk('neutral'), 8).rig!.body.headY, 1);
    expect(evaluateElement(mk('neutral'), 14).rig!.body.headY).toBeLessThan(-5);
  });
});

describe('camera', () => {
  it('shake is deterministic and zero outside its window', () => {
    const cam = scene.camera;
    const a = evaluateCamera(cam, 255);
    expect(evaluateCamera(cam, 255)).toEqual(a);
    expect(evaluateCamera(cam, 245).rotation).toBe(0);
    expect(a.rotation).not.toBe(0);
  });
});
