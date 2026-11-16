import type { PoseId } from '@/types/project';
import { DEFAULT_BODY, type BodyState } from './rig';

const pose = (p: Partial<BodyState>): BodyState => ({ ...DEFAULT_BODY, ...p });

/**
 * Body poses for the humanoid rig. Poses only describe the body; expressions
 * are layered independently so any pose can carry any face.
 */
export const POSE_BODIES: Record<PoseId, BodyState> = {
  neutral: pose({}),
  confident: pose({
    // Chest out, hands clasped behind the back; elbows peek out.
    torsoScaleX: 1.04,
    headY: -4,
    rootScaleY: 1.01,
    armLAbduct: 31, armLElbow: 78, armRAbduct: 31, armRElbow: 78,
    handL: 'fist', handR: 'fist', armLFront: false, armRFront: false,
  }),
  crossedArms: pose({
    torsoScaleX: 1.02,
    headY: -3,
    armLAbduct: 12, armLElbow: 102, armRAbduct: 16, armRElbow: 112, armLReach: 1.55, armRReach: 1.5,
    handL: 'fist', handR: 'fist',
  }),
  holdReport: pose({
    headY: 7,
    torsoLean: 0,
    armLAbduct: 26, armLElbow: 80, armRAbduct: 26, armRElbow: 80,
    handL: 'hold', handR: 'hold', held: 'report',
  }),
  handsOnHips: pose({
    torsoScaleX: 1.03,
    armLAbduct: 35, armLElbow: 60, armRAbduct: 35, armRElbow: 60,
    handL: 'fist', handR: 'fist',
  }),
  point: pose({
    armRAbduct: 82, armRElbow: 4, handR: 'point',
    torsoLean: 2,
  }),
  reach: pose({ torsoLean: 12, headTilt: 5, armRAbduct: 10, armRElbow: 14, handR: 'open' }),
  offer: pose({ armRAbduct: 70, armRElbow: 10, handR: 'hold' }),
  attention: pose({ armLAbduct: 2, armRAbduct: 2, armLElbow: 2, armRElbow: 2, handL: 'fist', handR: 'fist' }),
  clutch: pose({ armLAbduct: 22, armLElbow: 100, armRAbduct: 22, armRElbow: 100, handL: 'hold', handR: 'hold' }),
  capDown: pose({ hatLift: -24, headY: 4 }),
  receive: pose({ torsoLean: 3, armRAbduct: 50, armRElbow: 40, handR: 'open' }),
  holdLow: pose({ armRAbduct: 18, armRElbow: 70, handR: 'hold' }),
};

export const POSE_LABELS: Record<PoseId, string> = {
  neutral: 'Neutral',
  confident: 'Confident',
  crossedArms: 'Crossed arms',
  holdReport: 'Hold report',
  handsOnHips: 'Hands on hips',
  point: 'Point',
  reach: 'Reach',
  offer: 'Offer',
  attention: 'Attention',
  clutch: 'Clutch to chest',
  capDown: 'Cap over eyes',
  receive: 'Receive (one hand)',
  holdLow: 'Hold low (one hand)',
};
