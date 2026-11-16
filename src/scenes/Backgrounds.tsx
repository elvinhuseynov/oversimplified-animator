import type { Background } from '@/types/project';

/**
 * World-space backdrop. Drawn larger than the frame so camera moves never
 * expose edges. Line hierarchy: background uses 2 px lines in a warm
 * low-contrast ink so characters (3.5 px) and midground props (3 px) read first.
 */
export function WorldBackground({ bg, width, height }: { bg: Background; width: number; height: number }) {
  const x0 = -width;
  const y0 = -height;
  const W = width * 3;
  const H = height * 3;
  if (bg.kind === 'plain') return <rect x={x0} y={y0} width={W} height={H} fill={bg.color} />;
  return <CommandTent width={width} height={height} base={bg.color} x0={x0} y0={y0} W={W} H={H} />;
}

const BG = {
  line: '#6E5D48',
  wall: '#D3C29E',
  wallShade: '#C4B18A',
  roof: '#BBA67E',
  pole: '#7C5D42',
  floor: '#8E7556',
  floorLine: '#76604A',
  floorDark: '#7A6349',
  rug: '#7A5444',
  rugEdge: '#654334',
  sheet: '#EAE0C6',
  land: '#C9C29B',
  forest: '#9EA27A',
  sea: '#A8B8B8',
  river: '#7E99A3',
  road: '#8A6E52',
  blue: '#4D6585',
  red: '#9A4334',
  flag: '#8C3A2D',
  fg: '#4E3F2E',
  brass: '#B8954A',
};

function CommandTent({ width, height, base, x0, y0, W, H }: { width: number; height: number; base: string; x0: number; y0: number; W: number; H: number }) {
  const floorY = 840;
  const vp = { x: width * 0.5, y: 380 };
  const boards: string[] = [];
  for (let i = -14; i <= 14; i++) {
    const bx = vp.x + i * 120;
    // Line from the floor's back edge toward the viewer, converging on the vanishing point.
    const t0 = (floorY - vp.y) / (floorY - vp.y);
    const x1 = vp.x + (bx - vp.x) * t0;
    const x2 = vp.x + (bx - vp.x) * ((height * 1.6 - vp.y) / (floorY - vp.y));
    boards.push(`M ${x1} ${floorY} L ${x2} ${height * 1.6}`);
  }
  const ln = { stroke: BG.line, strokeWidth: 2, strokeLinejoin: 'round' as const };
  return (
    <g>
      {/* Back wall (canvas) */}
      <rect x={x0} y={y0} width={W} height={H} fill={base || BG.wall} />
      {[-640, -320, 0, 320, 640, 960, 1280, 1600, 1920, 2240].map((x) => (
        <path key={x} d={`M ${x} -200 L ${x + 6} ${floorY}`} stroke={BG.wallShade} strokeWidth={3} />
      ))}
      {/* Roof slopes give the tent volume */}
      <path d={`M ${x0} 150 L ${width / 2} -60 L ${width * 2} 150 L ${width * 2} ${y0} L ${x0} ${y0} Z`} fill={BG.roof} />
      <path d={`M ${x0} 150 L ${width / 2} -60 L ${width * 2} 150`} fill="none" stroke={BG.line} strokeWidth={2} opacity={0.6} />
      {/* Warm lantern glow on the wall */}
      <defs>
        <radialGradient id="tent-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#F3DDA6" stopOpacity={0.55} />
          <stop offset="100%" stopColor="#F3DDA6" stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse cx={640} cy={360} rx={620} ry={380} fill="url(#tent-glow)" />
      {/* Furled regimental colour, back left */}
      <g>
        <rect x={386} y={150} width={10} height={700} fill={BG.pole} {...ln} />
        <circle cx={391} cy={144} r={9} fill={BG.brass} {...ln} />
        <path d="M 396 170 Q 432 200 420 260 Q 410 330 430 400 Q 404 360 398 300 Z" fill={BG.flag} {...ln} />
        <path d="M 398 210 Q 418 230 414 260" fill="none" stroke="#6F2D23" strokeWidth={2} />
      </g>
      <CampaignMap x={1196} y={138} />
      {/* Tent poles */}
      {[120, 1810].map((x) => (
        <rect key={x} x={x - 10} y={-300} width={20} height={floorY + 300} fill={BG.pole} {...ln} />
      ))}
      {/* Floor boards in perspective + rug */}
      <rect x={x0} y={floorY} width={W} height={H} fill={BG.floor} />
      <g stroke={BG.floorLine} strokeWidth={2}>
        {boards.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <path d={`M ${x0} ${floorY} L ${width * 2} ${floorY}`} stroke={BG.line} strokeWidth={3} />
      <path d="M 470 872 L 1010 872 L 1060 1000 L 420 1000 Z" fill={BG.rug} stroke={BG.rugEdge} strokeWidth={2} strokeLinejoin="round" opacity={0.85} />
      <path d="M 494 882 L 988 882 L 1030 990 L 450 990 Z" fill="none" stroke="#8F6A55" strokeWidth={2} opacity={0.85} />
      <rect x={x0} y={height + 40} width={W} height={H} fill={BG.floorDark} opacity={0.5} />
    </g>
  );
}

/**
 * Plausible (fictional) campaign map: coastline, river, roads, towns,
 * hachured hills, woods, opposing unit blocks, a front line and an arrow.
 */
function CampaignMap({ x, y }: { x: number; y: number }) {
  const ln = { stroke: BG.line, strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  const hill = (cx: number, cy: number) => (
    <g key={`${cx}${cy}`} stroke={BG.line} strokeWidth={1.4} opacity={0.8}>
      {[-14, -7, 0, 7, 14].map((d) => (
        <line key={d} x1={cx + d} y1={cy - 6 + Math.abs(d) * 0.3} x2={cx + d * 1.2} y2={cy + 2 + Math.abs(d) * 0.3} />
      ))}
    </g>
  );
  const unit = (ux: number, uy: number, color: string, kind: 'inf' | 'cav') => (
    <g key={`${ux}${uy}`}>
      <rect x={ux - 13} y={uy - 8} width={26} height={16} fill="#F2EBD9" stroke={color} strokeWidth={2.5} />
      {kind === 'inf' ? (
        <path d={`M ${ux - 13} ${uy - 8} L ${ux + 13} ${uy + 8} M ${ux + 13} ${uy - 8} L ${ux - 13} ${uy + 8}`} stroke={color} strokeWidth={2} />
      ) : (
        <path d={`M ${ux - 13} ${uy + 8} L ${ux + 13} ${uy - 8}`} stroke={color} strokeWidth={2} />
      )}
    </g>
  );
  return (
    <g transform={`translate(${x} ${y}) rotate(-0.8)`}>
      <rect x={4} y={6} width={440} height={300} fill="#000" opacity={0.08} />
      <rect x={0} y={0} width={440} height={300} fill={BG.sheet} {...ln} />
      <rect x={10} y={10} width={420} height={280} fill={BG.sea} opacity={0.55} />
      {/* Land mass with an irregular coast */}
      <path
        d="M 10 10 L 330 10 Q 318 46 344 70 Q 372 92 356 128 Q 344 160 380 182 Q 412 204 394 240 Q 380 268 400 290 L 10 290 Z"
        fill={BG.land}
        stroke={BG.line}
        strokeWidth={1.8}
      />
      {/* Grid */}
      <g stroke={BG.line} strokeWidth={0.8} opacity={0.35}>
        {[110, 220, 330].map((gx) => (
          <line key={gx} x1={gx} y1={10} x2={gx} y2={290} />
        ))}
        {[100, 200].map((gy) => (
          <line key={gy} x1={10} y1={gy} x2={430} y2={gy} />
        ))}
      </g>
      {/* River */}
      <path d="M 40 10 Q 70 60 60 100 Q 52 140 96 168 Q 140 196 150 238 Q 158 270 210 290" fill="none" stroke={BG.river} strokeWidth={4} />
      {/* Woods */}
      {[
        [240, 60],
        [256, 72],
        [228, 76],
        [262, 54],
        [120, 236],
        [134, 248],
        [108, 252],
      ].map(([wx, wy]) => (
        <circle key={`${wx}${wy}`} cx={wx} cy={wy} r={8} fill={BG.forest} stroke={BG.line} strokeWidth={1} />
      ))}
      {hill(180, 70)}
      {hill(200, 88)}
      {hill(290, 210)}
      {hill(310, 228)}
      {/* Roads and towns */}
      <path d="M 20 200 Q 90 190 130 140 Q 170 100 240 120 Q 300 136 340 108" fill="none" stroke={BG.road} strokeWidth={2} strokeDasharray="6 4" />
      <path d="M 130 140 L 160 290" fill="none" stroke={BG.road} strokeWidth={2} strokeDasharray="6 4" />
      {[
        [130, 140],
        [240, 120],
        [64, 194],
      ].map(([tx, ty]) => (
        <rect key={`${tx}${ty}`} x={tx! - 5} y={ty! - 5} width={10} height={10} fill="#4A3D30" />
      ))}
      {/* Front line and opposing forces */}
      <path d="M 70 40 L 90 70 L 110 92 L 140 112 L 176 150 L 200 190 L 214 240 L 226 282" fill="none" stroke={BG.red} strokeWidth={2.5} strokeDasharray="2 5" />
      {unit(56, 62, BG.blue, 'inf')}
      {unit(100, 120, BG.blue, 'inf')}
      {unit(150, 186, BG.blue, 'cav')}
      {unit(156, 64, BG.red, 'inf')}
      {unit(216, 156, BG.red, 'inf')}
      {unit(262, 196, BG.red, 'inf')}
      {unit(250, 250, BG.red, 'cav')}
      {/* Enemy envelopment arrow (the "bad news") */}
      <path d="M 290 254 Q 220 284 168 258 Q 120 232 112 196" fill="none" stroke={BG.red} strokeWidth={4} strokeLinecap="round" />
      <path d="M 104 206 L 112 188 L 124 202 Z" fill={BG.red} />
      {/* Age the sheet: a light paper wash keeps the map behind the characters in value and saturation */}
      <rect x={10} y={10} width={420} height={280} fill={BG.sheet} opacity={0.22} />
      {/* Cartouche + compass */}
      <rect x={300} y={20} width={110} height={34} fill={BG.sheet} {...ln} strokeWidth={1.5} />
      <path d="M 312 32 L 398 32 M 318 42 L 392 42" stroke={BG.line} strokeWidth={2} />
      <g transform="translate(400 262)">
        <path d="M 0 -16 L 4 0 L 0 16 L -4 0 Z" fill={BG.line} />
        <path d="M -16 0 L 16 0" stroke={BG.line} strokeWidth={1.2} />
      </g>
      {/* Pins */}
      {[
        [8, 8],
        [432, 8],
      ].map(([px, py]) => (
        <circle key={`${px}`} cx={px} cy={py} r={5} fill={BG.brass} stroke={BG.line} strokeWidth={1.5} />
      ))}
    </g>
  );
}

/** Foreground framing (drawn above all elements): tent flap and hanging lantern. */
export function ForegroundLayer({ bg, height }: { bg: Background; width: number; height: number }) {
  if (bg.kind !== 'tent') return null;
  return (
    <g>
      <path d={`M -400 -400 L 70 -400 Q 30 200 -10 ${height + 400} L -400 ${height + 400} Z`} fill={BG.fg} />
      <path d={`M 70 -400 Q 30 200 -10 ${height + 400}`} fill="none" stroke="#3B3023" strokeWidth={4} />
      <path d="M 40 -400 Q 6 200 -30 1500" fill="none" stroke="#5C4B37" strokeWidth={3} opacity={0.7} />
      {/* Hanging lantern */}
      <g transform="translate(560 0)">
        <line x1={0} y1={-400} x2={0} y2={58} stroke="#3B3023" strokeWidth={3} />
        <path d="M -16 58 L 16 58 L 22 76 L 18 122 L -18 122 L -22 76 Z" fill="#3B3023" />
        <path d="M -12 80 L 12 80 L 10 116 L -10 116 Z" fill="#F2CF7E" />
        <path d="M -22 124 L 22 124 L 16 134 L -16 134 Z" fill="#3B3023" />
      </g>
    </g>
  );
}

/** Static screen-space paper grain + vignette. Separate layer so the browser can cache it. */
export function PaperOverlay({ bg, width, height, uid }: { bg: Background; width: number; height: number; uid: string }) {
  if (!bg.paper && !bg.vignette) return null;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height="100%"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', mixBlendMode: 'multiply' }}
    >
      <defs>
        <filter id={`${uid}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={7} result="n" />
          <feColorMatrix type="matrix" values="0 0 0 0 0.45  0 0 0 0 0.36  0 0 0 0 0.25  0 0 0 -1.1 0.62" />
        </filter>
        <filter id={`${uid}-blot`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves={3} seed={3} />
          <feColorMatrix type="matrix" values="0 0 0 0 0.55  0 0 0 0 0.42  0 0 0 0 0.28  0 0 0 -1.4 0.75" />
        </filter>
        <radialGradient id={`${uid}-vig`} cx="50%" cy="50%" r="75%">
          <stop offset="55%" stopColor="#5A4128" stopOpacity={0} />
          <stop offset="100%" stopColor="#5A4128" stopOpacity={0.42} />
        </radialGradient>
      </defs>
      {bg.paper && (
        <>
          <rect width={width} height={height} filter={`url(#${uid}-blot)`} opacity={0.5} />
          <rect width={width} height={height} filter={`url(#${uid}-grain)`} opacity={0.35} />
        </>
      )}
      {bg.vignette && <rect width={width} height={height} fill={`url(#${uid}-vig)`} />}
    </svg>
  );
}
