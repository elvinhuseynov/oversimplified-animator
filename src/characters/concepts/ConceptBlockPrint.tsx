/**
 * Concept B — "Block Print".
 * Linocut / poster heritage: no outlines, flat colour blocks with a single
 * shadow tone, angular faceted shapes, a strong silhouette (~4.5 heads).
 * Separation between overlapping parts comes from value contrast and a thin
 * dark contact edge instead of an ink line.
 */
import type { RigState } from '../rig';
import { bodyPoint, Brow, Eye, fkArm, Hand, Limb, Mouth, type EyeStyle, type LineStyle } from './kit';

const C = {
  ink: '#231E1B',
  coat: '#2C4566',
  coatShade: '#213651',
  sash: '#A9452F',
  trousers: '#D9CFBA',
  trousersShade: '#BFB39A',
  boots: '#231E1B',
  skin: '#E2B48C',
  skinShade: '#C99872',
  glove: '#EFE8D8',
  hair: '#B6B0A5',
  brass: '#C9A048',
  white: '#F6F1E6',
  dark: '#3B1C17',
  paper: '#F1EBDC',
};
const NONE: LineStyle = { ink: C.ink, w: 0 };
const EDGE: LineStyle = { ink: 'rgba(20,14,10,0.35)', w: 2 };
const HIP = { x: 0, y: -232 };
const NECK = { x: 0, y: -438 };
const SH_L = { x: -70, y: -418 };
const SH_R = { x: 70, y: -418 };
export const BLOCK_BOUNDS = { x: -150, y: -660, width: 300, height: 670 };

const eye: EyeStyle = { cx: 24, cy: -6, rx: 11, ry: 8, pupil: 4.6, look: { x: 5, y: 3.5 }, wideGain: 0.4, white: C.white, skin: C.skin, ink: C.ink, lineW: 3.2, outline: false };
const BROW = 'M -17 3 L -15 -5 L 16 -4 L 17 2 Z';

export function ConceptBlockPrint({ rig, uid }: { rig: RigState; uid: string }) {
  const { body: b, face } = rig;
  const hip = bodyPoint(b, HIP, HIP);
  const armL = fkArm('L', b, bodyPoint(b, HIP, SH_L), 100, 90);
  const armR = fkArm('R', b, bodyPoint(b, HIP, SH_R), 100, 90);
  const neck = bodyPoint(b, HIP, NECK);
  const back = [armL, armR].filter((g) => (g.side === 1 ? !b.armLFront : !b.armRFront));
  const front = [armL, armR].filter((g) => (g.side === 1 ? b.armLFront : b.armRFront));
  const squash = `scale(${b.rootScaleX} ${b.rootScaleY}) translate(${HIP.x} ${HIP.y}) scale(${b.torsoScaleX} ${b.torsoScaleY}) translate(${-HIP.x} ${-HIP.y})`;
  const lift = Math.min(0.35, Math.max(0, -b.rootY) / 160);
  const soft = { strokeLinejoin: 'round' as const, strokeWidth: 6 };
  return (
    <g>
      <ellipse cx={b.rootX} cy={0} rx={100 * (1 - lift)} ry={10} fill={C.ink} opacity={0.16} />
      <g transform={`translate(${b.rootX} ${b.rootY}) rotate(${b.rootRotation})`}>
        <g transform={`scale(${b.rootScaleX} ${b.rootScaleY})`}>
          {[-1, 1].map((s) => (
            <g key={s} transform={`rotate(${-s * b.legSpread} ${s * 30} -232) scale(${s} 1)`}>
              <path d="M 4 -236 L 56 -236 L 50 -60 L 12 -60 Z" fill={C.trousers} stroke={C.trousers} {...soft} />
              <path d="M 36 -236 L 56 -236 L 50 -60 L 40 -60 Z" fill={C.trousersShade} />
              <path d="M 8 -86 L 52 -86 L 54 -14 L 78 -8 L 78 0 L 8 0 Z" fill={C.boots} stroke={C.boots} {...soft} />
            </g>
          ))}
        </g>
        <g transform={`rotate(${b.torsoLean} ${hip.x} ${hip.y})`}>
          {back.map((g) => (
            <g key={g.side}>
              <Limb g={g} width={32} fill={C.coatShade} line={NONE} />
              <Hand g={g} r={13} fill={C.glove} line={NONE} />
            </g>
          ))}
          <g transform={squash}>
            {/* Tunic: broad angular shoulders, waisted, short flared skirt */}
            <path d="M -66 -440 L -92 -418 L -70 -262 L -86 -196 L 86 -196 L 70 -262 L 92 -418 L 66 -440 Z" fill={C.coat} stroke={C.coat} {...soft} />
            <path d="M 20 -440 L 66 -440 L 92 -418 L 70 -262 L 86 -196 L 40 -196 L 44 -262 Z" fill={C.coatShade} />
            {/* Sash */}
            <path d="M -76 -420 L -54 -432 L 76 -262 L 52 -250 Z" fill={C.sash} />
            <rect x={-74} y={-272} width={148} height={18} fill={C.ink} />
            <rect x={-10} y={-274} width={20} height={22} fill={C.brass} />
            {/* Collar */}
            <path d="M -30 -458 L 30 -458 L 34 -436 L -34 -436 Z" fill={C.sash} stroke={C.sash} strokeWidth={4} strokeLinejoin="round" />
          </g>
          <g transform={`translate(${neck.x + b.headX} ${neck.y + b.headY}) rotate(${b.headTilt}) translate(0 -66)`}>
            {[-1, 1].map((s) => (
              <rect key={s} x={s > 0 ? 50 : -62} y={-10} width={12} height={24} rx={4} fill={C.skinShade} />
            ))}
            <path d="M -54 -62 L 54 -62 L 58 18 L 38 60 L -38 60 L -58 18 Z" fill={C.skin} stroke={C.skin} strokeWidth={10} strokeLinejoin="round" />
            <path d="M 20 60 L 38 60 L 58 18 L 56 -20 Q 50 30 20 60 Z" fill={C.skinShade} />
            {[-1, 1].map((s) => (
              <path key={s} d="M 50 -44 L 62 -40 L 60 -6 L 52 -12 Z" transform={`scale(${s} 1)`} fill={C.hair} />
            ))}
            {face.blush > 0.01 && (
              <g opacity={face.blush * 0.5}>
                <rect x={-44} y={14} width={20} height={8} rx={3} fill="#D7735F" />
                <rect x={24} y={14} width={20} height={8} rx={3} fill="#D7735F" />
              </g>
            )}
            <Eye face={face} side="L" s={eye} uid={uid} />
            <Eye face={face} side="R" s={eye} uid={uid} />
            <path d="M -3 -2 L 9 20 L -8 22 Z" fill={C.skinShade} />
            <Mouth face={face} w={26} y={42} ink={C.ink} dark={C.dark} lineW={4} openGain={0.8} />
            <g transform="translate(0 30)">
              {[-1, 1].map((s) => (
                <path key={s} transform={`scale(${s} 1) rotate(${-face.mustache * 8} 0 0)`} d="M 0 -4 L 30 -2 L 36 6 L 0 6 Z" fill={C.hair} />
              ))}
            </g>
            <g transform={`translate(${b.hatX} ${-b.hatLift}) rotate(${b.hatTilt} 0 -60)`}>
              {/* Angular kepi */}
              <path d="M -52 -60 L -46 -118 L 52 -124 L 54 -60 Z" fill={C.coat} stroke={C.coat} strokeWidth={4} strokeLinejoin="round" />
              <path d="M 18 -60 L 20 -122 L 52 -124 L 54 -60 Z" fill={C.coatShade} />
              <rect x={-54} y={-74} width={108} height={14} fill={C.sash} />
              <path d="M -56 -60 L 56 -60 L 40 -46 L -40 -46 Z" fill={C.ink} />
              <rect x={-7} y={-108} width={14} height={14} fill={C.brass} transform="rotate(45 0 -101)" />
            </g>
            <Brow face={face} side="L" x={24} y={-26} path={BROW} fill={C.ink} travel={0.6} />
            <Brow face={face} side="R" x={24} y={-26} path={BROW} fill={C.ink} travel={0.6} />
            {face.sweat > 0.01 && <path d="M 50 -30 L 56 -18 L 50 -12 L 44 -18 Z" fill="#CFE3EA" opacity={face.sweat} />}
          </g>
          {front.map((g) => (
            <Limb key={g.side} g={g} width={32} fill={C.coat} line={EDGE} />
          ))}
          {b.held === 'report' && <HeldPaper l={armL.W} r={armR.W} />}
          {front.map((g) => (
            <Hand key={g.side} g={g} r={13} fill={C.glove} line={EDGE} />
          ))}
          {[armL.S, armR.S].map((p, i) => (
            <path key={i} d={`M ${p.x - 22} ${p.y - 12} L ${p.x + 22} ${p.y - 12} L ${p.x + 18} ${p.y - 2} L ${p.x - 18} ${p.y - 2} Z`} fill={C.brass} transform={`rotate(${i ? 10 : -10} ${p.x} ${p.y})`} />
          ))}
        </g>
      </g>
    </g>
  );
}

function HeldPaper({ l, r }: { l: { x: number; y: number }; r: { x: number; y: number } }) {
  const cx = (l.x + r.x) / 2;
  const cy = (l.y + r.y) / 2 - 22;
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <path d="M -48 -40 L 48 -40 L 56 30 L -56 30 Z" fill={C.paper} />
      <path d="M 20 -40 L 48 -40 L 56 30 L 28 30 Z" fill="#DDD5C2" />
    </g>
  );
}
