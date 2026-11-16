import type { ExpressionId } from '@/types/project';
import type { FaceParams } from './rig';

const base: FaceParams = {
  browLY: 0,
  browLAngle: 0,
  browRY: 0,
  browRAngle: 0,
  eyeOpenL: 0.92,
  eyeOpenR: 0.92,
  lidTilt: 0,
  lowerLid: 0.05,
  pupilScale: 1,
  lookX: 0,
  lookY: 0,
  mouth: 'flat',
  mouthWidth: 1,
  mouthOpen: 0,
  mustache: 0,
  blush: 0,
  sweat: 0,
  blink: 0,
};

const face = (p: Partial<FaceParams>): FaceParams => ({ ...base, ...p });

/**
 * Expression library shared by every character using the humanoid rig.
 * Conventions are documented in ART_STYLE_GUIDE.md ("Facial expressions").
 */
export const EXPRESSION_FACES: Record<ExpressionId, FaceParams> = {
  neutral: face({}),
  happy: face({
    browLY: -7, browLAngle: -6, browRY: -7, browRAngle: -6,
    eyeOpenL: 0.9, eyeOpenR: 0.9, lowerLid: 0.38, pupilScale: 1.05,
    mouth: 'grin', mustache: 0.55,
  }),
  smug: face({
    browLY: -12, browLAngle: -6, browRY: 3, browRAngle: 10,
    eyeOpenL: 0.52, eyeOpenR: 0.5, lowerLid: 0.16, lookX: 0.35, lookY: -0.1,
    mouth: 'smirk', mustache: 0.4,
  }),
  angry: face({
    browLY: 8, browLAngle: 24, browRY: 8, browRAngle: 24,
    eyeOpenL: 0.85, eyeOpenR: 0.85, lidTilt: 18, lowerLid: 0.12, pupilScale: 0.82,
    mouth: 'grimace', mouthWidth: 1.05, mustache: -0.25,
  }),
  worried: face({
    browLY: -9, browLAngle: -20, browRY: -9, browRAngle: -20,
    eyeOpenL: 1.0, eyeOpenR: 1.0, lidTilt: -10, lowerLid: 0, pupilScale: 0.9, lookY: 0.1,
    mouth: 'wavy', mouthWidth: 0.9, mustache: -0.45, sweat: 1,
  }),
  confused: face({
    browLY: -15, browLAngle: -10, browRY: 5, browRAngle: 12,
    eyeOpenL: 1.05, eyeOpenR: 0.8, pupilScale: 1, lookX: 0.25, lookY: -0.35,
    mouth: 'pout', mustache: 0.05,
  }),
  shocked: face({
    browLY: -24, browLAngle: -8, browRY: -24, browRAngle: -8,
    eyeOpenL: 1.32, eyeOpenR: 1.32, lowerLid: 0, pupilScale: 0.52,
    mouth: 'open', mouthWidth: 1, mustache: 0.75,
  }),
  sad: face({
    browLY: -4, browLAngle: -18, browRY: -4, browRAngle: -18,
    eyeOpenL: 0.68, eyeOpenR: 0.68, lidTilt: -14, lowerLid: 0.1, pupilScale: 1.12, lookY: 0.45,
    mouth: 'frown', mouthWidth: 0.9, mustache: -0.85,
  }),
  frightened: face({
    browLY: -18, browLAngle: -22, browRY: -18, browRAngle: -22,
    eyeOpenL: 1.25, eyeOpenR: 1.25, lidTilt: -6, pupilScale: 0.48,
    mouth: 'grimace', mouthWidth: 0.95, mustache: -0.35, sweat: 1,
  }),
  suspicious: face({
    browLY: 6, browLAngle: 14, browRY: -5, browRAngle: 4,
    eyeOpenL: 0.48, eyeOpenR: 0.55, lidTilt: 6, lowerLid: 0.26, lookX: 0.6,
    mouth: 'flat', mouthWidth: 0.7, mustache: -0.1,
  }),
  embarrassed: face({
    browLY: -6, browLAngle: -14, browRY: -6, browRAngle: -14,
    eyeOpenL: 0.75, eyeOpenR: 0.75, lidTilt: -6, lowerLid: 0.3, lookX: -0.5, lookY: 0.4,
    mouth: 'wavy', mouthWidth: 0.7, mustache: -0.2, blush: 1, sweat: 0.5,
  }),
};

export const EXPRESSION_LABELS: Record<ExpressionId, string> = {
  neutral: 'Neutral',
  happy: 'Happy',
  smug: 'Smug',
  angry: 'Angry',
  worried: 'Worried',
  confused: 'Confused',
  shocked: 'Shocked',
  sad: 'Sad',
  frightened: 'Frightened',
  suspicious: 'Suspicious',
  embarrassed: 'Embarrassed',
};
