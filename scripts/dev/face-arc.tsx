/** Dev: the Colonel's face through the acting demo's emotional arc (engine-evaluated). */
import { chromium } from '@playwright/test';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { evaluateElement } from '../../src/animation/evaluate';
import { FieldOfficerRig } from '../../src/characters/fieldOfficer/FieldOfficerRig';
import { fieldOfficerGeometry } from '../../src/characters/fieldOfficer/geometry';
import { createActingDemoScene } from '../../src/projects/demoActing';
import { apply } from '../../src/utils/matrix';
import { ROOT } from '../../server/remotion';

const off = createActingDemoScene().elements.find((e) => e.id === 'el_officer')!;
const beats: [number, string][] = [[20, 'contained'], [80, 'smug'], [140, 'report arrives'], [196, 'reading'], [214, 'first doubt'], [219, 'double blink'], [234, 'strain'], [240, 'eyes lock'], [250, 'freeze'], [262, 'take'], [300, 'hold']];
const cells = beats.map(([f, label]) => {
  const rig = evaluateElement(off, f).rig!;
  const g = fieldOfficerGeometry(rig.body);
  const c = apply(g.chest, { x: g.neck.x + rig.body.headX, y: g.neck.y + rig.body.headY - 70 });
  const vb = `${c.x - 95} ${c.y - 120} 190 210`;
  return `<div><svg viewBox="${vb}" width="190" height="210">${renderToStaticMarkup(<FieldOfficerRig rig={rig} uid={`f${f}`} />)}</svg><p>f${f} · ${label}</p></div>`;
});
const b = await chromium.launch({ channel: 'chrome' });
const pg = await b.newPage({ viewport: { width: 1060, height: 520 } });
await pg.setContent(`<style>body{margin:0;padding:8px;background:#cdbf9e;font:12px system-ui;display:flex;flex-wrap:wrap;gap:6px}div{background:#d8c9a6;border-radius:6px;text-align:center}p{margin:2px}</style>${cells.join('')}`);
await pg.screenshot({ path: path.join(ROOT, 'review', 'face-arc.png'), fullPage: true });
await b.close();
console.log('wrote review/face-arc.png');
