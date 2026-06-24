import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import { AppStore } from './store.js';
import { Toolchain } from './toolchain.js';
import { YtDlpService } from './ytdlp.js';
import { DownloadManager } from './download-manager.js';
import { MetricsSampler, openPath } from './system.js';
import { DIST_CLIENT_DIR, LOG_FILE } from './paths.js';
import { ensureDirectory, sanitizeError } from './utils.js';
import { log, readLogTail } from './logger.js';
import { registerMediaRoutes } from './media-stream.js';
import { CaptionCache, CaptionService, registerCaptionRoutes } from './captions.js';
import type { AppSnapshot, DownloadRequest, Settings, SystemMetrics } from './types.js';

const API_PORT = Number(process.env.ANIDL_PORT ?? 4318);
const HOST = '127.0.0.1';
const DEV_PORT = 4317;

if (!Number.isInteger(API_PORT) || API_PORT < 1 || API_PORT > 65_535) {
  throw new Error('ANIDL_PORT must be a valid TCP port number.');
}

const allowedHosts = new Set([
  `${HOST}:${API_PORT}`,
  `localhost:${API_PORT}`,
  `${HOST}:${DEV_PORT}`,
  `localhost:${DEV_PORT}`
]);
const allowedOrigins = new Set([...allowedHosts].map(host => `http://${host}`));

function isAllowedBrowserRequest(origin: string | undefined, host: string | undefined): boolean {
  if (!host || !allowedHosts.has(host.toLowerCase())) return false;
  return !origin || allowedOrigins.has(origin.toLowerCase());
}

const store = new AppStore();
await store.load();
await ensureDirectory(store.settings.downloadDirectory);

const toolchain = new Toolchain();
const ytDlp = new YtDlpService(toolchain);
const downloads = new DownloadManager(store, toolchain, ytDlp);
const captions = new CaptionService({
  store,
  cache: new CaptionCache(),
  ffmpegPath: () => toolchain.getFfmpegPath()
});
const metricsSampler = new MetricsSampler(downloads);
let latestMetrics: SystemMetrics = metricsSampler.sample();

const app = express();
app.disable('x-powered-by');
app.use(compression());
app.use(express.json({ limit: '64kb' }));
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const host = req.headers.host;
  const fetchSite = req.headers['sec-fetch-site'];
  if (!isAllowedBrowserRequest(origin, host) || fetchSite === 'cross-site') {
    res.status(403).json({ error: 'AniDL accepts requests from its local interface only.' });
    return;
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self' data:",
    `connect-src 'self' ws://${HOST}:${API_PORT} ws://localhost:${API_PORT}`
  ].join('; '));
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store');
  next();
});

async function snapshot(): Promise<AppSnapshot> {
  return {
    jobs: downloads.listJobs(),
    history: store.history,
    settings: store.settings,
    health: await toolchain.inspect(),
    metrics: latestMetrics
  };
}

app.get('/api/bootstrap', async (_req, res) => {
  res.json(await snapshot());
});

app.post('/api/analyze', async (req, res) => {
  const metadata = await ytDlp.analyze(String(req.body?.url ?? ''), Boolean(req.body?.force));
  res.json(metadata);
});

app.get('/api/downloads', (_req, res) => {
  res.json(downloads.listJobs());
});

app.post('/api/downloads', async (req, res) => {
  const body = req.body as Partial<DownloadRequest>;
  const job = await downloads.enqueue({
    url: String(body.url ?? ''),
    mode: body.mode === 'audio' ? 'audio' : 'video',
    quality: body.quality === 'best' ? 'best' : Number(body.quality ?? 1080),
    videoFormat: body.videoFormat ?? 'mp4',
    audioFormat: body.audioFormat ?? 'mp3'
  });
  res.status(201).json(job);
});

app.post('/api/downloads/:id/pause', async (req, res) => {
  res.json(await downloads.pause(req.params.id));
});
app.post('/api/downloads/:id/resume', async (req, res) => {
  res.json(await downloads.resume(req.params.id));
});
app.post('/api/downloads/:id/cancel', async (req, res) => {
  res.json(await downloads.cancel(req.params.id));
});
app.delete('/api/downloads/finished', (_req, res) => {
  downloads.clearFinished();
  res.status(204).end();
});

app.get('/api/history', (_req, res) => res.json(store.history));
app.delete('/api/history', async (_req, res) => {
  await store.clearHistory();
  broadcast('history', store.history);
  res.status(204).end();
});

registerMediaRoutes(app, store);
registerCaptionRoutes(app, captions);

app.get('/api/settings', (_req, res) => res.json(store.settings));
app.patch('/api/settings', async (req, res) => {
  const settings = await store.updateSettings(req.body as Partial<Settings>);
  await ensureDirectory(settings.downloadDirectory);
  broadcast('settings', settings);
  res.json(settings);
});

app.get('/api/health', async (req, res) => {
  const health = await toolchain.inspect(req.query.refresh === '1');
  res.json(health);
});

app.get('/api/metrics', (_req, res) => res.json(latestMetrics));
app.get('/api/logs', async (_req, res) => res.json(await readLogTail()));

app.post('/api/system/open-downloads', async (_req, res) => {
  await ensureDirectory(store.settings.downloadDirectory);
  await openPath(store.settings.downloadDirectory);
  res.status(204).end();
});

app.post('/api/system/open-logs', async (_req, res) => {
  await log('INFO', 'Opened log file from the interface.');
  await openPath(LOG_FILE);
  res.status(204).end();
});

app.post('/api/system/open-file', async (req, res) => {
  const requested = path.resolve(String(req.body?.path ?? ''));
  const downloadRoot = path.resolve(store.settings.downloadDirectory);
  const allowed = requested === downloadRoot || requested.startsWith(`${downloadRoot}${path.sep}`)
    || store.history.some(item => path.resolve(item.filePath) === requested);
  if (!allowed) throw new Error('That path is outside the configured download folder.');
  await openPath(requested);
  res.status(204).end();
});

if (existsSync(DIST_CLIENT_DIR)) {
  app.use(express.static(DIST_CLIENT_DIR, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/') || req.path === '/ws') return next();
    res.sendFile(path.join(DIST_CLIENT_DIR, 'index.html'));
  });
}

app.use((req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const message = sanitizeError(error);
  void log('ERROR', message);
  res.status(/not found/i.test(message) ? 404 : 400).json({ error: message });
});

const server = createServer(app);
const verifyClient: WebSocket.VerifyClientCallbackSync = ({ origin, req }) =>
  isAllowedBrowserRequest(origin, req.headers.host);
const wss = new WebSocketServer({
  server,
  path: '/ws',
  verifyClient
});

function broadcast(type: string, payload: unknown): void {
  const message = JSON.stringify({ type, payload });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.send(message);
  }
}

wss.on('connection', async socket => {
  socket.send(JSON.stringify({ type: 'snapshot', payload: await snapshot() }));
});

downloads.on('change', jobs => broadcast('jobs', jobs));
downloads.on('history', history => broadcast('history', history));
captions.on('status', status => broadcast('captions', status));

const metricTimer = setInterval(() => {
  latestMetrics = metricsSampler.sample();
  broadcast('metrics', latestMetrics);
}, 1_000);
metricTimer.unref();

const pingTimer = setInterval(() => {
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) client.ping();
  }
}, 30_000);
pingTimer.unref();

server.on('error', error => {
  const message = sanitizeError(error);
  const code = (error as NodeJS.ErrnoException).code;
  if (code === 'EADDRINUSE') {
    console.error(`\nAniDL could not start because port ${API_PORT} is already in use.`);
    console.error('Close the other AniDL window or set ANIDL_PORT to another local port.\n');
  } else {
    console.error(`\nAniDL server error: ${message}\n`);
  }
  void log('ERROR', `Server startup failed: ${message}`).finally(() => process.exit(1));
});

server.listen(API_PORT, HOST, async () => {
  const appUrl = `http://${HOST}:${API_PORT}`;
  const health = await toolchain.inspect();
  await log('INFO', `AniDL server listening on ${appUrl}; ready=${health.ready}`);
  console.log(`\n  AniDL      ${appUrl}`);
  console.log(`  Tools      ${health.message}\n`);

  if (process.argv.includes('--open') || process.env.ANIDL_OPEN_BROWSER === '1') {
    setTimeout(() => {
      void openPath(appUrl).catch(error => void log('WARN', `Could not open the browser automatically: ${sanitizeError(error)}`));
    }, 350).unref();
  }
});

async function shutdown(signal: string): Promise<void> {
  console.log(`\n${signal}: stopping AniDL…`);
  clearInterval(metricTimer);
  clearInterval(pingTimer);
  await downloads.shutdown();
  wss.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2_500).unref();
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
