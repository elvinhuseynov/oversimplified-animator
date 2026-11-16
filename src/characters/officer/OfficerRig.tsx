/**
 * "The Colonel" — original campaign-table officer.
 *
 * Coordinate system: origin at the centre between the feet, y up is negative.
 * Total height ≈ 650 units. Every part is a pure function of RigState.
 * Joint pivots are listed in `OFFICER_JOINTS`; limbs are drawn as continuous
 * stroked polylines (outline pass then fill pass) so elbows never show seams.
 */
import type { ReactElement, ReactNode } from 'react';
import type { BodyState, FaceParams, HandShape, MouthShape, RigState } from '../rig';
import { OUTLINE, PALETTE as C } from '../palette';
import { safeId } from '../concepts/kit';

export const OFFICER_JOINTS = {
  hip: { x: 0, y: -150 },
  neck: { x: 0, y: -335 },
  /** Face centre relative to the neck pivot. */
  faceOffset: -118,
  shoulderL: { x: -78, y: -315 },
  shoulderR: { x: 78, y: -315 },
  hipL: { x: -36, y: -150 },
  hipR: { x: 36, y: -150 },
  upperArm: 92,
  foreArm: 82,
  /** Hat pivot (brim centre) in face space. */
  hatPivotY: -78,
} as const;

export const OFFICER_BOUNDS = { x: -150, y: -660, width: 300, height: 670 };

const SLEEVE = 34;
const J = OFFICER_JOINTS;

interface Vec {
  x: number;
  y: number;
}
const dir = (deg: number): Vec => {
  const r = (deg * Math.PI) / 180;
  return { x: -Math.sin(r), y: Math.cos(r) };
};
const add = (a: Vec, b: Vec, k = 1): Vec => ({ x: a.x + b.x * k, y: a.y + b.y * k });

interface ArmGeom {
  S: Vec;
  E: Vec;
  W: Vec;
  foreAngle: number;
  handAngle: number;
  hand: HandShape;
  side: 1 | -1;
}

export function armGeom(side: 'L' | 'R', body: BodyState, shoulder: Vec): ArmGeom {
  const s = side === 'L' ? 1 : -1;
  const abduct = side === 'L' ? body.armLAbduct : body.armRAbduct;
  const elbow = side === 'L' ? body.armLElbow : body.armRElbow;
  const wrist = side === 'L' ? body.armLWrist : body.armRWrist;
  const reach = side === 'L' ? body.armLReach : body.armRReach;
  const upperAngle = s * abduct;
  const foreAngle = s * (abduct - elbow);
  const E = add(shoulder, dir(upperAngle), J.upperArm);
  const W = add(E, dir(foreAngle), J.foreArm * reach);
  return {
    S: shoulder,
    E,
    W,
    foreAngle,
    handAngle: foreAngle + s * wrist,
    hand: side === 'L' ? body.handL : body.handR,
    side: s,
  };
}

function Sleeve({ g }: { g: ArmGeom }) {
  const d = `M ${g.S.x} ${g.S.y} L ${g.E.x} ${g.E.y} L ${g.W.x} ${g.W.y}`;
  const fd = dir(g.foreAngle);
  const c0 = add(g.W, fd, -20);
  const c1 = add(g.W, fd, -2);
  return (
    <g>
      <path d={d} fill="none" stroke={C.ink} strokeWidth={SLEEVE + OUTLINE * 2} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={C.coat} strokeWidth={SLEEVE} strokeLinecap="round" strokeLinejoin="round" />
      {/* Cuff */}
      <path d={`M ${c0.x} ${c0.y} L ${c1.x} ${c1.y}`} stroke={C.madder} strokeWidth={SLEEVE} strokeLinecap="butt" />
      <path d={`M ${c0.x} ${c0.y} L ${c1.x} ${c1.y}`} stroke={C.brass} strokeWidth={SLEEVE} strokeLinecap="butt" strokeDasharray="3 15" />
    </g>
  );
}

function Hand({ g }: { g: ArmGeom }) {
  const t = `translate(${g.W.x} ${g.W.y}) rotate(${g.handAngle}) scale(${-g.side} 1)`;
  const stroke = { stroke: C.ink, strokeWidth: OUTLINE, strokeLinejoin: 'round' as const };
  let shape: ReactElement;
  switch (g.hand) {
    case 'fist':
      shape = (
        <g>
          <circle cx={0} cy={16} r={21} fill={C.glove} {...stroke} />
          <path d="M -12 22 Q -6 27 0 22 Q 6 27 12 22" fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" />
        </g>
      );
      break;
    case 'point':
      shape = (
        <g>
          <path d="M -6 26 L -6 60 Q 0 68 6 60 L 6 26 Z" fill={C.glove} {...stroke} />
          <circle cx={0} cy={16} r={20} fill={C.glove} {...stroke} />
          <path d="M -6 30 L 6 30" stroke={C.glove} strokeWidth={8} />
        </g>
      );
      break;
    case 'hold':
    case 'holdPaper':
    case 'grip':
      shape = (
        <g>
          <rect x={-19} y={0} width={38} height={36} rx={15} fill={C.glove} {...stroke} />
          <path d="M 13 8 Q 2 14 4 26" fill="none" stroke={C.ink} strokeWidth={3.5} strokeLinecap="round" />
        </g>
      );
      break;
    default:
      shape = (
        <g>
          <path
            d="M -18 6 Q -22 34 -10 44 Q 0 50 10 44 Q 22 34 18 6 Z"
            fill={C.glove}
            {...stroke}
          />
          <ellipse cx={-17} cy={20} rx={8} ry={11} fill={C.glove} {...stroke} transform="rotate(20 -17 20)" />
          <path d="M -6 30 L -6 42 M 4 30 L 4 43" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
        </g>
      );
  }
  return (
    <g transform={t}>
      {/* Glove cuff */}
      <rect x={-20} y={-6} width={40} height={14} rx={5} fill={C.glove} {...stroke} />
      {shape}
    </g>
  );
}

function Epaulette({ at, side }: { at: Vec; side: 1 | -1 }) {
  return (
    <g transform={`translate(${at.x} ${at.y - 6}) scale(${side} 1) rotate(-10)`}>
      {[-16, -8, 0, 8, 16].map((x) => (
        <g key={x}>
          <line x1={x} y1={4} x2={x} y2={20} stroke={C.ink} strokeWidth={9} strokeLinecap="round" />
          <line x1={x} y1={4} x2={x} y2={20} stroke={C.brass} strokeWidth={4} strokeLinecap="round" />
        </g>
      ))}
      <ellipse cx={0} cy={0} rx={28} ry={12} fill={C.brass} stroke={C.ink} strokeWidth={OUTLINE} />
      <ellipse cx={-4} cy={-3} rx={14} ry={4} fill={C.brassLight} />
    </g>
  );
}

function Legs({ body }: { body: BodyState }) {
  const leg = (s: 1 | -1) => (
    <g transform={`rotate(${-s * body.legSpread} ${s * J.hipR.x} ${J.hipR.y}) scale(${s} 1)`}>
      <path d="M 8 -152 L 64 -152 L 58 -66 L 14 -66 Z" fill={C.trousers} stroke={C.ink} strokeWidth={OUTLINE} strokeLinejoin="round" />
      <path d="M 50 -150 L 47 -70" stroke={C.madder} strokeWidth={6} />
      <path
        d="M 12 -82 L 62 -82 L 66 -26 Q 90 -22 94 -10 Q 96 0 84 0 L 18 0 Q 10 0 10 -8 Z"
        fill={C.boots}
        stroke={C.ink}
        strokeWidth={OUTLINE}
        strokeLinejoin="round"
      />
      <path d="M 18 -74 L 56 -74" stroke="#55483F" strokeWidth={5} strokeLinecap="round" />
    </g>
  );
  return (
    <g>
      {leg(-1)}
      {leg(1)}
    </g>
  );
}

function Torso({ uid }: { uid: string }) {
  const coat =
    'M -66 -336 C -92 -324 -104 -292 -108 -252 C -114 -200 -118 -160 -110 -122 L -96 -110 Q -50 -102 0 -106 Q 50 -102 96 -110 L 110 -122 C 118 -160 114 -200 108 -252 C 104 -292 92 -324 66 -336 Q 0 -348 -66 -336 Z';
  const clip = `${safeId(uid)}-coat`;
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <path d={coat} />
        </clipPath>
      </defs>
      <path d={coat} fill={C.coat} />
      <g clipPath={`url(#${clip})`}>
        {/* Soft form shading on the flanks */}
        <path d="M -120 -300 C -90 -250 -92 -160 -104 -100 L -130 -100 Z" fill="#26405F" />
        <path d="M 120 -300 C 90 -250 92 -160 104 -100 L 130 -100 Z" fill="#26405F" />
        {/* Belt */}
        <rect x={-130} y={-188} width={260} height={24} fill="#2B2420" />
        <rect x={-18} y={-192} width={36} height={32} rx={4} fill={C.brass} stroke={C.ink} strokeWidth={4} />
        <rect x={-8} y={-184} width={16} height={16} rx={2} fill="none" stroke={C.ink} strokeWidth={3} />
        {/* Coat skirt split */}
        <path d="M 0 -162 L 0 -104" stroke={C.ink} strokeWidth={4} />
      </g>
      <path d={coat} fill="none" stroke={C.ink} strokeWidth={OUTLINE} strokeLinejoin="round" />
      {/* Double-breasted buttons */}
      {[-300, -264, -228].map((y) => (
        <g key={y}>
          <circle cx={-24} cy={y} r={6.5} fill={C.brass} stroke={C.ink} strokeWidth={3} />
          <circle cx={24} cy={y} r={6.5} fill={C.brass} stroke={C.ink} strokeWidth={3} />
        </g>
      ))}
      {/* Standing collar */}
      <path d="M -48 -356 L 48 -356 L 52 -324 Q 0 -312 -52 -324 Z" fill={C.madder} stroke={C.ink} strokeWidth={OUTLINE} strokeLinejoin="round" />
      <path d="M -46 -348 L 46 -348" stroke={C.brass} strokeWidth={4} strokeLinecap="round" />
    </g>
  );
}

function Mouth({ face }: { face: FaceParams }) {
  const w = 46 * face.mouthWidth;
  const h = w / 2;
  const line = { fill: 'none', stroke: C.ink, strokeWidth: 5.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const filled = { stroke: C.ink, strokeWidth: 5, strokeLinejoin: 'round' as const };
  let shape: MouthShape = face.mouth;
  const talking = face.mouthOpen > 0.15 && (shape === 'flat' || shape === 'smile' || shape === 'smirk' || shape === 'frown' || shape === 'wavy' || shape === 'pout');
  let el: ReactElement;
  if (talking) {
    const ry = 3 + 13 * Math.min(1, face.mouthOpen);
    el = (
      <g>
        <ellipse cx={0} cy={6} rx={w * 0.38} ry={ry} fill={C.mouthDark} {...filled} />
        <ellipse cx={0} cy={6 + ry * 0.55} rx={w * 0.2} ry={ry * 0.35} fill={C.tongue} />
      </g>
    );
  } else {
    switch (shape) {
      case 'smile':
        el = <path d={`M ${-h} -4 Q 0 14 ${h} -4`} {...line} />;
        break;
      case 'grin':
        el = (
          <g>
            <path d={`M ${-h} -6 L ${h} -6 Q ${h * 0.8} 24 0 26 Q ${-h * 0.8} 24 ${-h} -6 Z`} fill={C.mouthDark} {...filled} />
            <path d={`M ${-h + 5} -4 L ${h - 5} -4 L ${h - 9} 4 L ${-h + 9} 4 Z`} fill={C.eyeWhite} />
            <ellipse cx={0} cy={18} rx={h * 0.45} ry={5} fill={C.tongue} />
          </g>
        );
        break;
      case 'smirk':
        el = (
          <g>
            <path d={`M ${-h} 3 Q ${h * 0.2} 8 ${h} -9`} {...line} />
            <path d={`M ${h - 4} -14 Q ${h + 5} -9 ${h + 2} -2`} {...line} strokeWidth={4} />
          </g>
        );
        break;
      case 'frown':
        el = <path d={`M ${-h} 10 Q 0 -8 ${h} 10`} {...line} />;
        break;
      case 'open': {
        const ry = 20 + 6 * face.mouthOpen;
        el = (
          <g>
            <ellipse cx={0} cy={10} rx={19} ry={ry} fill={C.mouthDark} {...filled} />
            <ellipse cx={0} cy={10 + ry * 0.55} rx={11} ry={ry * 0.3} fill={C.tongue} />
          </g>
        );
        break;
      }
      case 'o':
        el = <ellipse cx={0} cy={6} rx={10} ry={12} fill={C.mouthDark} {...filled} />;
        break;
      case 'grimace':
        el = (
          <g>
            <rect x={-h} y={-6} width={w} height={22} rx={8} fill={C.eyeWhite} {...filled} />
            <path
              d={`M ${-h + 3} 5 L ${h - 3} 5 M ${-h / 2} -5 L ${-h / 2} 15 M 0 -5 L 0 15 M ${h / 2} -5 L ${h / 2} 15`}
              stroke={C.ink}
              strokeWidth={3}
            />
          </g>
        );
        break;
      case 'wavy': {
        const s = w / 4;
        el = <path d={`M ${-h} 2 q ${s / 2} -7 ${s} 0 t ${s} 0 t ${s} 0 t ${s} 0`} {...line} />;
        break;
      }
      case 'pout':
        el = <path d="M -4 4 Q 8 -5 20 5" {...line} />;
        break;
      default:
        el = <path d={`M ${-h} 0 Q 0 3 ${h} 0`} {...line} />;
        shape = 'flat';
    }
  }
  return <g transform="translate(0 84)">{el}</g>;
}

function Eye({ face, side, uid }: { face: FaceParams; side: 'L' | 'R'; uid: string }) {
  const s = side === 'L' ? -1 : 1;
  const cx = 38 * s;
  const cy = -6;
  const rawOpen = side === 'L' ? face.eyeOpenL : face.eyeOpenR;
  const open = Math.max(0, rawOpen * (1 - face.blink));
  const wide = Math.max(0, open - 1);
  const rx = 24 * (1 + wide * 0.45);
  const ry = 29 * (1 + wide * 0.9);
  const cyy = cy - wide * 8;
  const lidOpen = Math.min(1, open);
  const lidY = cyy - ry + (1 - lidOpen) * 2 * ry;
  // Positive tilt lowers the inner corner; inner side faces the face centre.
  const tilt = -s * face.lidTilt;
  const lowY = cyy + ry - face.lowerLid * 2 * ry;
  const px = cx + face.lookX * 10;
  const py = cyy + face.lookY * 13;
  const pr = 8.5 * face.pupilScale;
  const clip = `${safeId(uid)}-eye${side}`;
  return (
    <g>
      <defs>
        <clipPath id={clip}>
          <ellipse cx={cx} cy={cyy} rx={rx} ry={ry} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <ellipse cx={cx} cy={cyy} rx={rx} ry={ry} fill={C.eyeWhite} />
        <circle cx={px} cy={py} r={pr} fill={C.ink} />
        <circle cx={px - pr * 0.35} cy={py - pr * 0.4} r={Math.max(1.5, pr * 0.28)} fill={C.eyeWhite} />
        {/* Lower lid */}
        <g transform={`rotate(${s * face.lidTilt * -0.2} ${cx} ${lowY})`}>
          <path d={`M ${cx - 40} ${lowY + 7} Q ${cx} ${lowY - 7} ${cx + 40} ${lowY + 7} L ${cx + 40} ${cyy + 80} L ${cx - 40} ${cyy + 80} Z`} fill={C.skin} />
          <path d={`M ${cx - 40} ${lowY + 7} Q ${cx} ${lowY - 7} ${cx + 40} ${lowY + 7}`} fill="none" stroke={C.ink} strokeWidth={4} />
        </g>
        {/* Upper lid */}
        <g transform={`rotate(${tilt} ${cx} ${lidY})`}>
          <rect x={cx - 60} y={lidY - 120} width={120} height={120} fill={C.skin} />
          <line x1={cx - 60} y1={lidY} x2={cx + 60} y2={lidY} stroke={C.ink} strokeWidth={5} />
        </g>
      </g>
      <ellipse cx={cx} cy={cyy} rx={rx} ry={ry} fill="none" stroke={C.ink} strokeWidth={5} />
    </g>
  );
}

function Brow({ face, side }: { face: FaceParams; side: 'L' | 'R' }) {
  const s = side === 'L' ? -1 : 1;
  const y = -52 + (side === 'L' ? face.browLY : face.browRY);
  const angle = side === 'L' ? face.browLAngle : face.browRAngle;
  // Shape authored for the right brow (inner end at -x); mirrored for the left.
  return (
    <g transform={`translate(${40 * s} ${y}) scale(${s} 1) rotate(${-angle})`}>
      <path d="M -26 4 Q -24 -9 0 -9 Q 20 -9 28 -1 Q 20 2 0 3 Q -14 4 -20 10 Z" fill={C.brow} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
    </g>
  );
}

function Mustache({ face }: { face: FaceParams }) {
  const lobe = 'M 0 46 C 20 38 46 40 62 52 C 72 59 80 56 84 46 C 88 62 76 76 56 75 C 36 74 16 68 0 64 Z';
  const rot = face.mustache * 12;
  return (
    <g>
      <g transform={`rotate(${-rot} 4 54)`}>
        <path d={lobe} fill={C.hair} stroke={C.ink} strokeWidth={OUTLINE - 1} strokeLinejoin="round" />
        <path d="M 20 54 Q 40 52 56 60" fill="none" stroke="#7E786E" strokeWidth={3} strokeLinecap="round" />
      </g>
      <g transform={`scale(-1 1) rotate(${-rot} 4 54)`}>
        <path d={lobe} fill={C.hair} stroke={C.ink} strokeWidth={OUTLINE - 1} strokeLinejoin="round" />
        <path d="M 20 54 Q 40 52 56 60" fill="none" stroke="#7E786E" strokeWidth={3} strokeLinecap="round" />
      </g>
    </g>
  );
}

function Hat({ body }: { body: BodyState }) {
  const py = J.hatPivotY;
  return (
    <g transform={`translate(${body.hatX} ${-body.hatLift}) rotate(${body.hatTilt} 0 ${py})`}>
      <path d="M -76 -80 L -84 -168 Q 0 -184 84 -168 L 76 -80 Q 0 -90 -76 -80 Z" fill={C.coat} stroke={C.ink} strokeWidth={OUTLINE} strokeLinejoin="round" />
      <path d="M -70 -160 Q -66 -120 -62 -100" stroke={C.coatLight} strokeWidth={8} strokeLinecap="round" />
      <ellipse cx={0} cy={-170} rx={84} ry={11} fill={C.coatLight} stroke={C.ink} strokeWidth={OUTLINE} />
      <path d="M -78 -102 L 78 -102 L 76 -80 Q 0 -90 -76 -80 Z" fill={C.brass} stroke={C.ink} strokeWidth={OUTLINE - 1} strokeLinejoin="round" />
      <path d="M -84 -82 Q 0 -96 84 -82 Q 70 -60 0 -58 Q -70 -60 -84 -82 Z" fill="#241C18" stroke={C.ink} strokeWidth={OUTLINE - 1} strokeLinejoin="round" />
      <path d="M -50 -78 Q 0 -86 50 -78" fill="none" stroke="#4A3E36" strokeWidth={4} strokeLinecap="round" />
      <circle cx={0} cy={-132} r={17} fill={C.madder} stroke={C.ink} strokeWidth={5} />
      <circle cx={0} cy={-132} r={8} fill={C.eyeWhite} />
      <circle cx={0} cy={-132} r={3.5} fill={C.brass} />
      <circle cx={0} cy={-188} r={12} fill={C.madder} stroke={C.ink} strokeWidth={5} />
    </g>
  );
}

function Head({ rig, uid }: { rig: RigState; uid: string }) {
  const { face, body } = rig;
  const headShape = 'M 0 -125 C 60 -125 90 -80 92 -20 C 95 40 85 96 50 109 C 25 117 -25 117 -50 109 C -85 96 -95 40 -92 -20 C -90 -80 -60 -125 0 -125 Z';
  return (
    <g transform={`translate(0 ${J.faceOffset})`}>
      {/* Ears */}
      {[-1, 1].map((s) => (
        <g key={s}>
          <ellipse cx={90 * s} cy={6} rx={15} ry={22} fill={C.skin} stroke={C.ink} strokeWidth={OUTLINE} />
          <path d={`M ${92 * s} -4 Q ${84 * s} 6 ${92 * s} 16`} fill="none" stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
        </g>
      ))}
      {/* Grey temple tufts */}
      {[-1, 1].map((s) => (
        <path
          key={`h${s}`}
          d="M 70 -72 C 104 -66 110 -34 96 -8 C 94 -30 88 -48 74 -56 Z"
          transform={`scale(${s} 1)`}
          fill={C.hair}
          stroke={C.ink}
          strokeWidth={OUTLINE - 1}
          strokeLinejoin="round"
        />
      ))}
      <path d={headShape} fill={C.skin} stroke={C.ink} strokeWidth={OUTLINE} strokeLinejoin="round" />
      {/* Bald-top shine, only visible when the hat lifts */}
      <ellipse cx={-28} cy={-104} rx={20} ry={8} fill={C.skinLight} transform="rotate(-18 -28 -104)" />
      {face.blush > 0.01 && (
        <g opacity={face.blush * 0.75}>
          <ellipse cx={-60} cy={42} rx={20} ry={11} fill={C.blush} />
          <ellipse cx={60} cy={42} rx={20} ry={11} fill={C.blush} />
        </g>
      )}
      <Eye face={face} side="L" uid={uid} />
      <Eye face={face} side="R" uid={uid} />
      <Mouth face={face} />
      <Mustache face={face} />
      <ellipse cx={0} cy={28} rx={21} ry={19} fill={C.skinShade} stroke={C.ink} strokeWidth={OUTLINE} />
      <ellipse cx={-7} cy={21} rx={7} ry={4.5} fill={C.skinLight} />
      <Hat body={body} />
      <Brow face={face} side="L" />
      <Brow face={face} side="R" />
      {face.sweat > 0.01 && (
        <g opacity={Math.min(1, face.sweat)} transform="translate(80 -40)">
          <path d="M 0 -16 Q 10 0 8 8 Q 0 16 -8 8 Q -10 0 0 -16 Z" fill={C.sweat} stroke={C.ink} strokeWidth={3.5} strokeLinejoin="round" />
        </g>
      )}
    </g>
  );
}

function HeldReport({ l, r }: { l: Vec; r: Vec }) {
  const cx = (l.x + r.x) / 2;
  const cy = (l.y + r.y) / 2 - 30;
  const angle = (Math.atan2(r.y - l.y, r.x - l.x) * 180) / Math.PI;
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${angle})`}>
      <path d="M -60 -74 L 60 -71 L 62 74 L -62 72 Z" fill={C.letter} stroke={C.ink} strokeWidth={OUTLINE} strokeLinejoin="round" />
      {/* Ink bleeding through from the front */}
      <g opacity={0.22} stroke={C.ink} strokeWidth={4} strokeLinecap="round">
        {[-40, -22, -4, 14, 32].map((y, i) => (
          <line key={y} x1={42} y1={y} x2={i % 2 ? -24 : -40} y2={y + 1} />
        ))}
      </g>
      <path d="M -6 -80 Q 0 -66 8 -80" fill={C.madder} stroke={C.ink} strokeWidth={3} />
      <path d="M -60 -20 L 61 -18" stroke={C.paperShade} strokeWidth={3} />
    </g>
  );
}

export function OfficerRig({ rig, uid, held }: { rig: RigState; uid: string; held?: ReactNode }) {
  const b = rig.body;
  const hip = J.hip;
  const scaleAbout = (p: Vec): Vec => ({
    x: hip.x + (p.x - hip.x) * b.torsoScaleX,
    y: hip.y + (p.y - hip.y) * b.torsoScaleY,
  });
  const shoulderL = scaleAbout(J.shoulderL);
  const shoulderR = scaleAbout(J.shoulderR);
  const neck = scaleAbout(J.neck);
  const armL = armGeom('L', b, shoulderL);
  const armR = armGeom('R', b, shoulderR);
  const back = [armL, armR].filter((g) => (g.side === 1 ? !b.armLFront : !b.armRFront));
  const front = [armL, armR].filter((g) => (g.side === 1 ? b.armLFront : b.armRFront));
  const rootT = `translate(${b.rootX} ${b.rootY}) rotate(${b.rootRotation}) scale(${b.rootScaleX} ${b.rootScaleY})`;
  const torsoT = `rotate(${b.torsoLean} ${hip.x} ${hip.y})`;
  const torsoScaleT = `translate(${hip.x} ${hip.y}) scale(${b.torsoScaleX} ${b.torsoScaleY}) translate(${-hip.x} ${-hip.y})`;
  // Head-safe squash: cancel the root scale so the face never distorts.
  const headT = `translate(${neck.x + b.headX} ${neck.y + b.headY}) scale(${1 / b.rootScaleX} ${1 / b.rootScaleY}) rotate(${b.headTilt})`;
  const lift = Math.min(0.35, Math.max(0, -b.rootY) / 160);
  return (
    <g data-rig="v1">
      <ellipse cx={b.rootX} cy={0} rx={118 * (1 - lift) * b.rootScaleX} ry={14 * (1 - lift)} fill={C.ink} opacity={0.16} />
      <g transform={rootT}>
      <Legs body={b} />
      <g transform={torsoT}>
        {back.map((g) => (
          <g key={`b${g.side}`}>
            <Sleeve g={g} />
            <Hand g={g} />
          </g>
        ))}
        <g transform={torsoScaleT}>
          <Torso uid={uid} />
        </g>
        <g transform={headT}>
          <Head rig={rig} uid={uid} />
        </g>
        {front.map((g) => (
          <g key={`f${g.side}`}>
            <Sleeve g={g} />
            {b.held === 'none' && <Hand g={g} />}
          </g>
        ))}
        {b.held === 'report' && <HeldReport l={armL.W} r={armR.W} />}
        {b.held !== 'none' && front.map((g) => <Hand key={`h${g.side}`} g={g} />)}
        <Epaulette at={shoulderL} side={-1} />
        <Epaulette at={shoulderR} side={1} />
      </g>
      </g>
      {held}
    </g>
  );
}
