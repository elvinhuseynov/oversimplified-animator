/**
 * Campaign table (midground, 3 px ink). Front-on staging with the top
 * surface visible and receding edges leaning toward the scene's vanishing
 * point (left of the desk, at eye level). Origin: bottom centre.
 */
const C = {
  ink: '#2B2622',
  wood: '#7E553A',
  woodDark: '#5E3E2A',
  woodLight: '#99694A',
  top: '#8C603F',
  map: '#E7DCC0',
  mapLand: '#B9B38A',
  brass: '#B8954A',
  candle: '#EFE6CF',
};
export const DESK_BOUNDS = { x: -270, y: -410, width: 540, height: 415 };

export function Desk() {
  const s = { stroke: C.ink, strokeWidth: 3, strokeLinejoin: 'round' as const };
  return (
    <g>
      <ellipse cx={0} cy={2} rx={250} ry={10} fill={C.ink} opacity={0.14} />
      {/* Turned legs + stretcher */}
      {[-1, 1].map((k) => (
        <g key={k} transform={`translate(${k * 214} 0)`}>
          <path d="M -11 -230 L 11 -230 L 9 -160 Q 14 -150 8 -140 L 6 0 L -6 0 L -8 -140 Q -14 -150 -9 -160 Z" fill={C.woodDark} {...s} />
        </g>
      ))}
      <path d="M -206 -70 L 206 -70" stroke={C.woodDark} strokeWidth={10} />
      {/* Apron with a single drawer */}
      <rect x={-236} y={-262} width={472} height={40} fill={C.wood} {...s} />
      {/* Shade side (light from upper left, matching the characters) */}
      <rect x={150} y={-260} width={84} height={36} fill={C.woodDark} opacity={0.35} />
      <rect x={-70} y={-255} width={140} height={26} rx={2} fill={C.woodLight} {...s} strokeWidth={2.2} />
      <circle cx={0} cy={-242} r={4} fill={C.brass} stroke={C.ink} strokeWidth={1.8} />
      {/* Top: front edge + visible surface receding toward the vanishing point */}
      <path d="M -262 -262 L 262 -262 L 248 -300 L -258 -300 Z" fill={C.top} {...s} />
      <path d="M -266 -262 L 266 -262 L 266 -252 L -266 -252 Z" fill={C.wood} {...s} />
      {/* Field map spread on the table */}
      <path d="M -190 -270 L -30 -268 L -36 -294 L -184 -296 Z" fill={C.map} stroke={C.ink} strokeWidth={2} />
      <path d="M -170 -276 Q -130 -288 -90 -280 Q -60 -274 -48 -286" fill="none" stroke="#7E95A0" strokeWidth={2} />
      <path d="M -160 -290 L -120 -272" stroke="#8E3B2E" strokeWidth={2} strokeDasharray="5 4" />
      {/* Inkwell, quill and candle */}
      <g transform="translate(170 -282)">
        <path d="M -14 0 L -11 -16 L 11 -16 L 14 0 Z" fill="#3A4148" {...s} strokeWidth={2.4} />
        <path d="M 2 -16 C 18 -46 34 -74 46 -102 C 38 -70 22 -42 6 -16 Z" fill="#EDE6D6" {...s} strokeWidth={2} />
      </g>
      <g transform="translate(80 -284)">
        <ellipse cx={0} cy={0} rx={16} ry={4} fill={C.brass} stroke={C.ink} strokeWidth={2} />
        <rect x={-6} y={-38} width={12} height={38} fill={C.candle} stroke={C.ink} strokeWidth={2} />
        <path d="M 0 -40 Q -5 -48 0 -56 Q 5 -48 0 -40 Z" fill="#F2C462" />
      </g>
    </g>
  );
}
