/**
 * Project file schema (single source of truth).
 *
 * The zod schemas validate imported / persisted JSON; the TypeScript types
 * used everywhere else are inferred from them (see `src/types/project.ts`).
 * Bump `SCHEMA_VERSION` and add a migration in `migrations.ts` whenever the
 * persisted shape changes.
 */
import { z } from 'zod';

import {
  ANCHORS,
  HAND_SHAPES,
  CAMERA_PROPS,
  RELEASES,
  EASINGS,
  EXPRESSIONS,
  POSES,
  PRESETS,
  SCHEMA_VERSION,
  TRANSFORM_PROPS,
} from '@/types/constants';

export { SCHEMA_VERSION };

const id = z.string().min(1);
const frame = z.number().int().min(0);

export const easingSchema = z.enum(EASINGS);
export const expressionSchema = z.enum(EXPRESSIONS);
export const poseSchema = z.enum(POSES);
export const presetSchema = z.enum(PRESETS);

export const keyframeSchema = z.object({
  id,
  frame,
  value: z.number(),
  easing: easingSchema,
});

const transformSchema = z.object({
  x: z.number(),
  y: z.number(),
  scaleX: z.number(),
  scaleY: z.number(),
  rotation: z.number(),
  opacity: z.number().min(0).max(1),
});

const trackMap = <K extends string>(keys: readonly [K, ...K[]]) =>
  z.partialRecord(z.enum(keys), z.array(keyframeSchema));

export const expressionKeySchema = z.object({
  id,
  frame,
  expression: expressionSchema,
  transitionFrames: z.number().int().min(0),
});

export const poseKeySchema = z.object({
  id,
  frame,
  pose: poseSchema,
  transitionFrames: z.number().int().min(0),
  easing: easingSchema,
  /** Optional hand-pose overrides (absent = the pose's own hands). */
  handL: z.enum(HAND_SHAPES).optional(),
  handR: z.enum(HAND_SHAPES).optional(),
  /** Play the pose mirrored left↔right (e.g. offer toward the other side). */
  mirror: z.boolean().optional(),
});

export const clipSchema = z.object({
  id,
  preset: presetSchema,
  startFrame: frame,
  durationFrames: z.number().int().min(1),
  repeat: z.number().int().min(1),
  params: z.record(z.string(), z.union([z.number(), z.boolean()])),
});

/**
 * A prop held by a character between startFrame and endFrame. During the
 * preceding `grabFrames` the prop travels from its own position into the
 * hand; after endFrame the `release` mode takes over (see attachments.ts).
 */
export const attachmentSchema = z.object({
  id,
  targetId: z.string(),
  anchor: z.enum(ANCHORS),
  startFrame: frame,
  endFrame: frame,
  grabFrames: z.number().int().min(0),
  offset: z.object({ x: z.number(), y: z.number(), rotation: z.number() }),
  orient: z.enum(['upright', 'hand']),
  release: z.enum(RELEASES),
  /**
   * Hand-off reach (frames): before startFrame the receiving hand is IK-driven
   * to wherever the prop currently is (e.g. in another character's hand), so
   * both hands meet the prop at the moment ownership transfers.
   */
  reach: z.number().int().min(0).optional(),
  /**
   * Hand-off contact (frames, with `reach`): after ownership transfers at
   * startFrame both hands stay on the prop — the receiver holds still and the
   * previous holder's hand stays on its own grip point — then the previous
   * holder lets go. Receiver contacts before the giver releases; ownership
   * still switches exactly once.
   */
  contact: z.number().int().min(0).optional(),
});

/** Discrete drawing variant of a prop (e.g. sealed → open letter). */
export const variantKeySchema = z.object({ id, frame, variant: z.string() });

export const elementSchema = z.object({
  id,
  name: z.string(),
  kind: z.enum(['character', 'prop']),
  assetId: z.string(),
  zIndex: z.number().int(),
  hidden: z.boolean(),
  locked: z.boolean(),
  base: transformSchema,
  tracks: trackMap(TRANSFORM_PROPS),
  expressionKeys: z.array(expressionKeySchema),
  poseKeys: z.array(poseKeySchema),
  clips: z.array(clipSchema),
  attachments: z.array(attachmentSchema),
  variantKeys: z.array(variantKeySchema),
});

export const shakeClipSchema = z.object({
  id,
  startFrame: frame,
  durationFrames: z.number().int().min(1),
  intensity: z.number().min(0),
});

export const cameraSchema = z.object({
  base: z.object({ x: z.number(), y: z.number(), zoom: z.number().positive() }),
  tracks: trackMap(CAMERA_PROPS),
  shakeClips: z.array(shakeClipSchema),
});

export const markerSchema = z.object({ id, frame, label: z.string() });

/** Media is referenced by id only; blobs live in IndexedDB (see docs/adr/0001). */
export const audioClipSchema = z.object({
  id,
  mediaId: z.string(),
  fileName: z.string(),
  startFrame: frame,
  trimStartFrames: z.number().int().min(0),
  durationFrames: z.number().int().min(1),
  volume: z.number().min(0).max(2),
});

export const backgroundSchema = z.object({
  kind: z.enum(['plain', 'tent']),
  color: z.string(),
  paper: z.boolean(),
  vignette: z.boolean(),
});

export const sceneSchema = z.object({
  id,
  name: z.string(),
  durationInFrames: z.number().int().min(1),
  background: backgroundSchema,
  camera: cameraSchema,
  elements: z.array(elementSchema),
  markers: z.array(markerSchema),
  audio: z.array(audioClipSchema),
});

export const projectSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id,
  name: z.string(),
  settings: z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().int().positive(),
  }),
  scenes: z.array(sceneSchema).min(1),
  createdAt: z.string(),
  updatedAt: z.string(),
});
