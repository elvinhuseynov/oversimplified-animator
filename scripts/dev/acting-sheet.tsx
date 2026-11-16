/** Dev review sheet for the Field Sketch rig: poses, hands, shock phases, head turn/pitch. */
import { chromium } from '@playwright/test';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { evaluateElement } from '../../src/animation/evaluate';
import { FieldOfficerRig } from '../../src/characters/fieldOfficer/FieldOfficerRig';
import { FIELD_OFFICER_POSES } from '../../src/characters/fieldOfficer/geometry';
import { EXPRESSION_FACES } from '../../src/characters/expressions';
import type { HandShape, RigState } from '../../src/characters/rig';
import type { ExpressionId, PoseId, SceneElement } from '../../src/types/project';
import { ROOT } from '../../server/remotion';

const cell = (rig: RigState, uid: string, vb = '-230 -760 460 790', w = 190, label = '') =>
  `<div class="c"><svg viewBox="${vb}" width="${w}" height="${(w * Number(vb.split(' ')[3])) / Number(vb.split(' ')[2])}">${renderToStaticMarkup(<FieldOfficerRig rig={rig} uid={uid} />)}</svg><span>${label}</span></div>`;
const r = (pose: PoseId, expr: ExpressionId = 'neutral', patch: Partial<RigState['body']> = {}): RigState => ({ body: { ...FIELD_OFFICER_POSES[pose], ...patch }, face: { ...EXPRESSION_FACES[expr] } });

const poses = (['neutral', 'confident', 'crossedArms', 'holdReport', 'reach', 'point', 'handsOnHips'] as PoseId[]).map((p) => cell(r(p), `p${p}`, undefined, 170, p)).join('');
const hands = (['relaxed', 'fist', 'open', 'point', 'grip', 'holdPaper'] as HandShape[])
  .map((h) => cell(r('neutral', 'neutral', { handL: h, handR: h, armLAbduct: 34, armRAbduct: 34, armLElbow: 40, armRElbow: 40 }), `h${h}`, '-190 -370 120 110', 200, h))
  .join('');
// Shock phases on a character evaluated through the real engine (reading pose underneath).
const el: SceneElement = {
  id: 'x', name: 'x', kind: 'character', assetId: 'char.colonel', zIndex: 1, hidden: false, locked: false,
  base: { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, opacity: 1 }, tracks: {},
  expressionKeys: [{ id: 'e', frame: 0, expression: 'worried', transitionFrames: 0 }],
  poseKeys: [{ id: 'p', frame: 0, pose: 'holdReport', transitionFrames: 0, easing: 'easeInOut' }],
  clips: [{ id: 's', preset: 'shock', startFrame: 10, durationFrames: 90, repeat: 1, params: {} }], attachments: [], variantKeys: [],
};
const shock = [0, 5, 7, 9, 11, 13, 16, 22, 44].map((lf) => cell(evaluateElement(el, 10 + lf).rig!, `s${lf}`, '-260 -800 520 830', 150, `shock +${lf}`)).join('');
const heads = [
  ['turn −0.5', { headTurn: -0.5 }], ['turn 0', {}], ['turn +0.5', { headTurn: 0.5 }], ['pitch +0.5', { headPitch: 0.5 }], ['pitch −0.5', { headPitch: -0.5 }], ['body turn +0.4', { bodyTurn: 0.4, headTurn: 0.3 }],
].map(([l, p], i) => cell(r('neutral', 'neutral', p as object), `t${i}`, '-90 -720 180 220', 140, l as string)).join('');
const html = `<!doctype html><style>body{margin:0;padding:10px;background:#cdbf9e;font:12px system-ui}.r{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}.c{background:#d8c9a6;border-radius:6px;display:flex;flex-direction:column;align-items:center;padding:4px}h4{margin:6px 0}</style>
<h4>Poses</h4><div class="r">${poses}</div><h4>Hands</h4><div class="r">${hands}</div><h4>Shock phases (from reading pose)</h4><div class="r">${shock}</div><h4>Head turn / pitch</h4><div class="r">${heads}</div>`;
const b = await chromium.launch({ channel: 'chrome' });
const pg = await b.newPage({ viewport: { width: 1400, height: 900 } });
await pg.setContent(html);
await pg.screenshot({ path: path.join(ROOT, 'review', 'acting-sheet.png'), fullPage: true });
await b.close();
console.log('wrote review/acting-sheet.png');
