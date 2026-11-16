/**
 * Character design review sheet. Renders the current Colonel and the design
 * concepts through the same RigState (poses, expressions, presets) so they
 * are directly comparable. Output: review/concepts.png
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PRESETS_BY_ID } from '../src/animation/presets/library';
import { ConceptBlockPrint } from '../src/characters/concepts/ConceptBlockPrint';
import { ConceptBroadsheet } from '../src/characters/concepts/ConceptBroadsheet';
import { ConceptFieldSketch } from '../src/characters/concepts/ConceptFieldSketch';
import { EXPRESSION_FACES } from '../src/characters/expressions';
import { OfficerRig } from '../src/characters/officer/OfficerRig';
import { POSE_BODIES } from '../src/characters/poses';
import { addBodyDelta, addFaceDelta, type RigState } from '../src/characters/rig';
import type { ExpressionId, PoseId, PresetId } from '../src/types/project';
import { ROOT } from '../server/remotion';

type Renderer = (p: { rig: RigState; uid: string }) => ReactElement;
const designs: { name: string; note: string; R: Renderer; vb: string }[] = [
  { name: 'Current', note: 'v0 — for comparison', R: OfficerRig, vb: '-190 -700 380 720' },
  { name: 'A · Field Sketch', note: 'editorial ink, ~5 heads', R: ConceptFieldSketch, vb: '-190 -760 380 780' },
  { name: 'B · Block Print', note: 'no outline, flat blocks, ~4.5 heads', R: ConceptBlockPrint, vb: '-190 -700 380 720' },
  { name: 'C · Broadsheet', note: 'satirical print, ~4.5 heads', R: ConceptBroadsheet, vb: '-190 -760 380 780' },
];

function rig(pose: PoseId, expr: ExpressionId, preset?: { id: PresetId; frame: number }): RigState {
  const body = { ...POSE_BODIES[pose] };
  const face = { ...EXPRESSION_FACES[expr] };
  if (preset) {
    const p = PRESETS_BY_ID[preset.id];
    const r = p.evaluate({ localFrame: preset.frame, duration: p.defaultDuration, params: p.defaultParams, seed: 1 });
    if (r.body) addBodyDelta(body, r.body, 1);
    if (r.face) addFaceDelta(face, r.face, 1);
    if (r.bodyDiscrete) Object.assign(body, r.bodyDiscrete);
  }
  return { body, face };
}

const cols: { label: string; rig: RigState; silhouette?: boolean }[] = [
  { label: 'Neutral', rig: rig('neutral', 'neutral') },
  { label: 'Smug · crossed arms', rig: rig('crossedArms', 'smug') },
  { label: 'Reading', rig: rig('holdReport', 'neutral', { id: 'read', frame: 10 }) },
  { label: 'Worried', rig: rig('neutral', 'worried') },
  { label: 'Shock (held)', rig: rig('neutral', 'shocked', { id: 'shock', frame: 16 }) },
  { label: 'Silhouette', rig: rig('handsOnHips', 'neutral'), silhouette: true },
];

const cell = (d: (typeof designs)[number], c: (typeof cols)[number], i: number, j: number, h: number) =>
  renderToStaticMarkup(
    <svg viewBox={d.vb} height={h} width={(h * 380) / 740}>
      <defs>
        <filter id={`sil${i}${j}`}>
          <feColorMatrix type="matrix" values="0 0 0 0 0.13  0 0 0 0 0.11  0 0 0 0 0.1  0 0 0 1 0" />
        </filter>
      </defs>
      <g filter={c.silhouette ? `url(#sil${i}${j})` : undefined}>{d.R({ rig: c.rig, uid: `c${i}-${j}-${h}` })}</g>
    </svg>,
  );

const rows = designs
  .map(
    (d, i) => `<div class="row"><div class="lab"><b>${d.name}</b><span>${d.note}</span></div>
    ${cols.map((c, j) => `<div class="cell">${cell(d, c, i, j, 330)}</div>`).join('')}
    <div class="cell mobile">${cell(d, cols[1]!, i, 9, 96)}<span>phone size</span></div></div>`,
  )
  .join('');

const html = `<!doctype html><html><head><style>
body{margin:0;background:#CDBF9E;font:13px system-ui;color:#2a211c}
.head,.row{display:flex;align-items:flex-end;gap:6px;padding:6px 12px}
.head div{width:172px;text-align:center;font-weight:600}
.head .lab{width:150px}
.lab{width:150px;display:flex;flex-direction:column;align-self:center}.lab span{opacity:.65;font-size:11px}
.cell{width:172px;height:336px;display:flex;align-items:flex-end;justify-content:center;background:#D8C9A6;border-radius:6px}
.mobile{width:80px;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;font-size:10px;padding-bottom:6px}
</style></head><body><div class="head"><div class="lab"></div>${cols.map((c) => `<div>${c.label}</div>`).join('')}<div style="width:80px">Mobile</div></div>${rows}</body></html>`;

const out = path.join(ROOT, 'review');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'concepts.html'), html);
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1 });
await page.setContent(html);
await page.screenshot({ path: path.join(out, 'concepts.png'), fullPage: true });
await browser.close();
console.log('wrote review/concepts.png');

// ── Face close-up sheet ──
const heads: Record<string, string> = {
  Current: '-125 -665 250 300',
  'A · Field Sketch': '-76 -712 152 182',
  'B · Block Print': '-80 -640 160 192',
  'C · Broadsheet': '-84 -668 168 202',
};
const exprs: ExpressionId[] = ['neutral', 'happy', 'smug', 'suspicious', 'angry', 'worried', 'confused', 'shocked', 'embarrassed'];
const faceRows = designs
  .map((d, i) => {
    const cells = exprs
      .map((e, j) => {
        const r = rig('neutral', e);
        const svg = renderToStaticMarkup(
          <svg viewBox={heads[d.name]} width={128} height={(128 * 300) / 250}>
            {d.R({ rig: r, uid: `f${i}-${j}` })}
          </svg>,
        );
        return `<div class="fc">${svg}</div>`;
      })
      .join('');
    return `<div class="row"><div class="lab"><b>${d.name}</b></div>${cells}</div>`;
  })
  .join('');
const faceHtml = `<!doctype html><html><head><style>
body{margin:0;background:#CDBF9E;font:13px system-ui;color:#2a211c}
.head,.row{display:flex;align-items:center;gap:6px;padding:4px 12px}
.head div{width:128px;text-align:center;font-weight:600;text-transform:capitalize}
.lab{width:130px!important;text-align:left!important}
.fc{width:128px;height:154px;background:#D8C9A6;border-radius:6px;overflow:hidden;display:flex;align-items:center;justify-content:center}
</style></head><body><div class="head"><div class="lab"></div>${exprs.map((e) => `<div>${e}</div>`).join('')}</div>${faceRows}</body></html>`;
const b2 = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
const p2 = await b2.newPage({ viewport: { width: 1340, height: 700 }, deviceScaleFactor: 1 });
await p2.setContent(faceHtml);
await p2.screenshot({ path: path.join(out, 'concepts-faces.png'), fullPage: true });
await b2.close();
console.log('wrote review/concepts-faces.png');
