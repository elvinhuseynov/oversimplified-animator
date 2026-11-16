/**
 * Contact points on props (prop-local, unscaled), so hands hold props at
 * believable places — and two hands sharing a prop in a hand-off hold
 * opposite ends instead of piling onto the middle. Pure data (no React).
 */
export interface PropGrips {
  /** Width of the drawing (unscaled px), used for spacing checks. */
  width: number;
  points: Record<string, { x: number; y: number }>;
}

export const PROP_GRIPS: Record<string, PropGrips> = {
  // Points sit ON the paper's edge: the hand's grip anchor is its palm centre,
  // so the heel of the hand stays visible outside the sheet, the fingers tuck
  // behind it and the thumb lies over the front (see Hand layers).
  // Sealed envelope: x −52…54, y −44…0 (origin bottom centre); ends at mid-height.
  'prop.report': {
    width: 106,
    points: {
      left: { x: -48, y: -22 },
      right: { x: 50, y: -22 },
      center: { x: 2, y: -24 },
      // Open sheet (x −42…42 at the bottom, ±38 at the top, y −118…0): side edges in the
      // lower third — the same height the two-hand reading grip uses (anchor 'hands', offset y 24 @ 0.8),
      // so passing from two hands to one keeps the hand on the same spot.
      sheetLeft: { x: -41, y: -30 },
      sheetRight: { x: 41, y: -30 },
    },
  },
};

/**
 * Attachment offset (character-local px, `orient: 'upright'`) that puts the
 * hand's grip anchor on a named contact point of the prop at `scale`.
 */
export function gripOffset(assetId: string, point: string, scale = 1): { x: number; y: number; rotation: number } {
  const p = PROP_GRIPS[assetId]?.points[point];
  if (!p) throw new Error(`No grip point "${point}" on ${assetId}`);
  return { x: -p.x * scale, y: -p.y * scale, rotation: 0 };
}
