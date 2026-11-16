import { CheckCircle2, Download, Loader2, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, Dialog, Select } from '@/components/ui';
import { currentScene } from '@/editor/store/actions';
import { getProject } from '@/editor/store/projectStore';
import { useUi } from '@/editor/store/uiStore';
import { renderFileUrl, serverHealthy, startRender, watchRender, type RenderStatus } from '@/rendering/exportClient';

const STAGE_LABEL: Record<RenderStatus['stage'], string> = {
  queued: 'Queued…',
  bundling: 'Bundling composition…',
  rendering: 'Rendering frames…',
  encoding: 'Encoding H.264…',
  done: 'Done',
  error: 'Failed',
};

export function ExportDialog() {
  const set = useUi((s) => s.set);
  const [scope, setScope] = useState<'scene' | 'project'>('scene');
  const [quality, setQuality] = useState<'full' | 'preview'>('full');
  const [healthy, setHealthy] = useState<boolean | null>(null);
  const [status, setStatus] = useState<RenderStatus | null>(null);
  const unwatch = useRef<(() => void) | null>(null);

  useEffect(() => {
    serverHealthy().then(setHealthy);
    return () => unwatch.current?.();
  }, []);

  const project = getProject();
  const scene = currentScene();
  const frames = scope === 'scene' ? scene.durationInFrames : project.scenes.reduce((s, x) => s + x.durationInFrames, 0);
  const busy = status !== null && status.stage !== 'done' && status.stage !== 'error';

  const start = async () => {
    setStatus({ id: '', stage: 'queued', progress: 0 });
    try {
      const id = await startRender({ project, sceneId: scope === 'scene' ? scene.id : null, quality });
      unwatch.current = watchRender(id, setStatus);
    } catch (e) {
      setStatus({ id: '', stage: 'error', progress: 0, error: String((e as Error).message ?? e) });
    }
  };

  const pct = Math.round((status?.progress ?? 0) * 100);
  return (
    <Dialog title="Export video" onClose={() => !busy && set({ dialog: null })}>
      <div className="space-y-4 text-xs" data-testid="export-dialog">
        {healthy === false && (
          <div className="flex gap-2 rounded-md bg-red-950/60 p-3 text-red-200 ring-1 ring-red-500/30">
            <TriangleAlert size={16} className="shrink-0" />
            <div>
              The local render server is not running. Start it with <code className="rounded bg-black/40 px-1">npm run dev</code> (starts both) or{' '}
              <code className="rounded bg-black/40 px-1">npm run dev:render</code>.
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1">
            <span className="text-neutral-400">Range</span>
            <Select
              value={scope}
              onChange={setScope}
              options={[
                { value: 'scene', label: `Current scene — ${scene.name}` },
                { value: 'project', label: `Full video (${project.scenes.length} scenes)` },
              ]}
            />
          </label>
          <label className="space-y-1">
            <span className="text-neutral-400">Quality</span>
            <Select
              value={quality}
              onChange={setQuality}
              options={[
                { value: 'full', label: `Full — ${project.settings.width}×${project.settings.height}` },
                { value: 'preview', label: `Preview — ${project.settings.width / 2}×${project.settings.height / 2}` },
              ]}
              testId="export-quality"
            />
          </label>
        </div>
        <div className="rounded-md bg-neutral-950 p-3 text-neutral-400 ring-1 ring-white/5">
          MP4 · H.264 · {project.settings.fps} fps · {frames} frames ({(frames / project.settings.fps).toFixed(2)} s)
        </div>
        {status && (
          <div className="space-y-2" data-testid="export-status" data-stage={status.stage}>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                {status.stage === 'done' ? (
                  <CheckCircle2 size={14} className="text-emerald-400" />
                ) : status.stage === 'error' ? (
                  <TriangleAlert size={14} className="text-red-400" />
                ) : (
                  <Loader2 size={14} className="animate-spin text-amber-400" />
                )}
                {STAGE_LABEL[status.stage]}
              </span>
              <span className="tabular-nums text-neutral-400">{pct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-neutral-800">
              <div className="h-full rounded-full bg-amber-500 transition-[width] duration-200" style={{ width: `${pct}%` }} />
            </div>
            {status.error && <pre className="whitespace-pre-wrap rounded bg-red-950/50 p-2 text-[11px] text-red-200">{status.error}</pre>}
            {status.stage === 'done' && (
              <div className="flex items-center justify-between gap-2 rounded-md bg-emerald-950/40 p-2 ring-1 ring-emerald-500/20">
                <span className="min-w-0 truncate text-emerald-200" title={status.outputPath}>
                  Saved to {status.outputPath} {status.elapsedMs ? `in ${(status.elapsedMs / 1000).toFixed(1)}s` : ''}
                </span>
                <a href={renderFileUrl(status.id)} download={status.fileName} data-testid="download-mp4">
                  <Button variant="primary">
                    <Download size={13} /> Download
                  </Button>
                </a>
              </div>
            )}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button onClick={() => set({ dialog: null })} disabled={busy}>
            Close
          </Button>
          <Button variant="primary" onClick={start} disabled={busy || healthy === false} data-testid="start-export">
            {busy ? 'Rendering…' : 'Render MP4'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
