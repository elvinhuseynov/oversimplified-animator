import { FilePlus2, FolderOpen, Sparkles, Trash2, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, Dialog } from '@/components/ui';
import { openProject } from '@/editor/session';
import { getProject } from '@/editor/store/projectStore';
import { useUi } from '@/editor/store/uiStore';
import { createActingDemoProject } from '@/projects/demoActing';
import { createMessengerDemoProject } from '@/projects/demoMessenger';
import { createDemoProject } from '@/projects/demoProject';
import { createProject } from '@/projects/factory';
import { parseProject, serializeProject } from '@/projects/migrations';
import { deleteProject, listProjects, loadProject, type ProjectSummary } from '@/projects/persistence';
import { newId } from '@/utils/id';

export function ProjectsDialog() {
  const set = useUi((s) => s.set);
  const [list, setList] = useState<ProjectSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const current = getProject().id;

  const refresh = () => listProjects().then(setList);
  useEffect(() => {
    refresh();
  }, []);

  const done = () => set({ dialog: null });

  const exportJson = () => {
    const p = getProject();
    const blob = new Blob([serializeProject(p)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${p.name.replace(/[^\w\- ]+/g, '').trim() || 'project'}.ahs.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = async (file: File) => {
    try {
      const p = parseProject(await file.text());
      // Importing never silently overwrites an existing project with the same id.
      const exists = list.some((x) => x.id === p.id);
      await openProject(exists ? { ...p, id: newId('prj_'), name: `${p.name} (imported)` } : p);
      done();
    } catch (e) {
      setError(String((e as Error).message ?? e));
    }
  };

  return (
    <Dialog title="Projects" onClose={done} width={560}>
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => openProject(createProject('Untitled project')).then(done)} data-testid="new-project">
            <FilePlus2 size={13} /> New project
          </Button>
          <Button onClick={() => openProject({ ...createDemoProject(), id: newId('prj_') }).then(done)} data-testid="new-demo">
            <Sparkles size={13} /> New from demo
          </Button>
          <Button onClick={() => openProject({ ...createActingDemoProject(), id: newId('prj_') }).then(done)} data-testid="new-acting-demo">
            <Sparkles size={13} /> New from acting demo
          </Button>
          <Button onClick={() => openProject({ ...createMessengerDemoProject(), id: newId('prj_') }).then(done)} data-testid="new-messenger-demo">
            <Sparkles size={13} /> New from two-character demo
          </Button>
          <Button onClick={() => fileRef.current?.click()}>
            <Upload size={13} /> Import JSON…
          </Button>
          <Button onClick={exportJson} data-testid="export-json">
            Export current as JSON
          </Button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
        </div>
        {error && <div className="rounded bg-red-950/60 p-2 text-red-200 ring-1 ring-red-500/30">{error}</div>}
        <div>
          <h4 className="mb-2 text-[10px] uppercase tracking-[0.12em] text-neutral-500">Saved in this browser</h4>
          <ul className="divide-y divide-white/5 rounded-md ring-1 ring-white/5">
            {list.length === 0 && <li className="p-3 text-neutral-500">No saved projects yet.</li>}
            {list.map((p) => (
              <li key={p.id} className="flex items-center gap-2 p-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-neutral-100">
                    {p.name} {p.id === current && <span className="ml-1 rounded bg-amber-500/20 px-1 text-[10px] text-amber-300">open</span>}
                  </div>
                  <div className="text-[10px] text-neutral-500">
                    {p.scenes} scenes · edited {new Date(p.updatedAt).toLocaleString()}
                  </div>
                </div>
                <Button
                  disabled={p.id === current}
                  onClick={async () => {
                    const loaded = await loadProject(p.id);
                    if (loaded) await openProject(loaded);
                    done();
                  }}
                >
                  <FolderOpen size={13} /> Open
                </Button>
                <Button
                  variant="danger"
                  disabled={p.id === current}
                  onClick={async () => {
                    if (!confirm(`Delete "${p.name}" from this browser?`)) return;
                    await deleteProject(p.id);
                    refresh();
                  }}
                >
                  <Trash2 size={13} />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Dialog>
  );
}
