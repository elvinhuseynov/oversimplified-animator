import { useEffect, useState } from 'react';
import { EditorCanvas } from '@/canvas/EditorCanvas';
import { ExportDialog } from '@/editor/dialogs/ExportDialog';
import { PreviewDialog } from '@/editor/dialogs/PreviewDialog';
import { ProjectsDialog } from '@/editor/dialogs/ProjectsDialog';
import { SettingsDialog } from '@/editor/dialogs/SettingsDialog';
import { Inspector } from '@/editor/panels/Inspector';
import { LeftSidebar } from '@/editor/panels/LeftSidebar';
import { bootSession, startAutosave } from '@/editor/session';
import { LegacyNotice } from '@/editor/LegacyNotice';
import { Toolbar } from '@/editor/Toolbar';
import { useKeyboard } from '@/editor/useKeyboard';
import { useUi } from '@/editor/store/uiStore';
import { Timeline } from '@/timeline/Timeline';

export function App() {
  const [ready, setReady] = useState(false);
  const dialog = useUi((s) => s.dialog);
  const [timelineH, setTimelineH] = useState(300);
  useKeyboard();

  useEffect(() => {
    let stop = () => {};
    bootSession().then(() => {
      stop = startAutosave();
      setReady(true);
    });
    return () => stop();
  }, []);

  if (!ready) return <div className="grid h-screen place-items-center text-sm text-neutral-500">Loading project…</div>;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-neutral-950 text-neutral-200 select-none" data-testid="editor">
      <Toolbar />
      <LegacyNotice />
      <div className="flex min-h-0 flex-1">
        <LeftSidebar />
        <main className="flex min-w-0 flex-1 flex-col">
          <EditorCanvas />
        </main>
        <Inspector />
      </div>
      <div
        className="h-1 shrink-0 cursor-ns-resize bg-neutral-900 hover:bg-amber-500/40"
        onPointerDown={(e) => {
          const y0 = e.clientY;
          const h0 = timelineH;
          const move = (ev: PointerEvent) => setTimelineH(Math.min(600, Math.max(140, h0 + y0 - ev.clientY)));
          const up = () => {
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
          };
          window.addEventListener('pointermove', move);
          window.addEventListener('pointerup', up);
        }}
      />
      <div style={{ height: timelineH }} className="shrink-0">
        <Timeline />
      </div>
      {dialog === 'export' && <ExportDialog />}
      {dialog === 'preview' && <PreviewDialog />}
      {dialog === 'projects' && <ProjectsDialog />}
      {dialog === 'settings' && <SettingsDialog />}
    </div>
  );
}
