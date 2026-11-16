/**
 * Review clips for one segment of a scene, cut from exported MP4s:
 *   <name>.mp4                  after, normal speed
 *   <name>-halfspeed.mp4        after, 50% speed
 *   <name>-before-after.mp4     before | after side by side (normal speed)
 *   <name>-before-after-halfspeed.mp4
 *   review/<name>-before-after-<frame>.png   the same frame from both files
 *
 * Usage: tsx scripts/segment-review.ts <before.mp4> <after.mp4> <name> <startFrame> <endFrame> [stillFrame…]
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from '../server/remotion';

const [before, after, name, a, b, ...stills] = process.argv.slice(2);
if (!before || !after || !name || !a || !b) throw new Error('usage: segment-review.ts <before.mp4> <after.mp4> <name> <start> <end> [still…]');
const start = Number(a);
const end = Number(b);
const out = (f: string) => path.join(ROOT, 'exports', f);
const rev = (f: string) => path.join(ROOT, 'review', f);
const ff = (args: string[]) => execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args]);

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const page = await browser.newPage({ viewport: { width: 1920, height: 56 } });
const label = async (file: string, text: string) => {
  await page.setContent(`<body style="margin:0;display:flex;background:#141414;font:600 24px system-ui;color:#eee">
    <div style="flex:1;display:flex;align-items:center;justify-content:center;gap:12px"><span style="color:#888">BEFORE</span><span style="font-size:15px;font-weight:400">${path.basename(before)}</span></div>
    <div style="flex:1;display:flex;align-items:center;justify-content:center;gap:12px;border-left:2px solid #333"><span style="color:#f59e0b">AFTER</span><span style="font-size:15px;font-weight:400">${text}</span></div></body>`);
  await page.screenshot({ path: file });
};
const lbl = rev(`${name}-label.png`);
await label(lbl, `${path.basename(after)} · frames ${start}–${end}`);

const trim = `trim=start_frame=${start}:end_frame=${end + 1},setpts=PTS-STARTPTS`;
ff(['-i', after, '-vf', trim, '-an', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', out(`${name}.mp4`)]);
ff(['-i', after, '-vf', `${trim},setpts=2*PTS`, '-an', '-r', '30', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', out(`${name}-halfspeed.mp4`)]);
const sbs = (slow: boolean, file: string) =>
  ff([
    '-i', before, '-i', after, '-loop', '1', '-i', lbl,
    '-filter_complex',
    `[0:v]${trim}${slow ? ',setpts=2*PTS' : ''},scale=960:540[x];[1:v]${trim}${slow ? ',setpts=2*PTS' : ''},scale=960:540[y];[x][y]hstack=2[v];[2:v][v]vstack=inputs=2:shortest=1,format=yuv420p[o]`,
    '-map', '[o]', '-r', '30', '-c:v', 'libx264', '-crf', '18', out(file),
  ]);
sbs(false, `${name}-before-after.mp4`);
sbs(true, `${name}-before-after-halfspeed.mp4`);

for (const s of stills) {
  const f = Number(s);
  await label(lbl, `${path.basename(after)} · frame ${f} (${(f / 30).toFixed(2)} s)`);
  ff(['-i', before, '-i', after, '-i', lbl, '-filter_complex', `[0:v]select=eq(n\\,${f})[x];[1:v]select=eq(n\\,${f})[y];[x][y]hstack=2,scale=1920:540[v];[2:v][v]vstack=2`, '-frames:v', '1', rev(`${name}-before-after-${f}.png`)]);
}
await browser.close();
console.log('wrote', [`${name}.mp4`, `${name}-halfspeed.mp4`, `${name}-before-after.mp4`, `${name}-before-after-halfspeed.mp4`].map((f) => `exports/${f}`).join(', '));
