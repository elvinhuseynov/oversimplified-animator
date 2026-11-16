/**
 * Render review stills of the demo scene through the real Remotion pipeline.
 * Usage: npm run stills [-- 0 66 135 ...]
 */
import fs from 'node:fs';
import path from 'node:path';
import { createActingDemoProject } from '../src/projects/demoActing';
import { createMessengerDemoProject } from '../src/projects/demoMessenger';
import { createDemoProject } from '../src/projects/demoProject';
import { renderProjectStill, ROOT } from '../server/remotion';

const frames = process.argv.slice(2).map(Number).filter((n) => Number.isFinite(n));
const list = frames.length ? frames : [0, 40, 66, 100, 135, 160, 200, 230, 248, 252, 258, 275, 300, 310, 320, 359];
const outDir = path.join(ROOT, 'review');
fs.mkdirSync(outDir, { recursive: true });
const project = process.env.DEMO === 'acting' ? createActingDemoProject() : process.env.DEMO === 'messenger' ? createMessengerDemoProject() : createDemoProject();
const prefix = process.env.DEMO === 'acting' ? 'act-' : process.env.DEMO === 'messenger' ? 'msg-' : 'frame-';
for (const f of list) {
  const out = path.join(outDir, `${prefix}${String(f).padStart(3, '0')}.png`);
  await renderProjectStill(project, f, out, Number(process.env.SCALE ?? 0.5));
  console.log('wrote', path.relative(ROOT, out));
}
