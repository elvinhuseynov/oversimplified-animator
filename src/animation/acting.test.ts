import { describe, expect, it } from 'vitest';
import { characterDef, characterFaces } from '@/characters/definitions';
import { EXPRESSION_FACES } from '@/characters/expressions';
import { FIELD_OFFICER_POSES, fieldOfficerGeometry } from '@/characters/fieldOfficer/geometry';
import { BODY_NUMERIC_KEYS, DEFAULT_BODY } from '@/characters/rig';
import { createActingDemoProject, createActingDemoScene } from '@/projects/demoActing';
import { createDemoScene } from '@/projects/demoProject';
import { parseProject, serializeProject } from '@/projects/migrations';
import type { SceneElement } from '@/types/project';
import { decompose } from './attachments';
import { evaluateElement, evaluateScene } from './evaluate';

const scene = createActingDemoScene();
const officer = scene.elements.find((e) => e.id === 'el_officer')!;
const SHOCK = officer.clips.find((c) => c.preset === 'shock')!.startFrame;

/** Turn angle (deg) between upper arm and forearm as drawn. */
function folds(body: Parameters<typeof fieldOfficerGeometry>[0]): number[] {
  const g = fieldOfficerGeometry(body);
  return [g.armL, g.armR].map((a) => {
    const a1 = Math.atan2(a.E.y - a.S.y, a.E.x - a.S.x);
    const a2 = Math.atan2(a.W.y - a.E.y, a.W.x - a.E.x);
    return (Math.abs(((a2 - a1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * 180) / Math.PI;
  });
}

describe('rig coordination', () => {
  it('new body params default to neutral', () => {
    for (const k of ['shoulderL', 'shoulderR', 'chestLean', 'headPitch', 'headTurn', 'bodyTurn', 'hemSway', 'capLag'] as const) expect(DEFAULT_BODY[k]).toBe(0);
    expect(BODY_NUMERIC_KEYS).toContain('chestLean');
  });

  it('elbows never fold past 150° in any pose or any frame of the acting demo', () => {
    for (const body of Object.values(FIELD_OFFICER_POSES)) for (const f of folds(body)) expect(f).toBeLessThanOrEqual(150.5);
    for (let fr = 0; fr < 360; fr += 3) for (const f of folds(evaluateElement(officer, fr).rig!.body)) expect(f).toBeLessThanOrEqual(150.5);
  });

  it('secondary motion is deterministic: forward, backward and shuffled evaluation agree', () => {
    const frames = Array.from({ length: 120 }, (_, i) => 200 + i);
    const fwd = frames.map((f) => JSON.stringify(evaluateScene(scene, f, 1920, 1080)));
    const back = [...frames].reverse().map((f) => JSON.stringify(evaluateScene(scene, f, 1920, 1080))).reverse();
    const shuffled = new Map([...frames].sort((a, b) => ((a * 7919) % 97) - ((b * 7919) % 97)).map((f) => [f, JSON.stringify(evaluateScene(scene, f, 1920, 1080))]));
    frames.forEach((f, i) => {
      expect(back[i]).toBe(fwd[i]);
      expect(shuffled.get(f)).toBe(fwd[i]);
    });
  });

  it('the coat hem swings during the take and is calm during the read', () => {
    const sway = (f: number) => Math.abs(evaluateElement(officer, f).rig!.body.hemSway);
    expect(Math.max(...[1, 2, 3, 4, 5].map((d) => sway(SHOCK + 9 + d)))).toBeGreaterThan(1);
    expect(sway(215)).toBeLessThan(0.3);
  });
});

describe('shock reaction phases', () => {
  const body = (lf: number) => evaluateElement(officer, SHOCK + lf).rig!.body;
  it('freezes between anticipation and take', () => {
    const a = body(6);
    const b = body(8);
    for (const k of ['chestLean', 'shoulderL', 'headY', 'rootScaleY'] as const) expect(Math.abs(a[k] - b[k])).toBeLessThan(0.5);
  });
  it('take: shoulders tense, chest recoils, both hands open once the sheet is gone', () => {
    const t = body(16);
    expect(t.shoulderL).toBeGreaterThan(10);
    expect(t.chestLean).toBeLessThan(-4);
    expect(t.handL).toBe('open');
    expect(t.handR).toBe('open');
    expect(body(60).shoulderL).toBeGreaterThan(5); // tension held into the final hold
  });
  it('the report is released on the take and lands on the floor', () => {
    const rep = (f: number) => evaluateScene(scene, f, 1920, 1080).elements.find((e) => e.element.id === 'el_report')!;
    expect(rep(SHOCK + 9).attachmentPhase).toBe('held');
    // The lead hand lets go first; the sheet hangs from the trailing (left) hand, then is tossed.
    expect(rep(SHOCK + 12).heldBy?.targetId).toBe('el_officer');
    expect(rep(SHOCK + 16).attachmentPhase).toBe('released');
    expect(decompose(rep(359).matrix).y).toBeCloseTo(officer.base.y + 14, 0);
  });
});

describe('asymmetric, successive shock', () => {
  const body = (lf: number) => evaluateElement(officer, SHOCK + lf).rig!.body;
  it('is asymmetric through shoulders, head and arms', () => {
    const t = body(16);
    expect(Math.abs(t.shoulderL - t.shoulderR)).toBeGreaterThan(4);
    expect(Math.sign(t.headTilt)).toBe(-Math.sign(t.chestLean)); // head counter-tilts against the chest
    expect(Math.abs(t.headTurn)).toBeGreaterThan(0.15);
    // Lead (right) hand lets go first; trailing hand still holds the sheet.
    expect(body(11).handR).toBe('open');
    expect(body(11).handL).not.toBe('open');
  });
  it('moves in succession: chest, then shoulders, then head', () => {
    const peak = (fn: (lf: number) => number) => {
      let best = 0, at = 0;
      for (let lf = 9; lf < 30; lf++) if (Math.abs(fn(lf)) > best) { best = Math.abs(fn(lf)); at = lf; }
      return at;
    };
    const chest = peak((lf) => body(lf).chestLean);
    const shoulder = peak((lf) => body(lf).shoulderL);
    const head = peak((lf) => body(lf).headTilt);
    expect(chest).toBeLessThanOrEqual(shoulder);
    expect(shoulder).toBeLessThan(head);
  });
  it('arm IK keeps hands continuous through the take (no elbow flips)', () => {
    let prev: { x: number; y: number } | null = null;
    for (let lf = 8; lf < 40; lf++) {
      const h = fieldOfficerHandWorld(lf);
      if (prev) expect(Math.hypot(h.x - prev.x, h.y - prev.y)).toBeLessThan(45);
      prev = h;
    }
  });
});

/** Right wrist in chest coords (the IK-driven lead hand). */
function fieldOfficerHandWorld(lf: number) {
  const b = evaluateElement(officer, SHOCK + lf).rig!.body;
  return fieldOfficerGeometry(b).armR.W;
}

describe('paper release and fall', () => {
  const rep = (f: number) => decompose(evaluateScene(scene, f, 1920, 1080).elements.find((e) => e.element.id === 'el_report')!.matrix);
  it('tilts toward its direction of travel while gliding', () => {
    let agree = 0, total = 0;
    for (let f = SHOCK + 26; f < SHOCK + 55; f++) {
      const vx = rep(f + 1).x - rep(f - 1).x;
      const rot = rep(f).rotation;
      if (Math.abs(vx) > 1.5 && Math.abs(rot) > 3) {
        total++;
        if (Math.sign(vx) === Math.sign(rot)) agree++;
      }
    }
    expect(total).toBeGreaterThan(5);
    expect(agree / total).toBeGreaterThan(0.7);
  });
  it('lands, slides a little, then stops — no flip after landing', () => {
    const land = Array.from({ length: 120 }, (_, i) => SHOCK + 20 + i).find((f) => rep(f).y >= officer.base.y + 13)!;
    expect(land).toBeLessThan(330);
    const a = rep(land);
    const z = rep(359);
    expect(Math.abs(z.x - a.x)).toBeLessThan(25);
    for (let f = land; f < 359; f++) expect(Math.abs(rep(f + 1).rotation - rep(f).rotation)).toBeLessThan(15);
    expect(rep(350)).toEqual(rep(359));
  });
});

describe('restrained, character-specific expressions', () => {
  it('the Colonel has his own faces; the v1 officer keeps the shared ones', () => {
    expect(characterFaces('char.colonel').worried.sweat).toBe(0);
    expect(characterFaces('char.colonel').shocked.mouth).toBe('o');
    expect(characterFaces('char.officer').worried.sweat).toBe(EXPRESSION_FACES.worried.sweat);
    expect(characterFaces('char.officer').shocked.mouth).toBe('open');
  });
  it('the demo face never shows sweat and stays controlled in the take', () => {
    for (let f = 0; f < 360; f += 4) expect(evaluateElement(officer, f).rig!.face.sweat).toBe(0);
    expect(evaluateElement(officer, SHOCK + 20).rig!.face.mouth).toBe('o');
  });
});

describe('prop continuity in the acting demo', () => {
  it('the dispatch never teleports between consecutive frames (incl. right hand → both hands)', () => {
    let prev: { x: number; y: number } | null = null;
    for (let f = 128; f < 360; f++) {
      const e = evaluateScene(scene, f, 1920, 1080).elements.find((x) => x.element.id === 'el_report')!;
      const p = decompose(e.matrix);
      if (prev) expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(45);
      prev = p;
    }
  });
  it('the paper is held at its edges while reading (hands ≥ 60 px apart)', () => {
    const r = evaluateElement(officer, 220).rig!;
    const a = characterDef('char.colonel').anchors(r);
    expect(a.handR.x - a.handL.x).toBeGreaterThan(60);
  });
});

describe('hand poses', () => {
  it('a pose-key hand override wins over the pose default', () => {
    const el: SceneElement = { ...officer, clips: [], poseKeys: [{ id: 'p', frame: 0, pose: 'neutral', transitionFrames: 0, easing: 'easeInOut', handR: 'point' }] };
    const b = evaluateElement(el, 10).rig!.body;
    expect(b.handR).toBe('point');
    expect(b.handL).toBe('relaxed');
  });
  it('optional hand overrides survive save/load', () => {
    const p = createActingDemoProject();
    const back = parseProject(serializeProject(p));
    expect(back.scenes[0]!.elements.find((e) => e.id === 'el_officer')!.poseKeys.find((k) => k.id === 'ps4')!.handR).toBe('grip');
  });
});

describe('compatibility', () => {
  it('the original Field Sketch demo still evaluates finitely with the new rig', () => {
    const old = createDemoScene();
    for (let f = 0; f < old.durationInFrames; f += 5) {
      const s = JSON.stringify(evaluateScene(old, f, 1920, 1080));
      expect(s).not.toMatch(/NaN|Infinity/);
    }
  });
});
