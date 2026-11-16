/**
 * Side-by-side comparison video.
 * Usage: tsx scripts/before-after.ts <before.mp4> <after.mp4> [out.mp4]
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from '../server/remotion';
import { mp4Assets } from './mp4-proof';

const [before, after, outArg] = process.argv.slice(2);
if (!before || !after) throw new Error('usage: before-after.ts <before.mp4> <after.mp4> [out.mp4]');
const out = outArg ?? path.join(ROOT, 'exports', 'before-after.mp4');
const label = path.join(ROOT, 'review', 'before-after-label.png');

// Label each side with the asset ids recorded in the file itself (exports made
// before metadata tagging have none; their label says so).
const label1 = (f: string) => {
  const a = mp4Assets(f);
  return a ? `assets: ${a}` : 'no asset metadata (pre-tagging export; rendered from the v1-era demo source, char.officer)';
};
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const page = await browser.newPage({ viewport: { width: 1920, height: 64 } });
await page.setContent(`<body style="margin:0;display:flex;background:#141414;font:600 26px system-ui;color:#eee">
  <div style="flex:1;display:flex;align-items:center;justify-content:center;gap:12px"><span style="color:#888">BEFORE</span> <span style="font-size:15px;font-weight:400">${label1(before)}</span></div>
  <div style="flex:1;display:flex;align-items:center;justify-content:center;gap:12px;border-left:2px solid #333"><span style="color:#f59e0b">AFTER</span> <span style="font-size:15px;font-weight:400">${label1(after)}</span></div></body>`);
await page.screenshot({ path: label });
await browser.close();

execFileSync('ffmpeg', [
  '-loglevel', 'error', '-y',
  '-i', before, '-i', after, '-loop', '1', '-t', '12', '-i', label,
  '-filter_complex', '[0:v]scale=960:540[a];[1:v]scale=960:540[b];[a][b]hstack=2[v];[2:v][v]vstack=inputs=2:shortest=1,format=yuv420p[o]',
  '-map', '[o]', '-frames:v', '360', '-c:v', 'libx264', '-crf', '18', '-r', '30', out,
]);
console.log('wrote', path.relative(ROOT, out));
