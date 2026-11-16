/**
 * Frames pulled from an exported MP4, labelled with the asset ids recorded in
 * that file's own metadata. Usage: tsx scripts/mp4-proof.ts <file.mp4>
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../server/remotion';

export function mp4Assets(file: string): string | null {
  const tag = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format_tags=comment', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' });
  return tag.match(/assets=(\S+)/)?.[1] ?? null;
}

const file = process.argv[2];
if (file && import.meta.url.endsWith(path.basename(process.argv[1] ?? ''))) {
  const assets = mp4Assets(file) ?? 'NO ASSET METADATA';
  const dir = path.join(ROOT, 'review');
  const cells: string[] = [];
  for (const t of [0, 3, 6, 8.5, 10]) {
    const png = path.join(dir, `mp4-${t}.png`);
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', String(t), '-i', file, '-frames:v', '1', '-vf', 'scale=640:-1', png]);
    cells.push(`<figure><img src="data:image/png;base64,${fs.readFileSync(png).toString('base64')}"/><figcaption>${t.toFixed(1)} s</figcaption></figure>`);
  }
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
  const page = await browser.newPage({ viewport: { width: 1340, height: 600 } });
  await page.setContent(`<!doctype html><style>body{margin:0;padding:12px;background:#1c1b19;color:#eee;font:13px system-ui}
    .g{display:grid;grid-template-columns:repeat(2,640px);gap:10px}figure{margin:0}img{width:640px;border-radius:4px}figcaption{color:#f59e0b;font-weight:700}code{color:#9cc}</style>
    <h3>Frames extracted from <code>${path.relative(ROOT, file)}</code><br/>MP4 metadata assets: <code>${assets}</code></h3><div class="g">${cells.join('')}</div>`);
  await page.screenshot({ path: path.join(dir, 'proof-mp4.png'), fullPage: true });
  await browser.close();
  console.log('wrote review/proof-mp4.png · assets:', assets);
}
