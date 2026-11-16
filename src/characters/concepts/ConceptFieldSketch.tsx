/**
 * Concept A — "Field Sketch".
 * Editorial-illustration restraint: ~5 heads tall, thin even ink line (3.5),
 * small almond eyes, slate greatcoat, low peaked cap. Acting comes from
 * posture and brows rather than big eyes.
 */
import type { RigState } from '../rig';
import { bodyPoint, Brow, Eye, fkArm, Hand, Limb, Mouth, type EyeStyle, type LineStyle } from './kit';

const C = {
  ink: '#2B2622',
  coat: '#4A5868',
  coatShade: '#3C4856',
  trousers: '#3E3B38',
  boots: '#26211E',
  skin: '#E6BE98',
  skinShade: '#D3A57F',
  glove: '#7A5C44',
  hair: '#A7A29A',
  brass: '#B8954A',
  red: '#8E3B2E',
  white: '#F6F2EA',
  dark: '#4A231D',
  paper: '#F2ECDD',
};
const L: LineStyle = { ink: C.ink, w: 3.5 };
const HIP = { x: 0, y: -300 };
const NECK = { x: 0, y: -532 };
const SH_L = { x: -60, y: -512 };
const SH_R = { x: 60, y: -512 };
export const FIELD_BOUNDS = { x: -150, y: -730, width: 300, height: 740 };

const eye: EyeStyle = { cx: 21, cy: -6, rx: 9.5, ry: 7, pupil: 3.8, look: { x: 4.5, y: 3 }, wideGain: 0.45, white: C.white, skin: C.skin, ink: C.ink, lineW: 2.6, outline: false };
const BROW = 'M -15 3 Q -12 -4 0 -4.5 Q 11 -4.5 15 -1 Q 11 2 0 2.5 Q -9 3 -14 7 Z';

export function ConceptFieldSketch({ rig, uid }: { rig: RigState; uid: string }) {
  const { body: b, face } = rig;
  const hip = bodyPoint(b, HIP, HIP);
  const armL = fkArm('L', b, bodyPoint(b, HIP, SH_L), 118, 104);
  const armR = fkArm('R', b, bodyPoint(b, HIP, SH_R), 118, 104);
  const neck = bodyPoint(b, HIP, NECK);
  const back = [armL, armR].filter((g) => (g.side === 1 ? !b.armLFront : !b.armRFront));
  const front = [armL, armR].filter((g) => (g.side === 1 ? b.armLFront : b.armRFront));
  const squash = `scale(${b.rootScaleX} ${b.rootScaleY}) translate(${HIP.x} ${HIP.y}) scale(${b.torsoScaleX} ${b.torsoScaleY}) translate(${-HIP.x} ${-HIP.y})`;
  const lift = Math.min(0.35, Math.max(0, -b.rootY) / 160);
  return (
    <g>
      <ellipse cx={b.rootX} cy={0} rx={86 * (1 - lift)} ry={9} fill={C.ink} opacity={0.14} />
      <g transform={`translate(${b.rootX} ${b.rootY}) rotate(${b.rootRotation})`}>
        {/* Legs */}
        <g transform={`scale(${b.rootScaleX} ${b.rootScaleY})`}>
          {[-1, 1].map((s) => (
            <g key={s} transform={`rotate(${-s * b.legSpread} ${s * 24} -300) scale(${s} 1)`}>
              <path d="M 6 -200 L 44 -200 L 40 -54 L 12 -54 Z" fill={C.trousers} stroke={C.ink} strokeWidth={L.w} strokeLinejoin="round" />
              <path d="M 10 -64 L 42 -64 L 44 -10 Q 62 -8 64 -2 L 64 0 L 10 0 Z" fill={C.boots} stroke={C.ink} strokeWidth={L.w} strokeLinejoin="round" />
            </g>
          ))}
        </g>
        <g transform={`rotate(${b.torsoLean} ${hip.x} ${hip.y})`}>
          {back.map((g) => (
            <g key={g.side}>
              <Limb g={g} width={26} fill={C.coatShade} line={L} />
              <Hand g={g} r={12} fill={C.glove} line={L} />
            </g>
          ))}
          {/* Greatcoat */}
          <g transform={squash}>
            <path
              d="M -56 -530 Q -74 -522 -76 -494 L -82 -310 L -94 -150 Q -48 -142 0 -144 Q 48 -142 94 -150 L 82 -310 L 76 -494 Q 74 -522 56 -530 Q 0 -540 -56 -530 Z"
              fill={C.coat}
              stroke={C.ink}
              strokeWidth={L.w}
              strokeLinejoin="round"
            />
            <path d="M 30 -526 Q 62 -500 64 -420 L 70 -310 L 82 -152 Q 60 -146 40 -146 Q 46 -330 30 -526 Z" fill={C.coatShade} />
            <path d="M 2 -524 L 4 -146" stroke={C.ink} strokeWidth={2.2} />
            {[-496, -462, -428, -394].map((y) => (
              <circle key={y} cx={-8} cy={y} r={3.4} fill={C.brass} />
            ))}
            <rect x={-80} y={-336} width={160} height={14} fill="#3A2E25" />
            <rect x={-9} y={-338} width={18} height={18} rx={2} fill="none" stroke={C.brass} strokeWidth={2.5} />
            <path d="M -50 -526 L 30 -336" stroke="#3A2E25" strokeWidth={6} />
            <path d="M 0 -300 L 0 -146" stroke={C.ink} strokeWidth={2} />
            {/* Collar tabs */}
            <path d="M -22 -548 L 22 -548 L 24 -528 Q 0 -522 -24 -528 Z" fill={C.coat} stroke={C.ink} strokeWidth={L.w} strokeLinejoin="round" />
            <rect x={-20} y={-542} width={10} height={9} fill={C.red} />
            <rect x={10} y={-542} width={10} height={9} fill={C.red} />
          </g>
          {/* Head */}
          <g transform={`translate(${neck.x + b.headX} ${neck.y + b.headY}) rotate(${b.headTilt}) translate(0 -70)`}>
            {[-1, 1].map((s) => (
              <ellipse key={s} cx={51 * s} cy={2} rx={7} ry={12} fill={C.skin} stroke={C.ink} strokeWidth={L.w} />
            ))}
            <path d="M 0 -75 C 38 -75 52 -50 52 -14 C 52 22 46 48 30 64 Q 16 74 0 74 Q -16 74 -30 64 C -46 48 -52 22 -52 -14 C -52 -50 -38 -75 0 -75 Z" fill={C.skin} stroke={C.ink} strokeWidth={L.w} strokeLinejoin="round" />
            <path d="M 30 62 Q 44 40 48 6" fill="none" stroke={C.skinShade} strokeWidth={6} strokeLinecap="round" />
            {[-1, 1].map((s) => (
              <path key={s} d="M 44 -46 Q 54 -30 50 -10 Q 44 -24 40 -40 Z" transform={`scale(${s} 1)`} fill={C.hair} />
            ))}
            {face.blush > 0.01 && (
              <g opacity={face.blush * 0.5}>
                <ellipse cx={-30} cy={18} rx={10} ry={5} fill="#D9826E" />
                <ellipse cx={30} cy={18} rx={10} ry={5} fill="#D9826E" />
              </g>
            )}
            <Eye face={face} side="L" s={eye} uid={uid} />
            <Eye face={face} side="R" s={eye} uid={uid} />
            {/* Nose: a single confident hook */}
            <path d="M -2 -4 Q 6 10 6 16 Q 2 21 -5 17" fill="none" stroke={C.ink} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
            <Mouth face={face} w={22} y={40} ink={C.ink} dark={C.dark} lineW={2.8} openGain={0.7} />
            {/* Clipped mustache */}
            <g transform={`translate(0 27)`}>
              {[-1, 1].map((s) => (
                <path key={s} transform={`scale(${s} 1) rotate(${-face.mustache * 7} 0 0)`} d="M 0 -2 Q 12 -5 22 -1 Q 25 3 22 6 Q 10 6 0 4 Z" fill={C.hair} stroke={C.ink} strokeWidth={2} strokeLinejoin="round" />
              ))}
            </g>
            {/* Peaked cap */}
            <g transform={`translate(${b.hatX} ${-b.hatLift - 6}) rotate(${b.hatTilt} 0 -44)`}>
              <path d="M -50 -46 L -64 -86 Q 0 -102 64 -86 L 50 -46 Z" fill={C.coat} stroke={C.ink} strokeWidth={L.w} strokeLinejoin="round" />
              <path d="M -50 -46 L 50 -46 L 52 -60 L -52 -60 Z" fill={C.red} stroke={C.ink} strokeWidth={L.w} strokeLinejoin="round" />
              <path d="M -48 -46 Q 0 -38 48 -46 Q 40 -30 0 -29 Q -40 -30 -48 -46 Z" fill="#1F1B18" stroke={C.ink} strokeWidth={2.5} strokeLinejoin="round" />
              <circle cx={0} cy={-73} r={6} fill={C.brass} stroke={C.ink} strokeWidth={2} />
            </g>
            <Brow face={face} side="L" x={21} y={-20} path={BROW} fill="#3E3832" travel={0.5} />
            <Brow face={face} side="R" x={21} y={-20} path={BROW} fill="#3E3832" travel={0.5} />
            {face.sweat > 0.01 && <path d="M 44 -30 Q 50 -20 48 -16 Q 44 -12 40 -16 Q 39 -20 44 -30 Z" fill="#CFE3EA" stroke={C.ink} strokeWidth={1.8} opacity={face.sweat} />}
          </g>
          {front.map((g) => (
            <Limb key={g.side} g={g} width={26} fill={C.coat} line={L} />
          ))}
          {b.held === 'report' && <HeldPaper l={armL.W} r={armR.W} />}
          {front.map((g) => (
            <Hand key={g.side} g={g} r={12} fill={C.glove} line={L} />
          ))}
          {[armL.S, armR.S].map((p, i) => (
            <rect key={i} x={p.x - 16} y={p.y - 14} width={32} height={9} rx={3} fill={C.brass} stroke={C.ink} strokeWidth={2.2} transform={`rotate(${i ? 8 : -8} ${p.x} ${p.y})`} />
          ))}
        </g>
      </g>
    </g>
  );
}

/** Paper tilted back toward the reader: foreshortened, seen from behind. */
function HeldPaper({ l, r }: { l: { x: number; y: number }; r: { x: number; y: number } }) {
  const cx = (l.x + r.x) / 2;
  const cy = (l.y + r.y) / 2 - 22;
  return (
    <g transform={`translate(${cx} ${cy})`}>
      <path d="M -46 -40 L 46 -40 L 54 30 L -54 30 Z" fill={C.paper} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
      <g stroke={C.ink} opacity={0.16} strokeWidth={2.5}>
        {[-24, -12, 0, 12].map((y) => (
          <line key={y} x1={-36} y1={y} x2={34} y2={y} />
        ))}
      </g>
    </g>
  );
}
