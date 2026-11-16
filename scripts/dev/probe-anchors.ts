// Dev probe: print the Colonel's hand anchors (world) at given demo frames.
import { evaluateElement, evaluateScene } from '../../src/animation/evaluate';
import { characterDef } from '../../src/characters/definitions';
import { createDemoScene } from '../../src/projects/demoProject';
import { apply } from '../../src/utils/matrix';
const scene = createDemoScene();
const off = scene.elements.find((e) => e.id === 'el_officer')!;
for (const f of process.argv.slice(2).map(Number)) {
  const ev = evaluateElement(off, f);
  const a = characterDef(off.assetId).anchors(ev.rig!);
  const w = (p: { x: number; y: number }) => apply(ev.matrix, p);
  const rep = evaluateScene(scene, f, 1920, 1080).elements.find((e) => e.element.id === 'el_report')!;
  console.log(f, 'handR', w(a.handR), 'handL', w(a.handL), 'report', { x: rep.matrix.e.toFixed(1), y: rep.matrix.f.toFixed(1), phase: rep.attachmentPhase, variant: rep.variant });
}
