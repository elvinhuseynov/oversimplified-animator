/**
 * Local companion render service (Node). The browser editor cannot run
 * Remotion's renderer, so it POSTs the project JSON here; we render with the
 * same composition the editor previews and stream progress via SSE.
 *
 *   POST /api/render                 { project, sceneId, quality } → { id }
 *   GET  /api/render/:id/events      SSE stream of RenderStatus
 *   GET  /api/render/:id/file        the finished MP4
 *   GET  /api/health
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { migrateProject } from '../src/projects/migrations';
import type { Project } from '../src/types/project';
import { getBundle, renderProjectVideo, ROOT } from './remotion';

const PORT = Number(process.env.RENDER_PORT ?? 3123);
const EXPORT_DIR = path.join(ROOT, 'exports');
fs.mkdirSync(EXPORT_DIR, { recursive: true });

type Stage = 'queued' | 'bundling' | 'rendering' | 'encoding' | 'done' | 'error';
interface Job {
  id: string;
  stage: Stage;
  progress: number;
  error?: string;
  fileName: string;
  outputPath: string;
  startedAt: number;
  elapsedMs?: number;
  listeners: Set<http.ServerResponse>;
}

const jobs = new Map<string, Job>();
let queue: Promise<void> = Promise.resolve();

const statusOf = (j: Job) => ({
  id: j.id,
  stage: j.stage,
  progress: j.progress,
  error: j.error,
  fileName: j.fileName,
  outputPath: path.relative(ROOT, j.outputPath),
  elapsedMs: j.elapsedMs,
});

function emit(job: Job) {
  const data = `data: ${JSON.stringify(statusOf(job))}\n\n`;
  for (const res of job.listeners) res.write(data);
  if (job.stage === 'done' || job.stage === 'error') for (const res of job.listeners) res.end();
}

const slug = (s: string) => s.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'video';

function readBody(req: http.IncomingMessage, limit = 50 * 1024 * 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('Request too large'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function enqueue(project: Project, sceneId: string | null, quality: 'full' | 'preview'): Job {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const scene = sceneId ? project.scenes.find((s) => s.id === sceneId) : null;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `${slug(scene?.name ?? project.name)}-${quality === 'preview' ? '540p' : '1080p'}-${stamp}.mp4`;
  const job: Job = { id, stage: 'queued', progress: 0, fileName, outputPath: path.join(EXPORT_DIR, fileName), startedAt: Date.now(), listeners: new Set() };
  jobs.set(id, job);
  queue = queue.then(async () => {
    job.startedAt = Date.now();
    try {
      let last = 0;
      await renderProjectVideo({
        project,
        sceneId,
        scale: quality === 'preview' ? 0.5 : 1,
        outputLocation: job.outputPath,
        onProgress: (stage, p) => {
          job.stage = stage;
          job.progress = stage === 'bundling' ? p * 0.1 : 0.1 + p * 0.9;
          const now = Date.now();
          if (now - last > 120) {
            last = now;
            emit(job);
          }
        },
      });
      job.stage = 'done';
      job.progress = 1;
      job.elapsedMs = Date.now() - job.startedAt;
      console.log(`[render] ${job.fileName} done in ${(job.elapsedMs / 1000).toFixed(1)}s`);
    } catch (e) {
      job.stage = 'error';
      job.error = String((e as Error)?.stack ?? e);
      console.error('[render] failed', e);
    }
    emit(job);
  });
  return job;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const send = (code: number, body: unknown, type = 'application/json') => {
    res.writeHead(code, { 'Content-Type': type });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
  try {
    if (url.pathname === '/api/health') return send(200, { ok: true });

    if (req.method === 'POST' && url.pathname === '/api/render') {
      const body = JSON.parse(await readBody(req)) as { project: unknown; sceneId?: string | null; quality?: 'full' | 'preview' };
      const project = migrateProject(body.project);
      const job = enqueue(project, body.sceneId ?? null, body.quality === 'preview' ? 'preview' : 'full');
      return send(200, { id: job.id });
    }

    const m = url.pathname.match(/^\/api\/render\/([\w-]+)\/(events|file)$/);
    if (m) {
      const job = jobs.get(m[1]!);
      if (!job) return send(404, { error: 'Unknown render job' });
      if (m[2] === 'events') {
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        res.write(`data: ${JSON.stringify(statusOf(job))}\n\n`);
        if (job.stage === 'done' || job.stage === 'error') return res.end();
        job.listeners.add(res);
        req.on('close', () => job.listeners.delete(res));
        return;
      }
      if (job.stage !== 'done') return send(409, { error: 'Render not finished' });
      const stat = fs.statSync(job.outputPath);
      res.writeHead(200, {
        'Content-Type': 'video/mp4',
        'Content-Length': stat.size,
        'Content-Disposition': `attachment; filename="${job.fileName}"`,
      });
      fs.createReadStream(job.outputPath).pipe(res);
      return;
    }
    send(404, { error: 'Not found' });
  } catch (e) {
    send(400, { error: String((e as Error)?.message ?? e) });
  }
});

server.listen(PORT, () => {
  console.log(`[render] Render server on http://localhost:${PORT} — output → ${path.relative(ROOT, EXPORT_DIR)}/`);
  // Warm the bundle so the first export starts faster.
  getBundle().then(
    () => console.log('[render] Composition bundle ready'),
    (e) => console.error('[render] Bundling failed', e),
  );
});
