import type { z } from 'zod';
import type {
  attachmentSchema,
  audioClipSchema,
  backgroundSchema,
  cameraSchema,
  clipSchema,
  elementSchema,
  expressionKeySchema,
  keyframeSchema,
  markerSchema,
  poseKeySchema,
  projectSchema,
  sceneSchema,
  shakeClipSchema,
  variantKeySchema,
} from '@/projects/schema';
import type { ANCHORS, CAMERA_PROPS, EASINGS, EXPRESSIONS, POSES, PRESETS, RELEASES, TRANSFORM_PROPS } from './constants';

export type Easing = (typeof EASINGS)[number];
export type ExpressionId = (typeof EXPRESSIONS)[number];
export type PoseId = (typeof POSES)[number];
export type PresetId = (typeof PRESETS)[number];
export type TransformProp = (typeof TRANSFORM_PROPS)[number];
export type CameraProp = (typeof CAMERA_PROPS)[number];
export type AnchorId = (typeof ANCHORS)[number];
export type ReleaseMode = (typeof RELEASES)[number];

export type Keyframe = z.infer<typeof keyframeSchema>;
export type ExpressionKey = z.infer<typeof expressionKeySchema>;
export type PoseKey = z.infer<typeof poseKeySchema>;
export type ActionClip = z.infer<typeof clipSchema>;
export type Attachment = z.infer<typeof attachmentSchema>;
export type VariantKey = z.infer<typeof variantKeySchema>;
export type SceneElement = z.infer<typeof elementSchema>;
export type ShakeClip = z.infer<typeof shakeClipSchema>;
export type Camera = z.infer<typeof cameraSchema>;
export type Marker = z.infer<typeof markerSchema>;
export type AudioClipRef = z.infer<typeof audioClipSchema>;
export type Background = z.infer<typeof backgroundSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type Project = z.infer<typeof projectSchema>;

export type Transform = SceneElement['base'];
export type CameraState = Camera['base'];
export type ClipParams = ActionClip['params'];
