import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { decompose } from '@/animation/attachments';
import { evaluateCamera, evaluateScene } from '@/animation/evaluate';
import { PRESETS_BY_ID } from '@/animation/presets/library';
import { ASSETS_BY_ID } from '@/assets/registry';
import { characterDef } from '@/characters/definitions';
import { twoHandAngle } from '@/characters/fieldOfficer/geometry';
import { GENERAL_SPEC, MESSENGER_SPEC } from '@/characters/fieldOfficer/spec';
import { DEFAULT_BODY, mirrorBody } from '@/characters/rig';
import { SceneRenderer } from '@/scenes/SceneRenderer';
import { apply } from '@/utils/matrix';
import { createActingDemoProject } from './demoActing';
import { BEATS, createMessengerDemoProject, createMessengerScene } from './demoMessenger';
import { createDemoProject } from './demoProject';
import { parseProject, serializeProject } from './migrations';

const scene = createMessengerScene();
const ev = (f: number) => evaluateScene(scene, f, 1920, 1080);
const el = (f: number, id: string) => ev(f).elements.find((e) => e.element.id === id)!;
const grip = (f: number, id: string, side: 'handL' | 'handR') => {
  const e = el(f, id);
  return apply(e.matrix, characterDef(e.element.assetId).anchors(e.rig!)[side]);
};

describe('two-character demo: structure', () => {
  it('runs 25–30 seconds and round-trips through save/load', () => {
    const p = createMessengerDemoProject();
    const secs = p.scenes[0]!.durationInFrames / p.settings.fps;
    expect(secs).toBeGreaterThanOrEqual(25);
    expect(secs).toBeLessThanOrEqual(30);
    expect(parseProject(serializeProject(p))).toEqual(p);
  });

  it('uses two distinct Field Sketch characters (proportions, uniform, face — not a recolour)', () => {
    const chars = scene.elements.filter((e) => e.kind === 'character').map((e) => e.assetId);
    expect(chars.sort()).toEqual(['char.colonel', 'char.messenger']);
    expect(MESSENGER_SPEC.shoulderX).toBeLessThan(GENERAL_SPEC.shoulderX);
    expect(MESSENGER_SPEC.hip.y).toBeLessThan(GENERAL_SPEC.hip.y); // longer legs
    expect(MESSENGER_SPEC.coat.hemY).toBeLessThan(GENERAL_SPEC.coat.hemY - 80); // short tunic vs greatcoat
    expect(MESSENGER_SPEC.headwear).not.toBe(GENERAL_SPEC.headwear);
    expect(MESSENGER_SPEC.face.mustache).toBe(false);
    expect(MESSENGER_SPEC.face.nose).not.toBe(GENERAL_SPEC.face.nose);
    expect(ASSETS_BY_ID['char.messenger']!.legacy).toBeFalsy();
  });

  it('has clearly labelled narration and dialogue markers', () => {
    const labels = scene.markers.map((m) => m.label);
    for (const who of ['NARRATOR:', 'GENERAL:', 'MESSENGER:', 'HANDOFF:']) expect(labels.some((l) => l.startsWith(who))).toBe(true);
  });

  it('uses exactly four deliberate camera cuts (no constant zooming)', () => {
    const cuts: number[] = [];
    for (let f = 1; f < scene.durationInFrames; f++) {
      const a = evaluateCamera(scene.camera, f - 1);
      const b = evaluateCamera(scene.camera, f);
      if (Math.abs(b.zoom - a.zoom) > 0.1 || Math.hypot(b.x - a.x, b.y - a.y) > 30) cuts.push(f);
      else expect(Math.abs(b.zoom - a.zoom)).toBeLessThan(0.004); // between cuts: at most a slow drift
    }
    expect(cuts).toEqual([211, 421, 601, 796]);
  });
});

describe('two-character demo: prop ownership', () => {
  it('at both handoffs each hand holds its own end of the dispatch (grip points, not overlapping)', () => {
    for (const [f, gAtt, mAtt] of [
      [BEATS.handoff, 'da_take', 'da_offer'],
      [BEATS.handBack, 'da_present', 'da_back'],
    ] as const) {
      const d = el(f, 'el_dispatch');
      const atts = d.element.attachments;
      const contact = (who: 'el_general' | 'el_messenger', attId: string) => {
        const o = atts.find((a) => a.id === attId)!.offset;
        const c = el(f, who).matrix;
        return { x: d.matrix.e - (apply(c, o).x - c.e), y: d.matrix.f - (apply(c, o).y - c.f) };
      };
      const g = grip(f, 'el_general', 'handL');
      const m = grip(f, 'el_messenger', 'handR');
      for (const [h, c] of [[g, contact('el_general', gAtt)], [m, contact('el_messenger', mAtt)]] as const) {
        expect(Math.hypot(h.x - c.x, h.y - c.y)).toBeLessThan(3); // on its own contact point
      }
      expect(Math.hypot(g.x - m.x, g.y - m.y)).toBeGreaterThan(40); // two hands, two ends
      expect(m.x).toBeLessThan(g.x); // the Messenger holds the end nearest him
    }
  });

  it('ownership transfers exactly at the defined frames', () => {
    expect(el(BEATS.handoff - 1, 'el_dispatch').heldBy?.targetId).toBe('el_messenger');
    expect(el(BEATS.handoff, 'el_dispatch').heldBy?.targetId).toBe('el_general');
    expect(el(BEATS.handBack - 1, 'el_dispatch').heldBy?.targetId).toBe('el_general');
    expect(el(BEATS.handBack, 'el_dispatch').heldBy?.targetId).toBe('el_messenger');
  });

  it('never teleports (bounded per-frame motion across the whole scene)', () => {
    let prev: { x: number; y: number } | null = null;
    for (let f = 0; f < scene.durationInFrames; f++) {
      const p = decompose(el(f, 'el_dispatch').matrix);
      if (prev) expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(36);
      prev = p;
    }
  });

  it('is drawn exactly once, inside the hand of whoever holds it', () => {
    for (const f of [0, 200, BEATS.handoff - 1, BEATS.handoff, 500, BEATS.handBack - 1, BEATS.handBack, 839]) {
      const html = renderToStaticMarkup(<SceneRenderer scene={scene} frame={f} width={1920} height={1080} />);
      expect(html.match(/data-element-id="el_dispatch"/g)?.length).toBe(1);
    }
  });
});

describe('two-character demo: reading reads calmly', () => {
  it('in the close-up the eyes scan slowly with a narrow sweep (no frantic darting)', () => {
    let prev: number | null = null;
    let travel = 0;
    for (let f = BEATS.read; f < BEATS.lower; f++) {
      const x = el(f, 'el_general').rig!.face.lookX;
      if (prev !== null) {
        expect(Math.abs(x - prev)).toBeLessThan(0.5);
        travel += Math.abs(x - prev);
      }
      prev = x;
    }
    expect(travel / ((BEATS.lower - BEATS.read) / 30)).toBeLessThan(1.6); // lookX units per second
  });

  it('after reading, the left hand keeps the same edge as the sheet passes from two hands to one', () => {
    const d = (f: number) => el(f, 'el_dispatch').matrix;
    const jump = Math.hypot(d(BEATS.lower).e - d(BEATS.lower - 1).e, d(BEATS.lower).f - d(BEATS.lower - 1).f);
    expect(jump).toBeLessThan(6);
  });
});

describe('two-character demo: staging', () => {
  it('the characters never overlap (bodies stay apart; only arms reach across)', () => {
    for (let f = 0; f < scene.durationInFrames; f += 3) {
      const m = el(f, 'el_messenger').transform.x;
      const g = el(f, 'el_general').transform.x;
      expect(g - m).toBeGreaterThan(MESSENGER_SPEC.coat.hemX + GENERAL_SPEC.coat.hemX + 200);
    }
  });

  it('is deterministic when scrubbed backward and shuffled (including hand-off reaches)', () => {
    const frames = Array.from({ length: 60 }, (_, i) => BEATS.handoff - 30 + i);
    const fwd = frames.map((f) => JSON.stringify(ev(f)));
    const back = [...frames].reverse().map((f) => JSON.stringify(ev(f))).reverse();
    frames.forEach((_, i) => expect(back[i]).toBe(fwd[i]));
  });
});

describe('reusable pieces', () => {
  it('mirrorBody is an involution', () => {
    const b = { ...DEFAULT_BODY, armLAbduct: 30, armRElbow: 70, torsoLean: 5, headTurn: 0.3, legLSwing: 4, handR: 'grip' as const };
    expect(mirrorBody(mirrorBody(b))).toEqual(b);
    expect(mirrorBody(b).armRAbduct).toBe(30);
  });
  it('two-hand angle never flips and fades when the hands are close', () => {
    expect(Math.abs(twoHandAngle({ x: 10, y: 0 }, { x: -50, y: 5 }))).toBeLessThanOrEqual(90);
    expect(twoHandAngle({ x: 0, y: 0 }, { x: 5, y: 10 })).toBe(0);
  });
  it('walk preset alternates legs and is deterministic', () => {
    const w = PRESETS_BY_ID.walk;
    const r = (f: number) => w.evaluate({ localFrame: f, duration: 60, params: w.defaultParams, seed: 1 }).body!;
    expect(Math.sign(r(4).legLSwing!)).toBe(-Math.sign(r(13).legLSwing!));
    expect(r(20)).toEqual(r(20));
  });
});

describe('existing projects are preserved', () => {
  it('the 12-second demos keep their ids, length and cast', () => {
    const a = createDemoProject();
    const b = createActingDemoProject();
    for (const p of [a, b]) {
      expect(p.scenes[0]!.durationInFrames).toBe(360);
      expect(p.scenes[0]!.elements.filter((e) => e.kind === 'character').map((e) => e.assetId)).toEqual(['char.colonel']);
    }
    expect(a.id).toBe('prj_demo_field_sketch');
    expect(b.id).toBe('prj_demo_acting');
  });
});
