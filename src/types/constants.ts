/**
 * Runtime constants shared by the editor and the render bundle.
 * Kept free of dependencies so the Remotion bundle stays small.
 */
export const SCHEMA_VERSION = 2 as const;

export const EASINGS = ['linear', 'easeIn', 'easeOut', 'easeInOut', 'backOut', 'backInOut', 'hold'] as const;

export const EXPRESSIONS = [
  'neutral',
  'happy',
  'smug',
  'angry',
  'worried',
  'confused',
  'shocked',
  'sad',
  'frightened',
  'suspicious',
  'embarrassed',
] as const;

export const POSES = ['neutral', 'confident', 'crossedArms', 'holdReport', 'handsOnHips', 'point', 'reach', 'offer', 'attention', 'clutch', 'capDown', 'receive', 'holdLow'] as const;

export const PRESETS = ['idle', 'talk', 'read', 'look', 'walk', 'shock', 'hatPop', 'blink', 'popIn', 'popOut', 'nod'] as const;

/** Hand poses selectable per pose key ('hold' kept for legacy data). */
export const HAND_SHAPES = ['relaxed', 'open', 'fist', 'point', 'grip', 'holdPaper', 'hold'] as const;

export const TRANSFORM_PROPS = ['x', 'y', 'scaleX', 'scaleY', 'rotation', 'opacity'] as const;
export const CAMERA_PROPS = ['x', 'y', 'zoom'] as const;

/** Hand anchors a character exposes for prop attachment. */
export const ANCHORS = ['handR', 'handL', 'hands'] as const;
/** What a prop does when its attachment ends. */
export const RELEASES = ['toss', 'drop', 'stay', 'none'] as const;
