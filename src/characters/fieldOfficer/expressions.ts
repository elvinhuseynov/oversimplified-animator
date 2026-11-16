/**
 * The Colonel's own expression set (Field Sketch). Overrides the shared
 * library where his character calls for restraint: composure that leaks
 * rather than cartoon emoting — small, asymmetric, no sweat or blush. The
 * body carries the big reactions; the face stays controlled.
 */
import type { ExpressionId } from '@/types/project';
import { EXPRESSION_FACES } from '../expressions';
import type { FaceParams } from '../rig';

const base = EXPRESSION_FACES.neutral;
const face = (p: Partial<FaceParams>): FaceParams => ({ ...base, ...p });

export const FIELD_OFFICER_EXPRESSIONS: Partial<Record<ExpressionId, FaceParams>> = {
  // Contained satisfaction: closed smile, a lift of the mustache.
  happy: face({ browLY: -3, browRY: -3, eyeOpenL: 0.85, eyeOpenR: 0.85, lowerLid: 0.25, mouth: 'smile', mouthWidth: 0.9, mustache: 0.35 }),
  // One brow up, heavy lids, smirk on one side.
  smug: face({
    browLY: -10, browLAngle: -4, browRY: 2, browRAngle: 8,
    eyeOpenL: 0.6, eyeOpenR: 0.5, lowerLid: 0.12, lookX: 0.25,
    mouth: 'smirk', mouthWidth: 0.85, mustache: 0.3,
  }),
  // First doubt: left brow lifts slightly, right lid lowers, lips press.
  suspicious: face({
    browLY: -6, browLAngle: -2, browRY: 3, browRAngle: 10,
    eyeOpenL: 0.85, eyeOpenR: 0.55, lidTilt: 4, lowerLid: 0.2,
    mouth: 'flat', mouthWidth: 0.6, mustache: -0.1,
  }),
  // Composure straining: inner brows up a little (unevenly), mouth pressed thin, mustache droops.
  worried: face({
    browLY: -6, browLAngle: -12, browRY: -4, browRAngle: -9,
    eyeOpenL: 0.95, eyeOpenR: 0.9, lidTilt: -6, lowerLid: 0.08, pupilScale: 0.9,
    mouth: 'flat', mouthWidth: 0.55, mustache: -0.45, sweat: 0,
  }),
  // Controlled shock: brows high and uneven, eyes wide, a small "o" — not a gaping jaw.
  shocked: face({
    browLY: -22, browLAngle: -6, browRY: -16, browRAngle: -2,
    eyeOpenL: 1.25, eyeOpenR: 1.15, lowerLid: 0, pupilScale: 0.55,
    mouth: 'o', mouthWidth: 0.9, mustache: 0.8,
  }),
};
