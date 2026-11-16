/**
 * Field Sketch character rig (used by "The Colonel"/General and "The
 * Messenger"). One drawing, driven by a FieldSketchSpec: proportions, coat
 * cut, legs, headwear, face construction and palette all come from the spec.
 *
 * Restrained editorial line (3.5 px). Coordination: two-segment spine (hip
 * lean + chest bend), shoulder raise, head pitch/turn, body-turn cheat. The
 * coat is built from points that follow the chest and shoulders; the skirt
 * shears between the leaned waist and a hem that trails the motion.
 *
 * `held` is a slot for attached props: drawn between the fingers (back hand
 * layer) and the thumbs (front layer), so a held sheet sits in the grip.
 */
import type { ReactNode } from 'react';
import { apply, toSvg, type Mat } from '@/utils/matrix';
import { bodyPoint, Brow, Eye, Hand, Limb, Mouth, type ArmGeom, type EyeStyle, type LineStyle, type Vec } from '../concepts/kit';
import type { BodyState, FaceParams, RigState } from '../rig';
import { fieldOfficerGeometry } from './geometry';
import { GENERAL_SPEC, type FieldSketchSpec } from './spec';

/** The General's palette (kept for existing imports). */
export const FO_COLORS = GENERAL_SPEC.colors;
const LINE_W = 3.5;
const SLEEVE = 26;
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const P = (x: number, y: number): Vec => ({ x, y });

/**
 * Body-local point → hip-lean space: turn shift, shoulder raise, squash, and
 * a chest bend weighted from 0 (waist) to 1 (chest and above).
 */
function coatPoint(spec: FieldSketchSpec, b: BodyState, p: Vec, detail = false): Vec {
  const x = p.x + b.bodyTurn * (detail ? 12 : 4);
  let y = p.y;
  const shoulderZone = spec.coat.shoulderEdgeY + 24;
  if (p.y < shoulderZone) {
    const w = clamp01((shoulderZone - p.y) / 55);
    const raise = p.x < -10 ? b.shoulderL : p.x > 10 ? b.shoulderR : (b.shoulderL + b.shoulderR) / 2;
    y -= raise * w;
  }
  const q = bodyPoint(b, spec.hip, { x, y });
  const cp = bodyPoint(b, spec.hip, { x: 0, y: spec.chestPivotY });
  const w = clamp01((spec.chestPivotY + 40 - p.y) / 100);
  const a = (b.chestLean * w * Math.PI) / 180;
  const dx = q.x - cp.x;
  const dy = q.y - cp.y;
  return { x: cp.x + dx * Math.cos(a) - dy * Math.sin(a), y: cp.y + dx * Math.sin(a) + dy * Math.cos(a) };
}

type Cmd = ['M' | 'L', Vec] | ['Q', Vec, Vec] | ['Z'];

function coatPath(spec: FieldSketchSpec, b: BodyState, cmds: Cmd[], detail = false): string {
  return cmds
    .map((c) => {
      if (c[0] === 'Z') return 'Z';
      if (c[0] === 'Q') {
        const a = coatPoint(spec, b, c[1], detail);
        const e = coatPoint(spec, b, c[2], detail);
        return `Q ${a.x} ${a.y} ${e.x} ${e.y}`;
      }
      const p = coatPoint(spec, b, c[1], detail);
      return `${c[0]} ${p.x} ${p.y}`;
    })
    .join(' ');
}

function UpperCoat({ spec, b }: { spec: FieldSketchSpec; b: BodyState }) {
  const C = spec.colors;
  const k = spec.coat;
  const path = (cmds: Cmd[], detail = false) => coatPath(spec, b, cmds, detail);
  const outline = path([
    ['M', P(-k.topX, k.topY)],
    ['Q', P(-(k.shoulderEdgeX - 2), k.topY + 8), P(-k.shoulderEdgeX, k.shoulderEdgeY)],
    ['L', P(-k.waistX, k.waistY)],
    ['L', P(k.waistX, k.waistY)],
    ['L', P(k.shoulderEdgeX, k.shoulderEdgeY)],
    ['Q', P(k.shoulderEdgeX - 2, k.topY + 8), P(k.topX, k.topY)],
    ['Q', P(0, k.topY - 10), P(-k.topX, k.topY)],
    ['Z'],
  ]);
  const ex = k.shoulderEdgeX;
  const shade = path([
    ['M', P(ex * 0.395, k.topY + 4)],
    ['Q', P(ex * 0.816, k.shoulderEdgeY - 6), P(ex * 0.842, spec.chestPivotY + 10)],
    ['L', P(k.waistX * 0.84, k.waistY - 2)],
    ['L', P(k.waistX * 0.494, k.waistY - 2)],
    ['Q', P(ex * 0.579, spec.chestPivotY + 10), P(ex * 0.395, k.topY + 4)],
    ['Z'],
  ]);
  const seam = path([['M', P(2, k.topY + 6)], ['L', P(3, k.waistY - 2)]], true);
  const strap =
    k.strap === 'sam'
      ? path([['M', P(-k.topX * 0.89, k.topY + 4)], ['L', P(30, k.beltTop)]], true)
      : path([['M', P(k.topX * 0.85, k.topY + 4)], ['L', P(-k.waistX * 0.8, k.beltTop)]], true);
  const collar = path(
    [['M', P(-k.collarHalf, k.collarTop)], ['L', P(k.collarHalf, k.collarTop)], ['L', P(k.collarHalf + 2, k.topY + 2)], ['Q', P(0, k.topY + 8), P(-(k.collarHalf + 2), k.topY + 2)], ['Z']],
    true,
  );
  const tab = (x: number) => path([['M', P(x, k.collarTop + 6)], ['L', P(x + 10, k.collarTop + 6)], ['L', P(x + 10, k.collarTop + 15)], ['L', P(x, k.collarTop + 15)], ['Z']], true);
  const belt = path([['M', P(-(k.waistX + 1), k.beltTop)], ['L', P(k.waistX + 1, k.beltTop)], ['L', P(k.waistX + 1, k.beltBottom)], ['L', P(-(k.waistX + 1), k.beltBottom)], ['Z']]);
  const buckle = coatPoint(spec, b, P(0, (k.beltTop + k.beltBottom) / 2), true);
  const pocket = (sx: number) => {
    const cx = sx * k.topX * 0.5;
    const y = k.topY + 42;
    return path([['M', P(cx - 10, y)], ['L', P(cx + 10, y)], ['L', P(cx + 10, y + 16)], ['L', P(cx - 10, y + 16)], ['Z']], true);
  };
  return (
    <g>
      <path d={outline} fill={C.coat} stroke={C.ink} strokeWidth={LINE_W} strokeLinejoin="round" />
      <path d={shade} fill={C.coatShade} />
      <path d={seam} stroke={C.ink} strokeWidth={2.2} />
      {k.pockets &&
        [-1, 1].map((sx) => (
          <path key={sx} d={pocket(sx)} fill={C.coat} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" />
        ))}
      {k.buttons.ys.map((y) => {
        const p = coatPoint(spec, b, P(k.buttons.x, y), true);
        return <circle key={y} cx={p.x} cy={p.y} r={k.pockets ? 2.8 : 3.4} fill={C.brass} />;
      })}
      <path d={belt} fill={C.strap === '#6B4A30' ? '#3A2E25' : C.strap} />
      <rect x={buckle.x - 9} y={buckle.y - (k.beltBottom - k.beltTop + 3) / 2} width={18} height={k.beltBottom - k.beltTop + 3} rx={2} fill="none" stroke={C.brass} strokeWidth={2.5} />
      <path d={strap} stroke={C.strap} strokeWidth={6} />
      <path d={collar} fill={C.coat} stroke={C.ink} strokeWidth={LINE_W} strokeLinejoin="round" />
      <path d={tab(-k.collarHalf + 2)} fill={C.facing} />
      <path d={tab(k.collarHalf - 12)} fill={C.facing} />
    </g>
  );
}

/** Satchel hanging at the hip on the strap (messenger kit). */
function Satchel({ spec, b }: { spec: FieldSketchSpec; b: BodyState }) {
  const C = spec.colors;
  const k = spec.coat;
  const top = coatPoint(spec, b, P(-k.waistX - 6, k.hemY - 30), true);
  return (
    <g transform={`translate(${top.x} ${top.y})`}>
      <path d="M -16 0 L 22 0 L 24 42 Q 4 48 -16 42 Z" fill={C.strap} stroke={C.ink} strokeWidth={LINE_W - 0.5} strokeLinejoin="round" />
      <path d="M -16 0 L 22 0 L 21 16 Q 4 20 -15 16 Z" fill="#7C5A3C" stroke={C.ink} strokeWidth={2} strokeLinejoin="round" />
      <circle cx={3} cy={14} r={2.6} fill={C.brass} />
    </g>
  );
}

/**
 * Coat skirt: top corners follow the leaned waist; the hem stays with the
 * legs and trails body motion (`hemSway`, degrees of follow-through).
 */
function CoatSkirt({ spec, b, upper }: { spec: FieldSketchSpec; b: BodyState; upper: Mat }) {
  const C = spec.colors;
  const k = spec.coat;
  const sq = (p: Vec) => bodyPoint(b, spec.hip, p);
  const tl = apply(upper, sq({ x: -k.waistX, y: k.beltTop + 8 }));
  const tr = apply(upper, sq({ x: k.waistX, y: k.beltTop + 8 }));
  const ml = apply(upper, sq({ x: -(k.waistX + 1), y: k.waistY + 10 }));
  const mr = apply(upper, sq({ x: k.waistX + 1, y: k.waistY + 10 }));
  // Short tunics swing less than a greatcoat.
  const sway = b.hemSway * 2.4 * clamp01((k.waistY - k.hemY) / -158);
  const root = (p: Vec, swing = 0) => ({ x: b.rootX + p.x * b.rootScaleX + swing, y: b.rootY + p.y * b.rootScaleY + Math.abs(swing) * 0.08 });
  const bl = root({ x: -k.hemX, y: k.hemY }, sway);
  const br = root({ x: k.hemX, y: k.hemY }, sway);
  const bm = root({ x: 0, y: k.hemY + 8 }, sway);
  const split = { x: (tl.x + tr.x) / 2 + b.bodyTurn * 12, y: (tl.y + tr.y) / 2 };
  const shadeTop = { x: tl.x + (tr.x - tl.x) * 0.75, y: tl.y + (tr.y - tl.y) * 0.75 };
  const shadeBot = root({ x: k.hemX * 0.478, y: k.hemY + 4 }, sway);
  const splitBot = root({ x: 2 + b.bodyTurn * 12, y: k.hemY + 6 }, sway);
  return (
    <g>
      <path
        d={`M ${tl.x} ${tl.y} L ${ml.x} ${ml.y} L ${bl.x} ${bl.y} Q ${bm.x} ${bm.y} ${br.x} ${br.y} L ${mr.x} ${mr.y} L ${tr.x} ${tr.y} Z`}
        fill={C.coat}
        stroke={C.ink}
        strokeWidth={LINE_W}
        strokeLinejoin="round"
      />
      <path d={`M ${shadeTop.x} ${shadeTop.y} L ${tr.x} ${tr.y} L ${mr.x} ${mr.y} L ${br.x - 2} ${br.y} Q ${(br.x + shadeBot.x) / 2} ${br.y + 3} ${shadeBot.x} ${shadeBot.y} Z`} fill={C.coatShade} />
      {k.strap === 'sam' && <path d={`M ${split.x} ${split.y} L ${splitBot.x} ${splitBot.y}`} stroke={C.ink} strokeWidth={2} />}
    </g>
  );
}

function Legs({ spec, b }: { spec: FieldSketchSpec; b: BodyState }) {
  const C = spec.colors;
  const lx = spec.legX;
  const hw = spec.legWidth / 2;
  const top = spec.legTopY;
  const leg = (s: 1 | -1) => {
    const swing = s === 1 ? b.legRSwing : b.legLSwing;
    return (
      <g key={s} transform={`rotate(${-s * b.legSpread + swing} ${s * lx} ${spec.hip.y}) scale(${s} 1)`}>
        <path d={`M ${lx - hw + 1} ${top} L ${lx + hw + 1} ${top} L ${lx + hw - 3} -54 L ${lx - hw + 7} -54 Z`} fill={C.trousers} stroke={C.ink} strokeWidth={LINE_W} strokeLinejoin="round" />
        {spec.legStyle === 'boots' ? (
          <path d={`M ${lx - hw + 5} -64 L ${lx + hw - 1} -64 L ${lx + hw + 1} -10 Q ${lx + hw + 19} -8 ${lx + hw + 21} -2 L ${lx + hw + 21} 0 L ${lx - hw + 5} 0 Z`} fill={C.boots} stroke={C.ink} strokeWidth={LINE_W} strokeLinejoin="round" />
        ) : (
          <g>
            {/* Puttees: wrapped cloth up the shin, then a laced ankle boot */}
            <path d={`M ${lx - hw + 2} -176 L ${lx + hw - 1} -176 L ${lx + hw - 2} -46 L ${lx - hw + 4} -46 Z`} fill={C.gaiter} stroke={C.ink} strokeWidth={LINE_W - 0.5} strokeLinejoin="round" />
            {[-150, -124, -98, -72].map((y) => (
              <path key={y} d={`M ${lx - hw + 3} ${y} L ${lx + hw - 2} ${y - 10}`} stroke="#7E7355" strokeWidth={2} />
            ))}
            <path d={`M ${lx - hw + 3} -48 L ${lx + hw - 1} -48 L ${lx + hw + 1} -10 Q ${lx + hw + 15} -8 ${lx + hw + 17} -2 L ${lx + hw + 17} 0 L ${lx - hw + 3} 0 Z`} fill={C.boots} stroke={C.ink} strokeWidth={LINE_W} strokeLinejoin="round" />
          </g>
        )}
      </g>
    );
  };
  return (
    <g>
      {leg(-1)}
      {leg(1)}
    </g>
  );
}

/** Scale a feature horizontally about its own centre (3/4 turn foreshortening). */
const squeeze = (cx: number, cy: number, sx: number, dx: number, dy: number) =>
  `translate(${cx + dx} ${cy + dy}) scale(${sx} 1) translate(${-cx} ${-cy})`;

function Face({ spec, face, b, uid }: { spec: FieldSketchSpec; face: FaceParams; b: BodyState; uid: string }) {
  const C = spec.colors;
  const F = spec.face;
  const EYE: EyeStyle = { ...F.eye, white: C.white, skin: C.skin, ink: C.ink };
  const turn = Math.max(-1, Math.min(1, b.headTurn));
  const fx = turn * 9;
  const fy = b.headPitch * 7;
  const eyeL = { sx: 1 - Math.max(0, -turn) * 0.28 + Math.max(0, turn) * 0.06, dx: fx - Math.max(0, -turn) * 2 };
  const eyeR = { sx: 1 - Math.max(0, turn) * 0.28 + Math.max(0, -turn) * 0.06, dx: fx + Math.max(0, turn) * 2 };
  const browAvg = (face.browLAngle + face.browRAngle) / 2;
  const knit = clamp01((browAvg - 6) / 14);
  const worry = clamp01((-browAvg - 8) / 12);
  const smile = face.mouth === 'grin' || face.mouth === 'smile' || face.mouth === 'smirk' ? 1 : 0;
  const jaw = face.mouth === 'open' ? 4 : 0;
  const by = F.browY;
  return (
    <g>
      <g transform={squeeze(-EYE.cx, EYE.cy, eyeL.sx, eyeL.dx, fy)}>
        <Eye face={face} side="L" s={EYE} uid={uid} />
      </g>
      <g transform={squeeze(EYE.cx, EYE.cy, eyeR.sx, eyeR.dx, fy)}>
        <Eye face={face} side="R" s={EYE} uid={uid} />
      </g>
      {knit > 0.02 && (
        <g transform={`translate(${fx} ${fy})`} opacity={knit} stroke={C.skinShade} strokeWidth={2.2} strokeLinecap="round">
          <line x1={-4} y1={by - 4} x2={-3} y2={by + 6} />
          <line x1={4} y1={by - 4} x2={3} y2={by + 6} />
        </g>
      )}
      {worry > 0.02 && (
        <g transform={`translate(${fx} ${fy})`} opacity={worry} fill="none" stroke={C.skinShade} strokeWidth={2} strokeLinecap="round">
          <path d={`M -12 ${by - 12} Q 0 ${by - 15} 12 ${by - 12}`} />
        </g>
      )}
      <g transform={`translate(${fx * 1.35} ${fy})`}>
        {F.nose === 'hook' ? (
          <path d="M -2 -4 Q 6 10 6 16 Q 2 21 -5 17" fill="none" stroke={C.ink} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <g>
            <path d="M -1 0 Q 3 8 6 12 Q 4 17 -2 15" fill="none" stroke={C.ink} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={1} cy={14} r={1.3} fill={C.ink} />
          </g>
        )}
      </g>
      <g transform={`translate(${fx * 1.15} ${fy * 1.1 + jaw})`}>
        <Mouth face={face} w={F.mouthWidth} y={F.mouthY} ink={C.ink} dark={C.dark} lineW={2.8} openGain={0.9} />
        {smile > 0 && (
          <g fill="none" stroke={C.skinShade} strokeWidth={2} strokeLinecap="round">
            <path d={`M ${-F.mouthWidth * 0.7} ${F.mouthY - 8} Q ${-F.mouthWidth * 0.88} ${F.mouthY - 2} ${-F.mouthWidth * 0.7} ${F.mouthY + 4}`} />
            <path d={`M ${F.mouthWidth * 0.7} ${F.mouthY - 8} Q ${F.mouthWidth * 0.88} ${F.mouthY - 2} ${F.mouthWidth * 0.7} ${F.mouthY + 4}`} />
          </g>
        )}
      </g>
      {F.mustache && (
        <g transform={`translate(${fx * 1.15} ${27 + fy * 1.1})`}>
          {[-1, 1].map((s) => (
            <path key={s} transform={`scale(${s} 1) rotate(${-face.mustache * 10.5} 0 0)`} d="M 0 -2 Q 12 -5 22 -1 Q 25 3 22 6 Q 10 6 0 4 Z" fill={C.hair} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" />
          ))}
        </g>
      )}
      <g transform={squeeze(-EYE.cx, by, eyeL.sx, eyeL.dx, fy)}>
        <Brow face={face} side="L" x={EYE.cx} y={by} path={F.browPath} fill={C.brow} travel={F.browTravel} />
      </g>
      <g transform={squeeze(EYE.cx, by, eyeR.sx, eyeR.dx, fy)}>
        <Brow face={face} side="R" x={EYE.cx} y={by} path={F.browPath} fill={C.brow} travel={F.browTravel} />
      </g>
    </g>
  );
}

const HEAD = 'M 0 -75 C 38 -75 52 -50 52 -14 C 52 22 46 48 30 64 Q 16 74 0 74 Q -16 74 -30 64 C -46 48 -52 22 -52 -14 C -52 -50 -38 -75 0 -75 Z';

function Headwear({ spec, b }: { spec: FieldSketchSpec; b: BodyState }) {
  const C = spec.colors;
  const turn = Math.max(-1, Math.min(1, b.headTurn));
  const lw = LINE_W;
  if (spec.headwear === 'sidecap') {
    // Boat-shaped side cap, worn tilted, sitting high on the head.
    return (
      <g transform={`translate(${b.hatX + turn * 4} ${-b.hatLift + b.headPitch * 4}) rotate(${b.hatTilt + b.capLag + 7} 0 -70)`}>
        <path d="M -40 -58 Q -36 -84 -6 -88 L 34 -82 Q 44 -70 40 -58 Q 0 -52 -40 -58 Z" fill={C.cap} stroke={C.ink} strokeWidth={lw} strokeLinejoin="round" />
        <path d="M -36 -64 Q 0 -60 38 -64" fill="none" stroke={C.ink} strokeWidth={2} opacity={0.6} />
        <path d="M -8 -87 Q 2 -74 -2 -60" fill="none" stroke={C.coatShade} strokeWidth={3} />
        <circle cx={-22 + turn * 10} cy={-68} r={4.5} fill={C.capBand} stroke={C.ink} strokeWidth={1.8} />
      </g>
    );
  }
  return (
    <g transform={`translate(${b.hatX + turn * 3} ${-b.hatLift - 6 + b.headPitch * 4}) rotate(${b.hatTilt + b.capLag} 0 -44)`}>
      <path d="M -50 -46 L -64 -86 Q 0 -102 64 -86 L 50 -46 Z" fill={C.cap} stroke={C.ink} strokeWidth={lw} strokeLinejoin="round" />
      <path d="M -50 -46 L 50 -46 L 52 -60 L -52 -60 Z" fill={C.capBand} stroke={C.ink} strokeWidth={lw} strokeLinejoin="round" />
      <path d={`M -48 -46 Q 0 ${-38 + b.headPitch * 4} 48 -46 Q 40 ${-30 + b.headPitch * 5} 0 ${-29 + b.headPitch * 5} Q -40 ${-30 + b.headPitch * 5} -48 -46 Z`} fill="#1F1B18" stroke={C.ink} strokeWidth={2.5} strokeLinejoin="round" />
      <circle cx={turn * 12} cy={-73} r={6} fill={C.brass} stroke={C.ink} strokeWidth={2} />
    </g>
  );
}

function Head({ spec, rig, uid }: { spec: FieldSketchSpec; rig: RigState; uid: string }) {
  const C = spec.colors;
  const F = spec.face;
  const { face, body: b } = rig;
  const turn = Math.max(-1, Math.min(1, b.headTurn));
  const e = F.ears;
  const earL = { x: -e.x - Math.max(0, turn) * 3 + Math.max(0, -turn) * 7, rx: e.rx * (1 - Math.max(0, -turn) * 0.5) };
  const earR = { x: e.x + Math.max(0, -turn) * 3 - Math.max(0, turn) * 7, rx: e.rx * (1 - Math.max(0, turn) * 0.5) };
  const earY = e.y - b.headPitch * 4;
  const hs = `scale(${spec.head.sx} ${spec.head.sy})`;
  return (
    <g>
      <ellipse cx={earL.x} cy={earY} rx={earL.rx} ry={e.ry} fill={C.skin} stroke={C.ink} strokeWidth={LINE_W} />
      <ellipse cx={earR.x} cy={earY} rx={earR.rx} ry={e.ry} fill={C.skin} stroke={C.ink} strokeWidth={LINE_W} />
      <g transform={hs}>
        <path d={HEAD} fill={C.skin} stroke={C.ink} strokeWidth={LINE_W / Math.min(spec.head.sx, spec.head.sy)} strokeLinejoin="round" />
        <path d={`M ${30 - turn * 10} 62 Q ${44 - turn * 8} 40 ${48 - turn * 6} 6`} fill="none" stroke={C.skinShade} strokeWidth={6} strokeLinecap="round" />
        {F.hair === 'greyTemples' && <ellipse cx={-14 + turn * 6} cy={-60} rx={16} ry={6} fill="#F0D2B2" transform={`rotate(-10 ${-14 + turn * 6} -60)`} />}
      </g>
      {F.hair === 'greyTemples' ? (
        [-1, 1].map((s) => <path key={s} d="M 44 -46 Q 54 -30 50 -10 Q 44 -24 40 -40 Z" transform={`scale(${s} 1)`} fill={C.hair} />)
      ) : (
        <g>
          {/* Dark fringe and short sides under the side cap */}
          <path d="M -42 -46 Q -30 -70 0 -70 Q 30 -70 42 -46 Q 32 -52 18 -50 Q 6 -42 -6 -50 Q -24 -46 -42 -46 Z" fill={C.hair} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" />
          {[-1, 1].map((s) => (
            <path key={s} d="M 38 -46 Q 46 -36 42 -18 Q 38 -30 34 -42 Z" transform={`scale(${s} 1)`} fill={C.hair} />
          ))}
        </g>
      )}
      {face.blush > 0.01 && (
        <g opacity={face.blush * 0.5} transform={`translate(${turn * 8} ${b.headPitch * 6})`}>
          <ellipse cx={-28} cy={18} rx={10} ry={5} fill="#D9826E" />
          <ellipse cx={28} cy={18} rx={10} ry={5} fill="#D9826E" />
        </g>
      )}
      <Face spec={spec} face={face} b={b} uid={uid} />
      <Headwear spec={spec} b={b} />
      {face.sweat > 0.01 && (
        <path d="M 44 -30 Q 50 -20 48 -16 Q 44 -12 40 -16 Q 39 -20 44 -30 Z" fill="#CFE3EA" stroke={C.ink} strokeWidth={1.8} opacity={Math.min(1, face.sweat)} />
      )}
    </g>
  );
}

/**
 * One layer of one hand, in character-local coordinates — used when a hand
 * shares a prop owned by another character and is drawn split around it.
 */
export function FieldOfficerHandLayer({ rig, side, layer, spec = GENERAL_SPEC }: { rig: RigState; side: 'L' | 'R'; layer: 'back' | 'front'; spec?: FieldSketchSpec }) {
  const g = fieldOfficerGeometry(rig.body, spec);
  const C = spec.colors;
  const a = side === 'L' ? g.armL : g.armR;
  return (
    <g transform={toSvg(g.chest)}>
      <Hand g={a} r={spec.handR} fill={C.glove} line={{ ink: C.ink, w: LINE_W }} shade={C.gloveCrease} layer={layer} />
    </g>
  );
}

export function FieldOfficerRig({
  rig,
  uid,
  held,
  spec = GENERAL_SPEC,
  hideHands,
}: {
  rig: RigState;
  uid: string;
  held?: ReactNode;
  spec?: FieldSketchSpec;
  /** Hands drawn elsewhere this frame (split around a prop another character owns). */
  hideHands?: readonly ('L' | 'R')[];
}) {
  const { body: b } = rig;
  const C = spec.colors;
  const L: LineStyle = { ink: C.ink, w: LINE_W };
  const g = fieldOfficerGeometry(b, spec);
  const { armL, armR, neck } = g;
  const back = [armL, armR].filter((a) => (a.side === 1 ? !b.armLFront : !b.armRFront));
  const front = [armL, armR].filter((a) => (a.side === 1 ? b.armLFront : b.armRFront));
  const shown = (a: ArmGeom) => !hideHands?.includes(a.side === 1 ? 'L' : 'R');
  const lift = Math.min(0.35, Math.max(0, -b.rootY) / 160);
  const upperT = toSvg(g.upper);
  const chestT = toSvg(g.chest);
  const handProps = { r: spec.handR, fill: C.glove, line: L, shade: C.gloveCrease } as const;
  const boards = (p: Vec, i: number) =>
    spec.coat.shoulderBoards === 'brass' ? (
      <rect key={i} x={p.x - 16} y={p.y - 14} width={32} height={9} rx={3} fill={C.brass} stroke={C.ink} strokeWidth={2.2} transform={`rotate(${i ? 8 : -8} ${p.x} ${p.y})`} />
    ) : (
      <g key={i} transform={`rotate(${i ? 10 : -10} ${p.x} ${p.y})`}>
        <rect x={p.x - 14} y={p.y - 13} width={28} height={8} rx={3} fill={C.coat} stroke={C.ink} strokeWidth={2} />
        <line x1={p.x - 12} y1={p.y - 9} x2={p.x + 12} y2={p.y - 9} stroke={C.facing} strokeWidth={1.6} />
      </g>
    );
  return (
    <g data-rig={spec.id === 'general' ? 'field-sketch' : `field-sketch:${spec.id}`}>
      <ellipse cx={b.rootX} cy={0} rx={(spec.coat.hemX - 6) * (1 - lift)} ry={9} fill={C.ink} opacity={0.14} />
      <g transform={`translate(${b.rootX} ${b.rootY}) rotate(${b.rootRotation})`}>
        <g transform={`scale(${b.rootScaleX} ${b.rootScaleY})`}>
          {/* Pelvis counter-shift over planted feet: skew about the floor line. */}
          <g transform={b.hipShift ? `skewX(${(Math.atan(b.hipShift / spec.hip.y) * 180) / Math.PI})` : undefined}>
            <Legs spec={spec} b={b} />
          </g>
        </g>
      </g>
      <g transform={chestT}>
        {back.map((a) => (
          <g key={a.side}>
            <Limb g={a} width={SLEEVE} fill={C.coatShade} line={L} />
            {shown(a) && <Hand g={a} {...handProps} layer="back" />}
            {shown(a) && <Hand g={a} {...handProps} layer="front" />}
          </g>
        ))}
      </g>
      <CoatSkirt spec={spec} b={b} upper={g.upper} />
      <g transform={upperT}>
        <UpperCoat spec={spec} b={b} />
        {spec.coat.strap === 'satchel' && <Satchel spec={spec} b={b} />}
      </g>
      <g transform={chestT}>
        {/* Head (attached at the shrug-adjusted neck, never scaled) */}
        <g transform={`translate(${neck.x + b.headX} ${neck.y + b.headY}) rotate(${b.headTilt}) translate(0 ${spec.faceOffset})`}>
          <Head spec={spec} rig={rig} uid={uid} />
        </g>
        {front.map((a) => (
          <Limb key={a.side} g={a} width={SLEEVE} fill={C.coat} line={L} />
        ))}
        {front.filter(shown).map((a) => (
          <Hand key={a.side} g={a} {...handProps} layer="back" />
        ))}
      </g>
      {held}
      <g transform={chestT}>
        {front.filter(shown).map((a) => (
          <Hand key={a.side} g={a} {...handProps} layer="front" />
        ))}
        {[armL.S, armR.S].map(boards)}
      </g>
    </g>
  );
}
