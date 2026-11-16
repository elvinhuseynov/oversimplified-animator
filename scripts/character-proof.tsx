/**
 * Proof renders for character identity.
 *
 * 1. review/proof-demo.png — demo frames at 0/3/6/8.5/10 s rendered through
 *    the real Remotion pipeline. Each label lists, per character element, the
 *    declared assetId, the asset's component file, and the rig actually found
 *    in the rendered scene markup (data-rig), so labels come from the output,
 *    not from assumptions.
 * 2. review/proof-v1-vs-field-sketch.png — legacy v1 and Field Sketch rigs at
 *    the same scale and in the same poses, each column labelled with its id.
 *
 * Usage: REMOTION_BROWSER=system npx tsx scripts/character-proof.tsx
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { PRESETS_BY_ID } from '../src/animation/presets/library';
import { ASSETS_BY_ID } from '../src/assets/registry';
import { characterDef } from '../src/characters/definitions';
import { EXPRESSION_FACES } from '../src/characters/expressions';
import { addBodyDelta, addFaceDelta, type RigState } from '../src/characters/rig';
import { createDemoProject } from '../src/projects/demoProject';
import { SceneRenderer } from '../src/scenes/SceneRenderer';
import type { ExpressionId, PoseId, PresetId } from '../src/types/project';
import { renderProjectStill, ROOT } from '../server/remotion';

const out = path.join(ROOT, 'review');
fs.mkdirSync(out, { recursive: true });
const project = createDemoProject();
const scene = project.scenes[0]!;
const { width, height, fps } = project.settings;

// ── 1. Demo frames ──
const times = [0, 3, 6, 8.5, 10];
const cells: string[] = [];
for (const t of times) {
  const frame = Math.round(t * fps);
  const png = path.join(out, `proof-frame-${String(frame).padStart(3, '0')}.png`);
  await renderProjectStill(project, frame, png, 0.5);
  // Which rig did the renderer actually emit for each character element?
  const markup = renderToStaticMarkup(<SceneRenderer scene={scene} frame={frame} width={width} height={height} />);
  const lines = scene.elements
    .filter((e) => e.kind === 'character')
    .map((e) => {
      const m = markup.match(new RegExp(`data-element-id="${e.id}" data-asset-id="([^"]+)"[^>]*>\\s*<g data-rig="([^"]+)"`));
      const asset = ASSETS_BY_ID[e.assetId];
      return `${e.id} → <b>${e.assetId}</b> · ${asset?.source ?? '?'} · rendered rig: <b>${m?.[2] ?? 'NOT FOUND'}</b>`;
    });
  const b64 = fs.readFileSync(png).toString('base64');
  cells.push(`<figure><img src="data:image/png;base64,${b64}"/><figcaption><span class="t">${t.toFixed(1)} s · frame ${frame}</span><br/>${lines.join('<br/>')}</figcaption></figure>`);
  console.log(`frame ${frame}: ${lines.join(' | ').replace(/<[^>]+>/g, '')}`);
}

// ── 2. Side-by-side rigs ──
function rig(assetId: string, pose: PoseId, expr: ExpressionId, presets: { id: PresetId; frame: number }[] = []): RigState {
  const body = { ...characterDef(assetId).poses[pose] };
  let face = { ...EXPRESSION_FACES[expr] };
  for (const pr of presets) {
    const p = PRESETS_BY_ID[pr.id];
    const r = p.evaluate({ localFrame: pr.frame, duration: p.defaultDuration, params: p.defaultParams, seed: 1 });
    if (r.bodyTarget) Object.assign(body, r.bodyTarget);
    if (r.body) addBodyDelta(body, r.body, 1);
    if (r.face) addFaceDelta(face, r.face, 1);
    if (r.bodyDiscrete) Object.assign(body, r.bodyDiscrete);
    if (r.expression) face = { ...EXPRESSION_FACES[r.expression] };
  }
  return { body, face };
}
const rows: { label: string; make: (id: string) => RigState }[] = [
  { label: 'Neutral', make: (id) => rig(id, 'neutral', 'neutral') },
  { label: 'Smug · crossed arms', make: (id) => rig(id, 'crossedArms', 'smug') },
  { label: 'Reading (pose only — the paper is an attached prop)', make: (id) => rig(id, 'holdReport', 'neutral', [{ id: 'read', frame: 10 }]) },
  { label: 'Shock take (held)', make: (id) => rig(id, 'neutral', 'shocked', [{ id: 'shock', frame: 20 }]) },
  { label: 'Hat pop', make: (id) => rig(id, 'neutral', 'shocked', [{ id: 'shock', frame: 40 }, { id: 'hatPop', frame: 10 }]) },
];
const ids = ['char.officer', 'char.colonel'];
const vb = '-200 -880 400 910';
const grid = rows
  .map(
    (r) =>
      `<div class="row"><div class="lab">${r.label}</div>${ids
        .map((id) => {
          const svg = renderToStaticMarkup(
            <svg viewBox={vb} width={260} height={(260 * 910) / 400}>
              <line x1={-200} y1={0} x2={200} y2={0} stroke="#8c7a5c" strokeWidth={2} />
              {ASSETS_BY_ID[id]!.render({ rig: r.make(id), uid: `${id}-${r.label}` })}
            </svg>,
          );
          return `<div class="cell">${svg}</div>`;
        })
        .join('')}</div>`,
  )
  .join('');
const header = ids
  .map((id) => `<div class="colh"><b>${id}</b><br/>${ASSETS_BY_ID[id]!.name}<br/><code>${ASSETS_BY_ID[id]!.source}</code></div>`)
  .join('');

const css = `body{margin:0;background:#1c1b19;color:#eee;font:13px system-ui;padding:12px}
figure{margin:0 0 10px;display:flex;gap:12px;align-items:center}figure img{width:640px;border-radius:4px}
figcaption{font-size:12px;line-height:1.6}.t{color:#f59e0b;font-weight:700;font-size:14px}code{color:#9cc}
.row,.head{display:flex;gap:8px;align-items:center;margin-bottom:8px}.lab{width:140px;font-weight:600}
.cell{width:260px;background:#d3c29e;border-radius:6px;display:flex;justify-content:center}
.colh{width:260px;font-size:12px;line-height:1.5;word-break:break-all}`;
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
for (const [file, body, w] of [
  ['proof-demo.png', `<h3>Demo "${project.name}" (${project.id}) — rendered through Remotion</h3>${cells.join('')}`, 1400],
  ['proof-v1-vs-field-sketch.png', `<h3>Same scale (1 unit = 1 px), same poses, same presets — ground line at y=0</h3><div class="head"><div class="lab"></div>${header}</div>${grid}`, 700],
] as const) {
  const page = await browser.newPage({ viewport: { width: w, height: 800 } });
  await page.setContent(`<!doctype html><style>${css}</style>${body}`);
  await page.screenshot({ path: path.join(out, file), fullPage: true });
  await page.close();
  console.log('wrote review/' + file);
}
await browser.close();
