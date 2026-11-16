import { AbsoluteFill, Series, useCurrentFrame } from 'remotion';
import { SceneRenderer } from '@/scenes/SceneRenderer';
import type { EvaluatedCamera } from '@/animation/evaluate';
import type { Project, Scene } from '@/types/project';

export interface SceneCompositionProps extends Record<string, unknown> {
  scene: Scene;
  width: number;
  height: number;
  cameraOverride?: EvaluatedCamera | null;
}

/** One scene. Used by the editor Player and by per-scene export. */
export function SceneComposition({ scene, width, height, cameraOverride }: SceneCompositionProps) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill>
      <SceneRenderer scene={scene} frame={frame} width={width} height={height} cameraOverride={cameraOverride} />
    </AbsoluteFill>
  );
}

export interface ProjectCompositionProps extends Record<string, unknown> {
  project: Project;
  /** Optional: render a single scene. */
  sceneId?: string | null;
}

export const projectScenes = (props: ProjectCompositionProps): Scene[] =>
  props.sceneId ? props.project.scenes.filter((s) => s.id === props.sceneId) : props.project.scenes;

export const projectDuration = (props: ProjectCompositionProps): number =>
  Math.max(1, projectScenes(props).reduce((sum, s) => sum + s.durationInFrames, 0));

/** Whole video: scenes played back-to-back. Used for full preview and export. */
export function ProjectComposition(props: ProjectCompositionProps) {
  const { width, height } = props.project.settings;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <Series>
        {projectScenes(props).map((scene) => (
          <Series.Sequence key={scene.id} durationInFrames={scene.durationInFrames}>
            <SceneComposition scene={scene} width={width} height={height} />
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  );
}
