// Dev probe: arm segment lengths, extension, spine lean and hand-to-prop at the handoff.
import { evaluateScene } from '../../src/animation/evaluate';
import { fieldOfficerGeometry } from '../../src/characters/fieldOfficer/geometry';
import { GENERAL_SPEC, MESSENGER_SPEC } from '../../src/characters/fieldOfficer/spec';
import { createMessengerScene } from '../../src/projects/demoMessenger';
const s = createMessengerScene();
const len = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
for (const f of (process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [352, 370, 382, 390])) {
  const ev = evaluateScene(s, f, 1920, 1080);
  for (const [id, spec, side] of [['el_messenger', MESSENGER_SPEC, 'armR'], ['el_general', GENERAL_SPEC, 'armL']] as const) {
    const e = ev.elements.find((x) => x.element.id === id)!;
    const b = e.rig!.body;
    const a = fieldOfficerGeometry(b, spec)[side];
    const full = spec.upperArm + spec.foreArm;
    console.log(f, id.padEnd(13), 'x', e.transform.x.toFixed(0), 'upper', len(a.S, a.E).toFixed(1), 'fore', len(a.E, a.W).toFixed(1), `(rest ${spec.foreArm})`, 'extension', ((len(a.S, a.W) / full) * 100).toFixed(0) + '%', 'spine lean', (b.torsoLean + b.chestLean).toFixed(1), 'root rot', b.rootRotation.toFixed(1));
  }
}
