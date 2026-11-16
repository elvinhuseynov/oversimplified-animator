import { Player } from '@remotion/player';
import { Dialog } from '@/components/ui';
import { getProject } from '@/editor/store/projectStore';
import { useUi } from '@/editor/store/uiStore';
import { ProjectComposition, projectDuration } from '@/rendering/remotion/compositions';

/** Full-video preview: every scene back to back, through the same composition used for export. */
export function PreviewDialog() {
  const set = useUi((s) => s.set);
  const project = getProject();
  const props = { project, sceneId: null };
  return (
    <Dialog title={`Preview — ${project.name}`} onClose={() => set({ dialog: null })} width={1000}>
      <Player
        component={ProjectComposition}
        inputProps={props}
        durationInFrames={projectDuration(props)}
        fps={project.settings.fps}
        compositionWidth={project.settings.width}
        compositionHeight={project.settings.height}
        style={{ width: '100%', aspectRatio: `${project.settings.width} / ${project.settings.height}` }}
        controls
        autoPlay
        acknowledgeRemotionLicense
      />
    </Dialog>
  );
}
