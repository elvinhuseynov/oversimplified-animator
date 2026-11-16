// Sweep the Messenger's hand-off position and print validation for each.
import { validateHandoffs } from '../../src/animation/handoff';
import { createMessengerScene } from '../../src/projects/demoMessenger';
for (const x of process.argv.slice(2).map(Number)) {
  const s = createMessengerScene();
  const m = s.elements.find((e) => e.id === 'el_messenger')!;
  m.tracks.x!.find((k) => k.id === 'mx6')!.value = x;
  for (const r of validateHandoffs(s)) {
    console.log(x, r.attachmentId, `ext g ${(r.giverExtension * 100).toFixed(0)}% r ${(r.receiverExtension * 100).toFixed(0)}%  lean g ${r.giverLean.toFixed(1)} r ${r.receiverLean.toFixed(1)}  rErr ${r.receiverError.toFixed(1)} gErr ${r.giverError.toFixed(1)} gap ${r.gripGap.toFixed(0)} jump ${r.jump.toFixed(1)}`, r.issues.length ? '!! ' + r.issues.join('; ') : 'OK');
  }
}
