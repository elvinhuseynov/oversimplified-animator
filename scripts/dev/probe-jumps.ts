// Per-frame motion of the dispatch and of each character's hand grips; prints spikes.
import { evaluateScene } from '../../src/animation/evaluate';
import { characterDef } from '../../src/characters/definitions';
import { createMessengerScene } from '../../src/projects/demoMessenger';
import { apply } from '../../src/utils/matrix';
const s = createMessengerScene();
const lim = Number(process.argv[2] ?? 12);
let prev: Record<string, { x: number; y: number }> = {};
for (let f = 0; f < s.durationInFrames; f++) {
  const ev = evaluateScene(s, f, 1920, 1080).elements;
  const cur: Record<string, { x: number; y: number }> = {};
  const p = ev.find((e) => e.element.id === 'el_dispatch')!;
  cur.dispatch = { x: p.matrix.e, y: p.matrix.f };
  for (const id of ['el_general', 'el_messenger']) {
    const e = ev.find((x) => x.element.id === id)!;
    const a = characterDef(e.element.assetId).anchors(e.rig!);
    cur[id + '.L'] = apply(e.matrix, a.handL);
    cur[id + '.R'] = apply(e.matrix, a.handR);
  }
  for (const k in cur) if (prev[k]) { const d = Math.hypot(cur[k]!.x - prev[k]!.x, cur[k]!.y - prev[k]!.y); if (d > lim) console.log(f, k, d.toFixed(1), (p as { attachmentPhase?: string }).attachmentPhase ?? ''); }
  prev = cur;
}
