/**
 * Shared building blocks for character design concepts.
 * Every concept consumes the same humanoid RigState, so any design can drive
 * the existing poses, expressions and presets.
 */
import type { ReactElement } from 'react';
import { forearmScale, type BodyState, type FaceParams, type HandShape } from '../rig';

/** SVG ids must be valid in url(#…) references: strip spaces and punctuation. */
export const safeId = (s: string): string => s.replace(/[^A-Za-z0-9_-]/g, '_');

export interface Vec {
  x: number;
  y: number;
}

export const dir = (deg: number): Vec => {
  const r = (deg * Math.PI) / 180;
  return { x: -Math.sin(r), y: Math.cos(r) };
};
export const add = (a: Vec, b: Vec, k = 1): Vec => ({ x: a.x + b.x * k, y: a.y + b.y * k });

export interface ArmGeom {
  S: Vec;
  E: Vec;
  W: Vec;
  foreAngle: number;
  handAngle: number;
  hand: HandShape;
  side: 1 | -1;
}

export function fkArm(side: 'L' | 'R', b: BodyState, shoulder: Vec, upper: number, fore: number): ArmGeom {
  const s = side === 'L' ? 1 : -1;
  const abduct = side === 'L' ? b.armLAbduct : b.armRAbduct;
  const elbow = side === 'L' ? b.armLElbow : b.armRElbow;
  const wrist = side === 'L' ? b.armLWrist : b.armRWrist;
  const reach = side === 'L' ? b.armLReach : b.armRReach;
  const upperAngle = s * abduct;
  // Joint limit: never fold the elbow tighter than MAX_ELBOW_FOLD (no sharp V's).
  const foreAngle = s * (abduct - clampFold(elbow));
  const E = add(shoulder, dir(upperAngle), upper);
  const W = add(E, dir(foreAngle), forearmLength(fore, reach));
  return { S: shoulder, E, W, foreAngle, handAngle: foreAngle + s * wrist, hand: side === 'L' ? b.handL : b.handR, side: s };
}

/**
 * Visible forearm length. `reach` < 1 foreshortens (forearm pointing toward or
 * away from the camera, e.g. hugging a letter to the chest); it never
 * lengthens the bone — no limb stretching to meet a target.
 */
export function forearmLength(fore: number, reach: number): number {
  return fore * forearmScale(reach);
}

export const MAX_ELBOW_FOLD = 150;
/** Normalise an elbow angle to (−180, 180] and clamp its fold. */
export function clampFold(elbow: number): number {
  let e = ((elbow + 180) % 360 + 360) % 360 - 180;
  if (e <= -180) e += 360;
  return Math.max(-MAX_ELBOW_FOLD, Math.min(MAX_ELBOW_FOLD, e));
}

/**
 * Squash & stretch that never distorts the head: body points are squashed
 * about the feet, and the head is attached at the squashed neck unscaled.
 */
export function bodyPoint(b: BodyState, hip: Vec, p: Vec): Vec {
  const t = { x: hip.x + (p.x - hip.x) * b.torsoScaleX, y: hip.y + (p.y - hip.y) * b.torsoScaleY };
  return { x: t.x * b.rootScaleX, y: t.y * b.rootScaleY };
}

export interface LineStyle {
  ink: string;
  w: number; // outline width (0 = no outline)
}

/**
 * Sleeve drawn as one smooth curve through the elbow region: a quadratic
 * whose control point sits beyond the elbow, so the joint rounds off instead
 * of forming a hard corner. Tighter folds get a softer curve.
 */
export function limbPath(g: ArmGeom): { d: string; tip: Vec } {
  const mid = { x: (g.S.x + g.W.x) / 2, y: (g.S.y + g.W.y) / 2 };
  const a1 = Math.atan2(g.E.y - g.S.y, g.E.x - g.S.x);
  const a2 = Math.atan2(g.W.y - g.E.y, g.W.x - g.E.x);
  // Turn angle between the segments: 0 = straight arm, π = fully folded.
  const fold = Math.abs(((a2 - a1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  const k = 1 - 0.45 * Math.min(1, fold / 2.6);
  const C = { x: g.E.x + (g.E.x - mid.x) * k, y: g.E.y + (g.E.y - mid.y) * k };
  return { d: `M ${g.S.x} ${g.S.y} Q ${C.x} ${C.y} ${g.W.x} ${g.W.y}`, tip: C };
}

export function Limb({ g, width, fill, line, cuff }: { g: ArmGeom; width: number; fill: string; line: LineStyle; cuff?: string }) {
  const { d, tip } = limbPath(g);
  const len = Math.hypot(g.W.x - tip.x, g.W.y - tip.y) || 1;
  const fd = { x: (g.W.x - tip.x) / len, y: (g.W.y - tip.y) / len };
  const c0 = add(g.W, fd, -width * 0.55);
  return (
    <g>
      {line.w > 0 && <path d={d} fill="none" stroke={line.ink} strokeWidth={width + line.w * 2} strokeLinecap="round" strokeLinejoin="round" />}
      <path d={d} fill="none" stroke={fill} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      {cuff && <path d={`M ${c0.x} ${c0.y} L ${g.W.x} ${g.W.y}`} stroke={cuff} strokeWidth={width} strokeLinecap="butt" />}
    </g>
  );
}

export type HandLayer = 'back' | 'front';

/**
 * Interchangeable glove drawings. Local space: origin at the wrist, +y along
 * the forearm toward the fingertips, thumb on −x (mirrored per side so the
 * thumb faces the body). `grip` and `holdPaper` split into a back layer
 * (fingers, drawn behind a held prop) and a front layer (thumb, drawn over it).
 */
export function Hand({ g, r, fill, line, shade, layer = 'front' }: { g: ArmGeom; r: number; fill: string; line: LineStyle; shade?: string; layer?: HandLayer }) {
  const t = `translate(${g.W.x} ${g.W.y}) rotate(${g.handAngle}) scale(${-g.side} 1)`;
  const st = line.w > 0 ? { stroke: line.ink, strokeWidth: line.w, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const } : {};
  const crease = { fill: 'none', stroke: shade ?? line.ink, strokeWidth: Math.max(1.4, line.w * 0.55), strokeLinecap: 'round' as const };
  const shape = g.hand === 'hold' ? 'holdPaper' : g.hand;
  const split = shape === 'grip' || shape === 'holdPaper';
  if (layer === 'back' && !split) return null;
  let el: ReactElement | null = null;
  switch (shape) {
    case 'fist':
      el = (
        <g>
          <rect x={-r} y={r * 0.1} width={r * 2} height={r * 1.7} rx={r * 0.65} fill={fill} {...st} />
          <path d={`M ${-r * 0.55} ${r * 1.35} L ${r * 0.6} ${r * 1.35}`} {...crease} />
          <path d={`M ${-r} ${r * 0.7} Q ${-r * 0.2} ${r * 0.95} ${r * 0.25} ${r * 0.8}`} {...crease} />
        </g>
      );
      break;
    case 'point':
      el = (
        <g>
          <rect x={r * 0.05} y={r * 1.1} width={r * 0.6} height={r * 1.7} rx={r * 0.3} fill={fill} {...st} />
          <rect x={-r} y={r * 0.1} width={r * 1.9} height={r * 1.55} rx={r * 0.65} fill={fill} {...st} />
          <path d={`M ${-r} ${r * 0.7} Q ${-r * 0.3} ${r * 0.95} ${0} ${r * 0.8}`} {...crease} />
        </g>
      );
      break;
    case 'open':
      el = (
        <g>
          {[-0.55, 0, 0.55].map((dx, i) => (
            <rect key={i} x={r * (dx - 0.28)} y={r * 1.1} width={r * 0.56} height={r * 1.35} rx={r * 0.28} fill={fill} {...st} transform={`rotate(${dx * 16} ${r * dx} ${r * 1.2})`} />
          ))}
          <path d={`M ${-r * 0.9} ${r * 0.1} L ${-r * 0.95} ${r * 1.45} Q 0 ${r * 1.75} ${r * 0.95} ${r * 1.45} L ${r * 0.9} ${r * 0.1} Z`} fill={fill} {...st} />
          <rect x={-r * 1.75} y={r * 0.45} width={r * 0.95} height={r * 0.5} rx={r * 0.25} fill={fill} {...st} transform={`rotate(-28 ${-r * 0.9} ${r * 0.7})`} />
        </g>
      );
      break;
    case 'grip':
      el =
        layer === 'back' ? (
          <path d={`M ${-r * 0.85} ${r * 0.1} L ${r * 0.9} ${r * 0.1} L ${r * 0.95} ${r * 1.5} Q ${r * 0.2} ${r * 2.1} ${-r * 0.6} ${r * 1.7}`} fill={fill} {...st} />
        ) : (
          <path d={`M ${-r * 0.85} ${r * 0.2} Q ${-r * 1.35} ${r * 0.9} ${-r * 0.75} ${r * 1.45} Q ${-r * 0.35} ${r * 1.55} ${-r * 0.3} ${r * 1.1} Z`} fill={fill} {...st} />
        );
      break;
    case 'holdPaper':
      el =
        layer === 'back' ? (
          // Palm and fingers behind the sheet
          <path d={`M ${-r * 0.85} ${r * 0.1} L ${r * 0.9} ${r * 0.1} L ${r * 0.95} ${r * 1.55} Q 0 ${r * 1.95} ${-r * 0.8} ${r * 1.5} Z`} fill={fill} {...st} />
        ) : (
          // Thumb pressing on the front of the sheet
          <g>
            <path d={`M ${-r * 0.9} ${r * 0.25} Q ${-r * 1.0} ${r * 1.0} ${-r * 0.2} ${r * 1.35} Q ${r * 0.35} ${r * 1.45} ${r * 0.25} ${r * 1.0} Q ${-r * 0.2} ${r * 0.75} ${-r * 0.45} ${r * 0.2} Z`} fill={fill} {...st} />
            <path d={`M ${-r * 0.1} ${r * 1.05} Q ${r * 0.1} ${r * 1.15} ${r * 0.15} ${r * 1.0}`} {...crease} />
          </g>
        );
      break;
    default:
      // relaxed: fingers loosely curled, thumb resting along the side
      el = (
        <g>
          <path d={`M ${-r * 0.85} ${r * 0.1} L ${-r * 0.9} ${r * 1.4} Q ${-r * 0.2} ${r * 2.0} ${r * 0.85} ${r * 1.5} L ${r * 0.9} ${r * 0.1} Z`} fill={fill} {...st} />
          <path d={`M ${-r * 0.4} ${r * 1.45} Q ${r * 0.15} ${r * 1.6} ${r * 0.6} ${r * 1.25}`} {...crease} />
          <path d={`M ${-r * 0.85} ${r * 0.45} Q ${-r * 1.3} ${r * 0.85} ${-r * 0.95} ${r * 1.2}`} fill={fill} {...st} />
        </g>
      );
  }
  return <g transform={t}>{el}</g>;
}

export interface EyeStyle {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  pupil: number;
  look: Vec; // pupil travel
  /** How much "wide" eyes may grow (0..1); restrained designs keep this small. */
  wideGain: number;
  white: string;
  skin: string;
  ink: string;
  lineW: number;
  /** Draw an outline around the eye white. */
  outline: boolean;
}

export function Eye({ face, side, s, uid }: { face: FaceParams; side: 'L' | 'R'; s: EyeStyle; uid: string }) {
  const sign = side === 'L' ? -1 : 1;
  const cx = s.cx * sign;
  const open = Math.max(0, (side === 'L' ? face.eyeOpenL : face.eyeOpenR) * (1 - face.blink));
  const wide = Math.max(0, open - 1) * s.wideGain;
  const rx = s.rx * (1 + wide * 0.3);
  const ry = s.ry * (1 + wide * 0.8);
  const lidOpen = Math.min(1, open);
  const lidY = s.cy - ry + (1 - lidOpen) * 2 * ry;
  const tilt = -sign * face.lidTilt;
  const lowY = s.cy + ry - face.lowerLid * 2 * ry;
  const pr = s.pupil * (0.75 + 0.25 * face.pupilScale);
  const px = cx + face.lookX * s.look.x;
  const py = s.cy + face.lookY * s.look.y;
  const clip = `${safeId(uid)}-eye${side}`;
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <ellipse cx={cx} cy={s.cy} rx={rx} ry={ry} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <ellipse cx={cx} cy={s.cy} rx={rx} ry={ry} fill={s.white} />
        <circle cx={px} cy={py} r={pr} fill={s.ink} />
        <path d={`M ${cx - rx * 2} ${lowY + 2} Q ${cx} ${lowY - 3} ${cx + rx * 2} ${lowY + 2} L ${cx + rx * 2} ${s.cy + ry * 3} L ${cx - rx * 2} ${s.cy + ry * 3} Z`} fill={s.skin} />
        <g transform={`rotate(${tilt} ${cx} ${lidY})`}>
          <rect x={cx - rx * 3} y={lidY - ry * 4} width={rx * 6} height={ry * 4} fill={s.skin} />
          <line x1={cx - rx * 3} y1={lidY} x2={cx + rx * 3} y2={lidY} stroke={s.ink} strokeWidth={s.lineW} />
        </g>
      </g>
      {s.outline && <ellipse cx={cx} cy={s.cy} rx={rx} ry={ry} fill="none" stroke={s.ink} strokeWidth={s.lineW * 0.8} />}
    </g>
  );
}

export function Brow({ face, side, x, y, path, fill, travel = 1 }: { face: FaceParams; side: 'L' | 'R'; x: number; y: number; path: string; fill: string; travel?: number }) {
  const sgn = side === 'L' ? -1 : 1;
  const by = y + (side === 'L' ? face.browLY : face.browRY) * travel;
  const a = side === 'L' ? face.browLAngle : face.browRAngle;
  return (
    <g transform={`translate(${x * sgn} ${by}) scale(${sgn} 1) rotate(${-a})`}>
      <path d={path} fill={fill} />
    </g>
  );
}

/** Restrained mouth set. `w` is the neutral mouth width. */
export function Mouth({ face, w, y, ink, dark, lineW, openGain = 1 }: { face: FaceParams; w: number; y: number; ink: string; dark: string; lineW: number; openGain?: number }) {
  const h = (w * face.mouthWidth) / 2;
  const line = { fill: 'none', stroke: ink, strokeWidth: lineW, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const talk = face.mouthOpen > 0.15;
  let el: ReactElement;
  if (talk && face.mouth !== 'open' && face.mouth !== 'grimace') {
    const ry = (1.5 + 6 * Math.min(1, face.mouthOpen)) * (w / 24);
    el = <ellipse cx={0} cy={ry * 0.6} rx={h * 0.65} ry={ry} fill={dark} />;
  } else {
    switch (face.mouth) {
      case 'smile':
      case 'grin':
        el = face.mouth === 'grin' ? (
          <path d={`M ${-h} -2 Q 0 ${h * 0.9} ${h} -2 Q 0 ${h * 0.35} ${-h} -2 Z`} fill={dark} stroke={ink} strokeWidth={lineW * 0.7} strokeLinejoin="round" />
        ) : (
          <path d={`M ${-h} -2 Q 0 ${h * 0.5} ${h} -2`} {...line} />
        );
        break;
      case 'smirk':
        el = <path d={`M ${-h * 0.8} 1 Q ${h * 0.3} 3 ${h} ${-h * 0.35}`} {...line} />;
        break;
      case 'frown':
        el = <path d={`M ${-h} ${h * 0.25} Q 0 ${-h * 0.3} ${h} ${h * 0.25}`} {...line} />;
        break;
      case 'open': {
        const ry = h * (0.5 + 0.35 * openGain);
        el = <ellipse cx={0} cy={ry * 0.55} rx={h * 0.55} ry={ry} fill={dark} stroke={ink} strokeWidth={lineW * 0.7} />;
        break;
      }
      case 'o':
        el = <ellipse cx={0} cy={2} rx={h * 0.35} ry={h * 0.45} fill={dark} />;
        break;
      case 'grimace':
        el = (
          <g>
            <rect x={-h} y={-h * 0.25} width={h * 2} height={h * 0.6} rx={h * 0.2} fill="#F3EEE2" stroke={ink} strokeWidth={lineW * 0.7} />
            <path d={`M ${-h} ${h * 0.05} L ${h} ${h * 0.05}`} stroke={ink} strokeWidth={lineW * 0.5} />
          </g>
        );
        break;
      case 'wavy': {
        const q = h / 2;
        el = <path d={`M ${-h} 0 q ${q / 2} -3 ${q} 0 t ${q} 0 t ${q} 0 t ${q} 0`} {...line} />;
        break;
      }
      case 'pout':
        el = <path d={`M ${h * 0.1} 1 Q ${h * 0.5} -2 ${h * 0.9} 2`} {...line} />;
        break;
      default:
        el = <path d={`M ${-h} 0 L ${h} 0`} {...line} />;
    }
  }
  return <g transform={`translate(0 ${y})`}>{el}</g>;
}
