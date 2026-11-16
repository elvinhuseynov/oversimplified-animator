import { ASSETS_BY_ID, type Bounds } from '@/assets/registry';
import type { EvaluatedElement, EvaluatedScene } from '@/animation/evaluate';
import { apply, invert, multiply, type Mat, type Vec } from '@/utils/matrix';

export const boundsOf = (e: EvaluatedElement): Bounds =>
  ASSETS_BY_ID[e.element.assetId]?.bounds ?? { x: -50, y: -50, width: 100, height: 100 };

/** Element local → screen (composition px) matrix. */
export const screenMatrix = (ev: EvaluatedScene, e: EvaluatedElement): Mat => multiply(ev.cameraMatrix, e.matrix);

export function corners(b: Bounds): Vec[] {
  return [
    { x: b.x, y: b.y },
    { x: b.x + b.width, y: b.y },
    { x: b.x + b.width, y: b.y + b.height },
    { x: b.x, y: b.y + b.height },
  ];
}

/** Topmost element whose local bounds contain the screen point. */
export function hitTest(ev: EvaluatedScene, p: Vec): EvaluatedElement | null {
  for (let i = ev.elements.length - 1; i >= 0; i--) {
    const e = ev.elements[i]!;
    if (e.element.locked || e.transform.opacity <= 0.01) continue;
    const local = apply(invert(screenMatrix(ev, e)), p);
    const b = boundsOf(e);
    if (local.x >= b.x && local.x <= b.x + b.width && local.y >= b.y && local.y <= b.y + b.height) return e;
  }
  return null;
}

export const screenToWorld = (ev: EvaluatedScene, p: Vec): Vec => apply(invert(ev.cameraMatrix), p);
