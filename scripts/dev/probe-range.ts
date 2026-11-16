import { decompose } from '../../src/animation/attachments';
import { evaluateScene } from '../../src/animation/evaluate';
import { createMessengerScene } from '../../src/projects/demoMessenger';
const s = createMessengerScene();
const [a, b] = process.argv.slice(2).map(Number);
let prev: ReturnType<typeof decompose> | null = null;
for (let f = a!; f <= b!; f++) {
  const d = evaluateScene(s, f, 1920, 1080).elements.find((x) => x.element.id === 'el_dispatch')!;
  const p = decompose(d.matrix);
  console.log(f, (d.attachmentPhase ?? '-').padEnd(8), d.heldBy?.targetId ?? '-', p.x.toFixed(0), p.y.toFixed(0), 'rot', p.rotation.toFixed(0), prev ? 'd ' + Math.hypot(p.x - prev.x, p.y - prev.y).toFixed(0) : '');
  prev = p;
}
