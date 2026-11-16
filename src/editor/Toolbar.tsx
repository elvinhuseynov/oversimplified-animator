import { Clapperboard, Cloud, CloudOff, FolderOpen, MonitorPlay, Redo2, Save, Settings, Undo2 } from 'lucide-react';
import { IconButton, TextField } from '@/components/ui';
import { saveNow } from './session';
import * as A from './store/actions';
import { useProject, useProjectStore } from './store/projectStore';
import { useUi } from './store/uiStore';

export function Toolbar() {
  const project = useProject();
  const canUndo = useProjectStore((s) => s.history.past.length > 0);
  const canRedo = useProjectStore((s) => s.history.future.length > 0);
  const dirty = useProjectStore((s) => s.revision !== s.savedRevision);
  const set = useUi((s) => s.set);
  return (
    <header className="flex h-11 shrink-0 items-center gap-1 border-b border-white/5 bg-neutral-900 px-2">
      <div className="mr-2 flex items-center gap-2 pl-1">
        <div className="grid h-6 w-6 place-items-center rounded bg-amber-500 text-neutral-950">
          <Clapperboard size={14} />
        </div>
        <span className="hidden text-xs font-semibold tracking-wide text-neutral-300 xl:inline">Animated History Studio</span>
      </div>
      <IconButton onClick={() => set({ dialog: 'projects' })} title="Projects: new, open, import/export" data-testid="open-projects">
        <FolderOpen size={15} /> Projects
      </IconButton>
      <div className="mx-1 h-5 w-px bg-white/10" />
      <TextField value={project.name} onCommit={A.renameProject} className="w-64 !bg-transparent !ring-transparent hover:!ring-white/10 focus:!ring-amber-500/70" testId="project-name" />
      <span className="ml-1 flex items-center gap-1 text-[11px] text-neutral-500" data-testid="save-status" data-dirty={dirty}>
        {dirty ? <CloudOff size={13} /> : <Cloud size={13} />} {dirty ? 'Unsaved' : 'Saved'}
      </span>
      <div className="flex-1" />
      <IconButton onClick={() => void saveNow()} title="Save (⌘S)" data-testid="save">
        <Save size={15} />
      </IconButton>
      <IconButton onClick={() => useProjectStore.getState().undo()} disabled={!canUndo} title="Undo (⌘Z)" data-testid="undo">
        <Undo2 size={15} />
      </IconButton>
      <IconButton onClick={() => useProjectStore.getState().redo()} disabled={!canRedo} title="Redo (⇧⌘Z)" data-testid="redo">
        <Redo2 size={15} />
      </IconButton>
      <div className="mx-1 h-5 w-px bg-white/10" />
      <IconButton onClick={() => set({ dialog: 'preview' })} title="Preview the full video">
        <MonitorPlay size={15} /> Preview
      </IconButton>
      <button
        onClick={() => set({ dialog: 'export' })}
        className="ml-1 inline-flex items-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-neutral-950 hover:bg-amber-400"
        data-testid="open-export"
      >
        Export MP4
      </button>
      <IconButton onClick={() => set({ dialog: 'settings' })} title="Settings & shortcuts">
        <Settings size={15} />
      </IconButton>
    </header>
  );
}
