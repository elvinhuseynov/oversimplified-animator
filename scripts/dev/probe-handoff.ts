// Dev probe: dispatch path + both characters' grip points around each handoff.
import { decompose } from '../../src/animation/attachments';
import { evaluateScene } from '../../src/animation/evaluate';
import { characterDef } from '../../src/characters/definitions';
import { BEATS, createMessengerScene } from '../../src/projects/demoMessenger';
import { apply } from '../../src/utils/matrix';
const s = createMessengerScene();
const grip = (els: ReturnType<typeof evaluateScene>['elements'], id: string, side: 'handL' | 'handR') => {
  const e = els.find((x) => x.element.id === id)!;
  const a = characterDef(e.element.assetId).anchors(e.rig!)[side];
  return apply(e.matrix, a);
};
let prev: { x: number; y: number } | null = null;
let max = 0, at = 0;
for (let f = 0; f < 840; f++) {
  const ev = evaluateScene(s, f, 1920, 1080);
  const d = ev.elements.find((x) => x.element.id === 'el_dispatch')!;
  const p = decompose(d.matrix);
  if (prev) { const m = Math.hypot(p.x - prev.x, p.y - prev.y); if (m > max) { max = m; at = f; } }
  prev = p;
  const near = (b: number) => f >= b - 30 && f <= b + 30 && (f - b) % 6 === 0;
  if (near(BEATS.handoff) || near(BEATS.handBack) || [0, 150, 316, 330, 420, 562, 600].includes(f)) {
    const gG = grip(ev.elements, 'el_general', 'handL');
    const gM = grip(ev.elements, 'el_messenger', 'handR');
    console.log(f, (d.attachmentPhase ?? 'free').padEnd(8), 'held by', (d.heldBy?.targetId ?? '-').padEnd(12), 'paper', p.x.toFixed(0), p.y.toFixed(0), '| gen L grip', gG.x.toFixed(0), gG.y.toFixed(0), '| msg R grip', gM.x.toFixed(0), gM.y.toFixed(0), '| gap', Math.hypot(gG.x - gM.x, gG.y - gM.y).toFixed(0));
  }
}
console.log('max per-frame paper move', max.toFixed(1), 'at', at);
