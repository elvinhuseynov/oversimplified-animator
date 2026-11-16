/**
 * End-to-end export check through the real render server:
 * POST the demo project → follow SSE progress → ffprobe the MP4.
 *
 * Usage: npm run dev:render (in another terminal), then
 *        npm run test:export [-- full|preview] [acting]
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { createActingDemoProject } from '../src/projects/demoActing';
import { createMessengerDemoProject } from '../src/projects/demoMessenger';
import { createDemoProject } from '../src/projects/demoProject';
import { ROOT } from '../server/remotion';

const quality = process.argv[2] === 'full' ? 'full' : 'preview';
const base = `http://localhost:${process.env.RENDER_PORT ?? 3123}`;
// Usage: test:export [-- full|preview] [acting]
const project = process.argv.includes('acting') ? createActingDemoProject() : process.argv.includes('messenger') ? createMessengerDemoProject() : createDemoProject();
const scene = project.scenes[0]!;

const fail = (msg: string): never => {
  console.error(`✗ ${msg}`);
  process.exit(1);
};

const health = await fetch(`${base}/api/health`).catch(() => null);
if (!health?.ok) fail(`Render server not reachable at ${base}. Start it with "npm run dev:render".`);

const t0 = Date.now();
const res = await fetch(`${base}/api/render`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ project, sceneId: scene.id, quality }),
});
if (!res.ok) fail(`POST /api/render → ${res.status} ${await res.text()}`);
const { id } = (await res.json()) as { id: string };
console.log(`job ${id} (${quality})`);

interface Status {
  stage: string;
  progress: number;
  outputPath?: string;
  error?: string;
}
let final: Status | null = null;
const sse = await fetch(`${base}/api/render/${id}/events`);
const reader = sse.body!.getReader();
const dec = new TextDecoder();
let buf = '';
let lastPrinted = -1;
while (!final) {
  const { value, done } = await reader.read();
  if (done) break;
  buf += dec.decode(value, { stream: true });
  let i: number;
  while ((i = buf.indexOf('\n\n')) >= 0) {
    const chunk = buf.slice(0, i);
    buf = buf.slice(i + 2);
    const s = JSON.parse(chunk.replace(/^data: /, '')) as Status;
    const pct = Math.floor(s.progress * 10) * 10;
    if (pct !== lastPrinted) {
      console.log(`  ${s.stage.padEnd(9)} ${String(Math.round(s.progress * 100)).padStart(3)}%`);
      lastPrinted = pct;
    }
    if (s.stage === 'done' || s.stage === 'error') final = s;
  }
}
if (!final || final.stage !== 'done') fail(`Render failed: ${final?.error ?? 'stream ended'}`);

const file = path.join(ROOT, final!.outputPath!);
const probe = JSON.parse(
  execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8' }),
) as { streams: Record<string, string>[]; format: Record<string, string> };
const v = probe.streams.find((s) => s.codec_type === 'video') ?? fail('no video stream');
const expectW = quality === 'full' ? 1920 : 960;
const frames = Number(v.nb_read_frames);
const duration = Number(probe.format.duration);
const comment = String((probe.format as unknown as { tags?: Record<string, string> }).tags?.comment ?? '');
const assets = (comment.match(/assets=([^\s]+)/)?.[1] ?? '').split(',').filter(Boolean);
const declared = [...new Set(scene.elements.map((e) => e.assetId))].sort();
const checks: [string, boolean][] = [
  [`metadata lists the declared assets (${declared.join(',')}; got ${assets.join(',') || 'none'})`, assets.join(',') === declared.join(',')],
  [`characters are Field Sketch (no v1 char.officer)`, assets.includes('char.colonel') && !assets.includes('char.officer')],
  [`codec h264 (got ${v.codec_name})`, v.codec_name === 'h264'],
  [`width ${expectW} (got ${v.width})`, Number(v.width) === expectW],
  [`fps 30 (got ${v.r_frame_rate})`, v.r_frame_rate === '30/1'],
  [`${scene.durationInFrames} frames (got ${frames})`, frames === scene.durationInFrames],
  [`duration ≈ ${(scene.durationInFrames / 30).toFixed(1)} s (got ${duration.toFixed(3)})`, Math.abs(duration - scene.durationInFrames / 30) < 0.05],
  [`pixel format yuv420p (got ${v.pix_fmt})`, v.pix_fmt === 'yuv420p'],
];
for (const [label, ok] of checks) console.log(`${ok ? '✓' : '✗'} ${label}`);
console.log(`file: ${path.relative(ROOT, file)} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
if (checks.some(([, ok]) => !ok)) process.exit(1);
