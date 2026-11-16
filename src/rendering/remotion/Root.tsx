import { Composition } from 'remotion';
import { createDemoProject } from '@/projects/demoProject';
import { ProjectComposition, projectDuration, type ProjectCompositionProps } from './compositions';

const demo = createDemoProject();

export function RemotionRoot() {
  return (
    <Composition
      id="Project"
      component={ProjectComposition}
      durationInFrames={projectDuration({ project: demo })}
      fps={demo.settings.fps}
      width={demo.settings.width}
      height={demo.settings.height}
      defaultProps={{ project: demo, sceneId: null } satisfies ProjectCompositionProps}
      calculateMetadata={({ props }) => ({
        durationInFrames: projectDuration(props),
        fps: props.project.settings.fps,
        width: props.project.settings.width,
        height: props.project.settings.height,
      })}
    />
  );
}
