/**
 * The Messenger's expressions: a nervous young officer. Brows sit slightly
 * up even at rest; smiles are weak and short; he hides it badly but quietly
 * (no sweat drops). Overrides the shared library for this character only.
 */
import type { ExpressionId } from '@/types/project';
import { EXPRESSION_FACES } from '../expressions';
import type { FaceParams } from '../rig';

const base = EXPRESSION_FACES.neutral;
const face = (p: Partial<FaceParams>): FaceParams => ({ ...base, ...p });

export const MESSENGER_EXPRESSIONS: Partial<Record<ExpressionId, FaceParams>> = {
  neutral: face({ browLY: -3, browRY: -2, browLAngle: -5, browRAngle: -3, eyeOpenL: 1, eyeOpenR: 1, mouth: 'flat', mouthWidth: 0.8 }),
  happy: face({ browLY: -5, browRY: -4, browLAngle: -8, browRAngle: -6, eyeOpenL: 0.95, eyeOpenR: 0.95, lowerLid: 0.15, mouth: 'smile', mouthWidth: 0.75 }),
  worried: face({
    browLY: -9, browLAngle: -16, browRY: -7, browRAngle: -12,
    eyeOpenL: 1.05, eyeOpenR: 1.0, pupilScale: 0.85, mouth: 'wavy', mouthWidth: 0.75, sweat: 0,
  }),
  embarrassed: face({
    browLY: -6, browLAngle: -12, browRY: -5, browRAngle: -10,
    eyeOpenL: 0.85, eyeOpenR: 0.85, lowerLid: 0.2, lookX: -0.45, lookY: 0.35,
    mouth: 'wavy', mouthWidth: 0.6, blush: 0.55, sweat: 0,
  }),
  frightened: face({
    browLY: -14, browLAngle: -18, browRY: -12, browRAngle: -14,
    eyeOpenL: 1.2, eyeOpenR: 1.15, pupilScale: 0.6, mouth: 'grimace', mouthWidth: 0.8, sweat: 0,
  }),
};
