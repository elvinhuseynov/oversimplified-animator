/**
 * The dispatch — one object with two drawing variants:
 *   sealed: folded envelope with a wax seal (lying on a surface)
 *   open:   unfolded sheet seen from behind, tilted back toward the reader
 * Origin: bottom centre. Midground line weight (3 px).
 */
const C = { ink: '#2B2622', paper: '#F4EEDF', paperShade: '#E2D9C4', seal: '#9A3A2C', sealDark: '#6E2519' };
export const REPORT_VARIANTS = [
  { id: 'sealed', label: 'Sealed' },
  { id: 'open', label: 'Open (reading)' },
] as const;
export const REPORT_BOUNDS = { x: -62, y: -120, width: 124, height: 124 };

export function Report({ variant }: { variant: string | null }) {
  const st = { stroke: C.ink, strokeWidth: 3, strokeLinejoin: 'round' as const };
  if (variant === 'open') {
    return (
      <g>
        {/* Back of the sheet: ink bleeding through, fold creases, broken seal */}
        <path d="M -38 -118 L 38 -118 L 42 0 L -42 0 Z" fill={C.paper} {...st} />
        <path d="M -40 -59 L 40 -59" stroke={C.paperShade} strokeWidth={2.5} />
        <g stroke={C.ink} opacity={0.13} strokeWidth={3} strokeLinecap="round">
          {[-106, -96, -86, -76, -46, -36, -26].map((y, i) => (
            <line key={y} x1={28} y1={y} x2={i % 3 === 2 ? -4 : -26} y2={y} />
          ))}
        </g>
        <path d="M -7 -118 L -1 -110 L 5 -118" fill={C.seal} stroke={C.sealDark} strokeWidth={1.5} />
      </g>
    );
  }
  return (
    <g>
      <ellipse cx={0} cy={0} rx={50} ry={4} fill={C.ink} opacity={0.15} />
      <path d="M -52 0 L 46 0 L 54 -44 L -44 -44 Z" fill={C.paper} {...st} />
      <path d="M -44 -44 L 4 -20 L 54 -44" fill="none" {...st} strokeWidth={2.4} />
      <path d="M -52 0 L -6 -22 M 46 0 L 12 -21" fill="none" stroke={C.paperShade} strokeWidth={2.5} />
      <circle cx={4} cy={-20} r={9} fill={C.seal} stroke={C.sealDark} strokeWidth={2} />
      <path d="M 0 -20 L 8 -20 M 4 -24 L 4 -16" stroke={C.sealDark} strokeWidth={1.5} />
    </g>
  );
}
