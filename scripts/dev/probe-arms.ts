import { evaluateElement } from '../../src/animation/evaluate';
import { fieldOfficerGeometry } from '../../src/characters/fieldOfficer/geometry';
import { createActingDemoScene } from '../../src/projects/demoActing';
import { apply } from '../../src/utils/matrix';
const off = createActingDemoScene().elements.find((e) => e.id === 'el_officer')!;
for (const f of [250, 253, 254, 255, 256, 257, 262, 270, 280, 300]) {
  const b = evaluateElement(off, f).rig!.body;
  const g = fieldOfficerGeometry(b);
  const w = (p: { x: number; y: number }) => apply(g.chest, p);
  const L = w(g.armL.W), R = w(g.armR.W);
  console.log(f, 'L', L.x.toFixed(0), L.y.toFixed(0), 'abd', b.armLAbduct.toFixed(0), 'elb', b.armLElbow.toFixed(0), '| R', R.x.toFixed(0), R.y.toFixed(0), 'abd', b.armRAbduct.toFixed(0), 'elb', b.armRElbow.toFixed(0), '| face y', (-602 + b.headY).toFixed(0));
}
