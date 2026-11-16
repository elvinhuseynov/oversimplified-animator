/**
 * Browser client for the local render server (server/render-server.ts).
 * Requests go through the Vite dev proxy at /api.
 */
import type { Project } from '@/types/project';

export type RenderStage = 'queued' | 'bundling' | 'rendering' | 'encoding' | 'done' | 'error';

export interface RenderStatus {
  id: string;
  stage: RenderStage;
  progress: number;
  error?: string;
  fileName?: string;
  outputPath?: string;
  elapsedMs?: number;
}

export interface RenderRequest {
  project: Project;
  sceneId: string | null;
  quality: 'full' | 'preview';
}

export async function serverHealthy(): Promise<boolean> {
  try {
    const r = await fetch('/api/health');
    return r.ok;
  } catch {
    return false;
  }
}

export async function startRender(req: RenderRequest): Promise<string> {
  const r = await fetch('/api/render', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(req) });
  if (!r.ok) throw new Error((await r.text()) || `Render server error ${r.status}`);
  return ((await r.json()) as { id: string }).id;
}

export function watchRender(id: string, onStatus: (s: RenderStatus) => void): () => void {
  const es = new EventSource(`/api/render/${id}/events`);
  es.onmessage = (e) => {
    const s = JSON.parse(e.data as string) as RenderStatus;
    onStatus(s);
    if (s.stage === 'done' || s.stage === 'error') es.close();
  };
  es.onerror = () => {
    onStatus({ id, stage: 'error', progress: 0, error: 'Lost connection to the render server.' });
    es.close();
  };
  return () => es.close();
}

export const renderFileUrl = (id: string) => `/api/render/${id}/file`;
