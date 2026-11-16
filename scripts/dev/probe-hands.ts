import { evaluateElement } from '../../src/animation/evaluate';
import { characterDef } from '../../src/characters/definitions';
import { createActingDemoScene } from '../../src/projects/demoActing';
const off = createActingDemoScene().elements.find((e) => e.id === 'el_officer')!;
for (const f of [200, 240]) { const r = evaluateElement(off, f).rig!; const a = characterDef(off.assetId).anchors(r); console.log(f, 'L', a.handL.x.toFixed(0), a.handL.y.toFixed(0), 'R', a.handR.x.toFixed(0), a.handR.y.toFixed(0)); }
