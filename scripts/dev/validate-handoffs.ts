// Prints the hand-off validation report for the messenger demo (or any scene builder).
import { validateHandoffs } from '../../src/animation/handoff';
import { createMessengerScene } from '../../src/projects/demoMessenger';
for (const r of validateHandoffs(createMessengerScene())) {
  const f = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : '—');
  console.log(`${r.attachmentId} @${r.frame}  ${r.giverId} → ${r.receiverId}`);
  console.log(`  extension giver ${(r.giverExtension * 100).toFixed(0)}%  receiver ${(r.receiverExtension * 100).toFixed(0)}%   lean giver ${f(r.giverLean)}°  receiver ${f(r.receiverLean)}°`);
  console.log(`  receiverError ${f(r.receiverError)}px  giverError ${f(r.giverError)}px  gripGap ${f(r.gripGap)}px  jump ${f(r.jump)}px`);
  console.log(r.issues.length ? '  ISSUES: ' + r.issues.join('; ') : '  OK');
}
