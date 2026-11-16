import type { Camera, CameraProp, SceneElement, TransformProp } from '@/types/project';

export type LaneId =
  | 'position'
  | 'scale'
  | 'rotation'
  | 'opacity'
  | 'expression'
  | 'pose'
  | 'actions'
  | 'interaction'
  | 'variant'
  | 'cam.position'
  | 'cam.zoom'
  | 'cam.shake';

export const ELEMENT_TRACK_LANES = {
  position: ['x', 'y'],
  scale: ['scaleX', 'scaleY'],
  rotation: ['rotation'],
  opacity: ['opacity'],
} as const satisfies Partial<Record<LaneId, readonly TransformProp[]>>;

export const CAMERA_TRACK_LANES = {
  'cam.position': ['x', 'y'],
  'cam.zoom': ['zoom'],
} as const satisfies Partial<Record<LaneId, readonly CameraProp[]>>;

export type ElementTrackLane = keyof typeof ELEMENT_TRACK_LANES;
export type CameraTrackLane = keyof typeof CAMERA_TRACK_LANES;

export const LANE_LABELS: Record<LaneId, string> = {
  position: 'Position',
  scale: 'Scale',
  rotation: 'Rotation',
  opacity: 'Opacity',
  expression: 'Expression',
  pose: 'Pose',
  actions: 'Actions',
  interaction: 'Interaction',
  variant: 'Drawing',
  'cam.position': 'Position',
  'cam.zoom': 'Zoom',
  'cam.shake': 'Shake',
};

export const isElementTrackLane = (l: LaneId): l is ElementTrackLane => l in ELEMENT_TRACK_LANES;
export const isCameraTrackLane = (l: LaneId): l is CameraTrackLane => l in CAMERA_TRACK_LANES;

export const TRANSFORM_LANES: LaneId[] = ['position', 'scale', 'rotation', 'opacity'];

/**
 * High-level lanes first (what the element *does*), low-level transform
 * keyframes last — the timeline renders them under a collapsible sub-group.
 */
export function performanceLanesFor(el: SceneElement, hasVariants: boolean): LaneId[] {
  if (el.kind === 'character') return ['actions', 'expression', 'pose', 'interaction'];
  return ['interaction', ...(hasVariants ? (['variant'] as LaneId[]) : []), 'actions'];
}

export function lanesFor(el: SceneElement): LaneId[] {
  return [...performanceLanesFor(el, el.variantKeys.length > 0), ...TRANSFORM_LANES];
}

/** Visual family of a lane's keys (shape/colour on the timeline). */
export type KeyStyle = 'transform' | 'expression' | 'pose' | 'variant' | 'camera';
export const keyStyleFor = (lane: LaneId): KeyStyle =>
  lane === 'expression' ? 'expression' : lane === 'pose' ? 'pose' : lane === 'variant' ? 'variant' : lane.startsWith('cam.') ? 'camera' : 'transform';

export const CAMERA_LANES: LaneId[] = ['cam.position', 'cam.zoom', 'cam.shake'];

const uniqSorted = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b);

/** Frames that hold a key on a lane. */
export function laneFrames(owner: SceneElement | Camera, lane: LaneId): number[] {
  if ('kind' in owner) {
    if (isElementTrackLane(lane)) return uniqSorted(ELEMENT_TRACK_LANES[lane].flatMap((p) => (owner.tracks[p] ?? []).map((k) => k.frame)));
    if (lane === 'expression') return uniqSorted(owner.expressionKeys.map((k) => k.frame));
    if (lane === 'pose') return uniqSorted(owner.poseKeys.map((k) => k.frame));
    if (lane === 'variant') return uniqSorted(owner.variantKeys.map((k) => k.frame));
    return [];
  }
  if (isCameraTrackLane(lane)) return uniqSorted(CAMERA_TRACK_LANES[lane].flatMap((p) => (owner.tracks[p] ?? []).map((k) => k.frame)));
  return [];
}
