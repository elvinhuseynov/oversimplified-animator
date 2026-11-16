/** Dev: General and Messenger at the same scale, in their own pose libraries, plus faces. */
import { chromium } from '@playwright/test';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { ASSETS_BY_ID } from '../../src/assets/registry';
import { characterDef, characterFaces } from '../../src/characters/definitions';
import type { ExpressionId, PoseId } from '../../src/types/project';
import { ROOT } from '../../server/remotion';

const ids = ['char.colonel', 'char.messenger'];
const poses: PoseId[] = ['neutral', 'confident', 'clutch', 'offer', 'attention', 'holdReport'];
const exprs: ExpressionId[] = ['neutral', 'happy', 'worried', 'embarrassed', 'frightened', 'suspicious'];
const cell = (id: string, pose: PoseId, expr: ExpressionId, vb: string, w: number, label: string) => {
  const rig = { body: characterDef(id).poses[pose], face: characterFaces(id)[expr] };
  return `<div class="c"><svg viewBox="${vb}" width="${w}" height="${(w * Number(vb.split(' ')[3])) / Number(vb.split(' ')[2])}"><line x1="-300" y1="0" x2="300" y2="0" stroke="#8c7a5c" stroke-width="2"/>${renderToStaticMarkup(<g>{ASSETS_BY_ID[id]!.render({ rig, uid: `${id}-${pose}-${expr}` })}</g>)}</svg><span>${label}</span></div>`;
};
const rows = ids.map((id) => `<div class="r"><b>${id}</b>${poses.map((p) => cell(id, p, 'neutral', '-180 -760 360 790', 150, p)).join('')}</div>`).join('');
const faces = ids.map((id) => `<div class="r"><b>${id}</b>${exprs.map((e) => cell(id, 'neutral', e, characterDef(id).headView, 120, e)).join('')}</div>`).join('');
const together = `<div class="r"><b>together</b><div class="c"><svg viewBox="-260 -780 640 810" width="420" height="532"><line x1="-300" y1="0" x2="400" y2="0" stroke="#8c7a5c" stroke-width="2"/>${renderToStaticMarkup(
  <g>
    <g transform="translate(-90 0)">{ASSETS_BY_ID['char.messenger']!.render({ rig: { body: characterDef('char.messenger').poses.clutch, face: characterFaces('char.messenger').worried }, uid: 'tm' })}</g>
    <g transform="translate(200 0)">{ASSETS_BY_ID['char.colonel']!.render({ rig: { body: characterDef('char.colonel').poses.confident, face: characterFaces('char.colonel').smug }, uid: 'tg' })}</g>
  </g>,
)}</svg></div></div>`;
const b = await chromium.launch({ channel: 'chrome' });
const pg = await b.newPage({ viewport: { width: 1200, height: 900 } });
await pg.setContent(`<style>body{margin:0;padding:8px;background:#cdbf9e;font:12px system-ui}.r{display:flex;gap:6px;align-items:flex-end;margin-bottom:8px}.r>b{width:110px}.c{background:#d8c9a6;border-radius:6px;display:flex;flex-direction:column;align-items:center}</style>${rows}${faces}${together}`);
await pg.screenshot({ path: path.join(ROOT, 'review', 'cast-sheet.png'), fullPage: true });
await b.close();
console.log('wrote review/cast-sheet.png');
