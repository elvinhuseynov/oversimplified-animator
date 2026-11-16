import { decompose } from '../../src/animation/attachments';
import { evaluateElement, evaluateScene } from '../../src/animation/evaluate';
import { createActingDemoScene } from '../../src/projects/demoActing';
const s = createActingDemoScene();
const off = s.elements.find((e) => e.id === 'el_officer')!;
let prev: ReturnType<typeof decompose> | null = null;
let maxD = 0;
for (let f = 248; f <= 320; f++) {
  const e = evaluateScene(s, f, 1920, 1080).elements.find((x) => x.element.id === 'el_report')!;
  const p = decompose(e.matrix);
  const d = prev ? Math.hypot(p.x - prev.x, p.y - prev.y) : 0;
  maxD = Math.max(maxD, d);
  if (f % 3 === 0 || f < 262) console.log(f, (e.attachmentPhase ?? 'free').padEnd(8), 'x', p.x.toFixed(0), 'y', p.y.toFixed(0), 'rot', p.rotation.toFixed(1), 'sy', p.scaleY.toFixed(2), 'd', d.toFixed(1));
  prev = p;
}
console.log('max per-frame move', maxD.toFixed(1));
for (const lf of [9, 10, 11, 12, 13, 14, 15, 16, 20, 30, 50]) {
  const b = evaluateElement(off, 244 + lf).rig!.body;
  console.log('shock+' + lf, 'chest', b.chestLean.toFixed(1), 'shL', b.shoulderL.toFixed(1), 'shR', b.shoulderR.toFixed(1), 'tilt', b.headTilt.toFixed(1), 'turn', b.headTurn.toFixed(2), 'abdL', b.armLAbduct.toFixed(0), 'abdR', b.armRAbduct.toFixed(0), b.handL, b.handR);
}
