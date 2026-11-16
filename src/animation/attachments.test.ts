import { describe, expect, it } from 'vitest';
import { createDemoScene } from '@/projects/demoProject';
import type { Scene } from '@/types/project';
import { evaluateScene } from './evaluate';
import { decompose, fallPose } from './attachments';

const scene = createDemoScene();
const report = (s: Scene, f: number) => evaluateScene(s, f, 1920, 1080).elements.find((e) => e.element.id === 'el_report')!;
const pos = (s: Scene, f: number) => decompose(report(s, f).matrix);
const att = scene.elements.find((e) => e.id === 'el_report')!.attachments[0]!;

describe('prop attachment', () => {
  it('moves through free → grab → held → released phases', () => {
    expect(report(scene, att.startFrame - att.grabFrames - 1).attachmentPhase).toBeUndefined();
    expect(report(scene, att.startFrame - 2).attachmentPhase).toBe('grab');
    expect(report(scene, att.startFrame + 5).attachmentPhase).toBe('held');
    expect(report(scene, att.startFrame + 5).heldBy?.targetId).toBe('el_officer');
    expect(report(scene, att.endFrame + 1).attachmentPhase).toBe('released');
  });

  it('never jumps between consecutive frames at phase boundaries', () => {
    const boundaries = [att.startFrame - att.grabFrames, att.startFrame, att.endFrame];
    for (const b of boundaries) {
      const a = pos(scene, b - 1);
      const c = pos(scene, b);
      // Per-frame motion stays within what the hand itself moves (no teleport).
      expect(Math.hypot(c.x - a.x, c.y - a.y)).toBeLessThan(60);
    }
  });

  it('starts the release exactly at the hand position', () => {
    const held = pos(scene, att.endFrame - 1);
    const released = pos(scene, att.endFrame);
    expect(Math.hypot(released.x - held.x, released.y - held.y)).toBeLessThan(25);
  });

  it('lands on the floor near the character and stays there', () => {
    const officerY = scene.elements.find((e) => e.id === 'el_officer')!.base.y;
    const a = pos(scene, 330);
    const b = pos(scene, 359);
    expect(a.y).toBeCloseTo(officerY + 14, 0);
    expect(b).toEqual(a);
    expect(Math.abs(a.x - 740)).toBeLessThan(200); // stays in front of him, on screen
  });

  it('follows the hand while held (moving the character moves the prop)', () => {
    const moved: Scene = { ...scene, elements: scene.elements.map((e) => (e.id === 'el_officer' ? { ...e, base: { ...e.base, x: e.base.x + 100 } } : e)) };
    const f = att.startFrame + 30;
    expect(pos(moved, f).x - pos(scene, f).x).toBeCloseTo(100, 3);
  });

  it('paper fall is deterministic, averages terminal speed and glides like a leaf', () => {
    const start = { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
    const p = (t: number) => fallPose(start, { x: 0, y: 0, r: 0 }, t, 10_000, 7);
    expect(p(40)).toEqual(p(40));
    // Over one full swing period (~31 f) the average descent is the terminal speed…
    const avg = (p(71).y - p(40).y) / 31;
    expect(avg).toBeGreaterThan(6);
    expect(avg).toBeLessThan(9);
    // …but the per-frame speed varies (slow at swing ends, fast through the middle).
    const speeds = Array.from({ length: 31 }, (_, i) => p(41 + i).y - p(40 + i).y);
    expect(Math.max(...speeds) - Math.min(...speeds)).toBeGreaterThan(2);
  });
});
