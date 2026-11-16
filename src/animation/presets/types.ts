import type { BodyDelta, BodyState, FaceDelta } from '@/characters/rig';
import type { ClipParams, ExpressionId, PresetId } from '@/types/project';

export interface PresetContext {
  /** Frame relative to the start of the current repetition. */
  localFrame: number;
  /** Length of one repetition, in frames. */
  duration: number;
  params: ClipParams;
  /** Stable per-clip seed (derived from clip + element id). */
  seed: number;
}

/** Element-level transform deltas. Scale/opacity are multiplicative: final = v * (1 + delta). */
export interface TransformDelta {
  dx?: number;
  dy?: number;
  drot?: number;
  sx?: number;
  sy?: number;
  opacity?: number;
}

export interface PresetResult {
  transform?: TransformDelta;
  body?: BodyDelta;
  bodyDiscrete?: Partial<Pick<BodyState, 'handL' | 'handR' | 'armLFront' | 'armRFront' | 'held'>>;
  /**
   * Absolute body values to blend toward (by bodyTargetWeight × envelope).
   * Unlike `body` deltas, this takes over regardless of the underlying pose —
   * e.g. a shock "take" throws the hands up whatever the character was doing.
   */
  bodyTarget?: BodyDelta;
  bodyTargetWeight?: number;
  /** Per-key weight overrides for bodyTarget (e.g. a trailing arm that starts later). */
  bodyTargetWeightBy?: BodyDelta;
  /**
   * Hand position goals (character chest-group coordinates) solved with the
   * character's arm IK. The goal is blended from the hand's current position
   * by `w`, so moves start exactly where the hand is.
   */
  handTarget?: Partial<Record<'L' | 'R', { x: number; y: number; w: number }>>;
  face?: FaceDelta;
  /** Blend the face toward this expression by `expressionWeight` (default 1). */
  expression?: ExpressionId;
  expressionWeight?: number;
}

export interface ParamSpec {
  key: string;
  label: string;
  type: 'number' | 'boolean';
  min?: number;
  max?: number;
  step?: number;
}

export interface PresetDefinition {
  id: PresetId;
  label: string;
  description: string;
  appliesTo: 'character' | 'any';
  defaultDuration: number;
  defaultParams: ClipParams;
  paramSpecs: ParamSpec[];
  /** Like CSS animation-fill-mode: apply the first/last state outside the clip. */
  fill: 'none' | 'backwards' | 'forwards' | 'both';
  /** Envelope blend in/out (frames). Self-contained motions use 0. */
  blendIn: number;
  blendOut: number;
  evaluate(ctx: PresetContext): PresetResult;
}
