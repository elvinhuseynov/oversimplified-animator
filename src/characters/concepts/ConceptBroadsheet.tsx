/**
 * Concept C — "Broadsheet".
 * Satirical-print heritage simplified for animation: pompous barrel chest on
 * thin legs (~4.5 heads), long jowly face, small eyes under a heavy brow,
 * muttonchop whiskers, tall narrow kepi. Even 4 px ink line plus sparse
 * hatching on shadow sides for a printed feel.
 */
import type { RigState } from '../rig';
import { bodyPoint, Brow, Eye, fkArm, Hand, Limb, Mouth, type EyeStyle, type LineStyle } from './kit';

const C = {
  ink: '#2A2420',
  coat: '#3F5A49',
  coatShade: '#334A3C',
  trousers: '#CFC6B0',
  boots: '#2A2420',
  skin: '#E9C2A0',
  skinShade: '#D6A784',
  glove: '#F1ECE0',
  hair: '#C9C4BA',
  hairShade: '#A9A397',
  brass: '#C39A45',
  red: '#9C3B2C',
  white: '#F7F3EA',
  dark: '#4A221C',
  paper: '#F2ECDD',
};
const L: LineStyle = { ink: C.ink, w: 4 };
const HIP = { x: 0, y: -236 };
const NECK = { x: 0, y: -470 };
const SH_L = { x: -66, y: -452 };
const SH_R = { x: 66, y: -452 };
export const BROADSHEET_BOUNDS = { x: -150, y: -720, width: 300, height: 730 };

const eye: EyeStyle = { cx: 22, cy: -10, rx: 8.5, ry: 7, pupil: 3.6, look: { x: 4, y: 2.5 }, wideGain: 0.5, white: C.white, skin: C.skin, ink: C.ink, lineW: 2.8, outline: true };
const BROW = 'M -19 4 Q -18 -7 0 -8 Q 16 -8 22 -2 Q 18 1 14 0 Q 6 3 0 2 Q -10 3 -16 9 Z';

export function ConceptBroadsheet({ rig, uid }: { rig: RigState; uid: string }) {
  const { body: b, face } = rig;
  const hip = bodyPoint(b, HIP, HIP);
  const armL = fkArm('L', b, bodyPoint(b, HIP, SH_L), 104, 94);
  const armR = fkArm('R', b, bodyPoint(b, HIP, SH_R), 104, 94);
  const neck = bodyPoint(b, HIP, NECK);
  const back = [armL, armR].filter((g) => (g.side === 1 ? !b.armLFront : !b.armRFront));
  const front = [armL, armR].filter((g) => (g.side === 1 ? b.armLFront : b.armRFront));
  const squash = `scale(${b.rootScaleX} ${b.rootScaleY}) translate(${HIP.x} ${HIP.y}) scale(${b.torsoScaleX} ${b.torsoScaleY}) translate(${-HIP.x} ${-HIP.y})`;
  const lift = Math.min(0.35, Math.max(0, -b.rootY) / 160);
  const s = { stroke: C.ink, strokeWidth: L.w, strokeLinejoin: 'round' as const };
  return (
    <g>
      <ellipse cx={b.rootX} cy={0} rx={96 * (1 - lift)} ry={10} fill={C.ink} opacity={0.15} />
      <g transform={`translate(${b.rootX} ${b.rootY}) rotate(${b.rootRotation})`}>
        <g transform={`scale(${b.rootScaleX} ${b.rootScaleY})`}>
          {[-1, 1].map((k) => (
            <g key={k} transform={`rotate(${-k * b.legSpread} ${k * 26} -236) scale(${k} 1)`}>
              {/* Spindly legs under the barrel */}
              <path d="M 12 -250 L 42 -250 L 36 -62 L 16 -62 Z" fill={C.trousers} {...s} />
              <path d="M 12 -70 L 40 -70 L 42 -12 Q 64 -10 66 -2 L 66 0 L 12 0 Z" fill={C.boots} {...s} />
            </g>
          ))}
        </g>
        <g transform={`rotate(${b.torsoLean} ${hip.x} ${hip.y})`}>
          {back.map((g) => (
            <g key={g.side}>
              <Limb g={g} width={28} fill={C.coatShade} line={L} />
              <Hand g={g} r={12} fill={C.glove} line={L} />
            </g>
          ))}
          <g transform={squash}>
            {/* Barrel chest */}
            <path d="M -58 -470 Q -94 -456 -104 -380 Q -114 -300 -92 -246 Q -70 -212 0 -210 Q 70 -212 92 -246 Q 114 -300 104 -380 Q 94 -456 58 -470 Q 0 -482 -58 -470 Z" fill={C.coat} {...s} />
            <g stroke={C.coatShade} strokeWidth={3} strokeLinecap="round">
              {[0, 1, 2, 3].map((i) => (
                <line key={i} x1={74 + i * 6} y1={-410 + i * 34} x2={90 + i * 4} y2={-392 + i * 34} />
              ))}
            </g>
            <path d="M 0 -468 L 0 -212" stroke={C.ink} strokeWidth={2.5} />
            {/* Strained buttons */}
            {[-430, -392, -354, -316, -278].map((y, i) => (
              <circle key={y} cx={i === 2 || i === 3 ? 4 : 2} cy={y} r={4.5} fill={C.brass} stroke={C.ink} strokeWidth={2} />
            ))}
            {/* Medals */}
            <g transform="translate(-48 -410)">
              <rect x={-6} y={-12} width={12} height={12} fill={C.red} stroke={C.ink} strokeWidth={2} />
              <circle cx={0} cy={6} r={6} fill={C.brass} stroke={C.ink} strokeWidth={2} />
              <rect x={12} y={-12} width={12} height={12} fill="#3E5B86" stroke={C.ink} strokeWidth={2} />
              <circle cx={18} cy={6} r={6} fill={C.brass} stroke={C.ink} strokeWidth={2} />
            </g>
            <rect x={-102} y={-250} width={204} height={14} fill="#2A2420" />
            <path d="M -28 -488 L 28 -488 L 32 -466 Q 0 -458 -32 -466 Z" fill={C.red} {...s} />
          </g>
          <g transform={`translate(${neck.x + b.headX} ${neck.y + b.headY}) rotate(${b.headTilt}) translate(0 -76)`}>
            {[-1, 1].map((k) => (
              <ellipse key={k} cx={48 * k} cy={-6} rx={7} ry={12} fill={C.skin} stroke={C.ink} strokeWidth={3} />
            ))}
            {/* Long face with a heavy jaw */}
            <path d="M 0 -78 C 34 -78 46 -56 46 -28 C 48 6 56 34 50 56 Q 40 82 0 84 Q -40 82 -50 56 C -56 34 -48 6 -46 -28 C -46 -56 -34 -78 0 -78 Z" fill={C.skin} {...s} />
            {/* Muttonchop whiskers joined to the mustache */}
            {[-1, 1].map((k) => (
              <path
                key={k}
                transform={`scale(${k} 1)`}
                d={`M 44 -22 Q 62 10 54 46 Q 46 64 24 ${42 - face.mustache * 4} Q 12 ${36 - face.mustache * 5} 2 ${38 - face.mustache * 3} L 2 28 Q 18 24 30 26 Q 40 10 38 -16 Z`}
                fill={C.hair}
                {...s}
                strokeWidth={3}
              />
            ))}
            <path d="M -44 -30 Q 0 -44 44 -30" fill="none" stroke={C.skinShade} strokeWidth={5} strokeLinecap="round" />
            <Eye face={face} side="L" s={eye} uid={uid} />
            <Eye face={face} side="R" s={eye} uid={uid} />
            {/* Long nose */}
            <path d="M -4 -8 Q 2 14 12 22 Q 10 30 0 30 Q -8 28 -8 20" fill={C.skinShade} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
            <Mouth face={face} w={22} y={54} ink={C.ink} dark={C.dark} lineW={3.2} openGain={0.8} />
            <path d="M -10 74 Q 0 78 10 74" fill="none" stroke={C.skinShade} strokeWidth={3} strokeLinecap="round" />
            {face.blush > 0.01 && (
              <g opacity={face.blush * 0.5}>
                <ellipse cx={-28} cy={10} rx={9} ry={5} fill="#D9826E" />
                <ellipse cx={28} cy={10} rx={9} ry={5} fill="#D9826E" />
              </g>
            )}
            {/* Tall, narrow kepi tilted back */}
            <g transform={`translate(${b.hatX} ${-b.hatLift}) rotate(${b.hatTilt - 6} 0 -52)`}>
              <path d="M -40 -52 L -32 -142 L 34 -146 L 42 -52 Z" fill={C.coat} {...s} />
              <path d="M 14 -54 L 16 -144 L 34 -146 L 42 -54 Z" fill={C.coatShade} />
              <path d="M -42 -52 L 42 -52 L 41 -66 L -41 -66 Z" fill={C.red} {...s} strokeWidth={3} />
              <path d="M -32 -142 L 34 -146" stroke={C.brass} strokeWidth={5} />
              <path d="M -44 -52 Q 0 -44 48 -52 Q 44 -38 4 -36 Q -38 -38 -44 -52 Z" fill="#1F1B18" stroke={C.ink} strokeWidth={2.5} strokeLinejoin="round" />
              <circle cx={0} cy={-96} r={7} fill={C.brass} stroke={C.ink} strokeWidth={2.5} />
            </g>
            <Brow face={face} side="L" x={22} y={-28} path={BROW} fill="#6A635A" travel={0.55} />
            <Brow face={face} side="R" x={22} y={-28} path={BROW} fill="#6A635A" travel={0.55} />
            {face.sweat > 0.01 && <path d="M 40 -40 Q 46 -30 44 -26 Q 40 -22 36 -26 Q 35 -30 40 -40 Z" fill="#CFE3EA" stroke={C.ink} strokeWidth={1.8} opacity={face.sweat} />}
          </g>
          {front.map((g) => (
            <Limb key={g.side} g={g} width={28} fill={C.coat} line={L} />
          ))}
          {b.held === 'report' && <HeldPaper l={armL.W} r={armR.W} />}
          {front.map((g) => (
            <Hand key={g.side} g={g} r={12} fill={C.glove} line={L} />
          ))}
          {[armL.S, armR.S].map((p, i) => (
            <g key={i} transform={`translate(${p.x} ${p.y - 8}) rotate(${i ? 12 : -12})`}>
              <ellipse cx={0} cy={0} rx={22} ry={8} fill={C.brass} stroke={C.ink} strokeWidth={3} />
            </g>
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
      <path d="M -46 -40 L 46 -40 L 54 30 L -54 30 Z" fill={C.paper} stroke={C.ink} strokeWidth={3.5} strokeLinejoin="round" />
      <g stroke={C.ink} opacity={0.16} strokeWidth={2.5}>
        {[-24, -12, 0, 12].map((y) => (
          <line key={y} x1={-36} y1={y} x2={34} y2={y} />
        ))}
      </g>
    </g>
  );
}
