// Prints a character hand grip path (world) with per-frame speed and arm state: probe-path <elementId> <L|R> <from> <to>
import { evaluateScene } from '../../src/animation/evaluate';
import { characterDef } from '../../src/characters/definitions';
import { createMessengerScene } from '../../src/projects/demoMessenger';
import { apply } from '../../src/utils/matrix';
const [id, side, a, b] = process.argv.slice(2);
const s = createMessengerScene();
let prev: { x: number; y: number } | null = null;
for (let f = Number(a); f <= Number(b); f++) {
  const e = evaluateScene(s, f, 1920, 1080).elements.find((x) => x.element.id === id)!;
  const p = apply(e.matrix, characterDef(e.element.assetId).anchors(e.rig!)[side === 'L' ? 'handL' : 'handR']);
  const bd = e.rig!.body;
  const abd = side === 'L' ? bd.armLAbduct : bd.armRAbduct, elb = side === 'L' ? bd.armLElbow : bd.armRElbow, rc = side === 'L' ? bd.armLReach : bd.armRReach;
  console.log(f, p.x.toFixed(0), p.y.toFixed(0), prev ? Math.hypot(p.x - prev.x, p.y - prev.y).toFixed(1) : '', 'abd', abd.toFixed(0), 'elb', elb.toFixed(0), 'reach', rc.toFixed(2), 'front', side === 'L' ? bd.armLFront : bd.armRFront);
  prev = p;
}
